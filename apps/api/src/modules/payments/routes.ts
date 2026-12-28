import { command, fail, label, changed } from '../management/common.js';
import { touchSession } from '../../shared/validation/common.js';
import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import {
  idSchema,
  moneySchema,
  openSession,
  openShift,
  businessDate,
} from '../../shared/validation/common.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { choices, calculate, prepare, settle } from './benefits.js';
import { tokenHash } from '../auth/password.js';

export async function quote(tx: Sql, sessionId: string) {
  const lines = await tx.query(
    `SELECT l.id,l.dish_id,l.seat_label,l.name_snapshot,l.options_snapshot,l.base_price,l.option_price,b.batch_no,
    count(*) FILTER(WHERE k.state<>'cancelled')::int AS billed_quantity,
    count(*) FILTER(WHERE k.state NOT IN ('served','cancelled'))::int AS pending_quantity
    FROM order_lines l JOIN order_batches b ON b.id=l.batch_id JOIN kitchen_tasks k ON k.line_id=l.id WHERE b.session_id=$1 GROUP BY l.id,b.batch_no ORDER BY b.batch_no,l.id`,
    [sessionId],
  );
  const total = lines.reduce(
    (sum, l) => sum + Number(l.billed_quantity) * (Number(l.base_price) + Number(l.option_price)),
    0,
  );
  return { lines, total, pending: lines.reduce((sum, l) => sum + Number(l.pending_quantity), 0) };
}
async function installments(tx: Sql, session: string) {
  const rows = await tx.query<{ id: string; payer: string; amount: number }>(
    'SELECT id,payer,amount::float8 AS amount FROM cash_installments WHERE session_id=$1 AND invoice_id IS NULL AND returned_shift IS NULL ORDER BY created_at,id FOR UPDATE',
    [session],
  );
  return { rows, total: rows.reduce((n, r) => n + r.amount, 0) };
}
function outstanding(
  result: Awaited<ReturnType<typeof calculate>>,
  paid: Awaited<ReturnType<typeof installments>>,
  method: string,
) {
  if (paid.total && (method !== 'cash' || paid.total > result.due))
    fail('Cần hoàn phần thu trước vượt số phải thu hoặc chuyển sang tiền mặt.');
  const balances = result.allocations.map((x) => ({ ...x }));
  let rest = paid.total;
  for (const row of paid.rows) {
    const target = balances.find((a) => a.method === 'cash' && a.label === row.payer);
    if (target) {
      const part = Math.min(row.amount, target.amount);
      target.amount -= part;
      rest -= part;
    }
  }
  for (const target of balances)
    if (rest && target.method === 'cash') {
      const part = Math.min(rest, target.amount);
      target.amount -= part;
      rest -= part;
    }
  return balances;
}
export function paymentRoutes(db: Database) {
  const r = Router();
  async function checkAccess(tx: Sql, user: string, token: string, adjustment = 0) {
    const [valid] = await tx.query(
      `SELECT 1 FROM auth_sessions a JOIN effective_permissions p ON p.user_id=a.user_id WHERE a.user_id=$1 AND a.token_hash=$2 AND a.expires_at>now() AND p.permission_code='payment.collect' AND ($3::int=0 OR EXISTS (SELECT 1 FROM effective_permissions ep WHERE ep.user_id=a.user_id AND ep.permission_code='offers.manage'))`,
      [user, tokenHash(token), adjustment],
    );
    if (!valid)
      throw new AppError(
        403,
        'FORBIDDEN',
        'Phiên hoặc quyền thu ngân đã thay đổi. Giảm thủ công cần quyền ưu đãi.',
      );
  }
  r.use(requirePermission('payment.collect'));
  r.post('/installments', async (req, res) => {
    const base = { sessionId: idSchema, version: z.number().int() };
    const i = z
      .discriminatedUnion('action', [
        z.object({
          ...base,
          action: z.literal('collect'),
          payer: label,
          amount: moneySchema.min(1),
        }),
        z.object({ ...base, action: z.literal('return'), id: idSchema, reason: label.min(3) }),
      ])
      .parse(req.body);
    res.json(
      await command(
        db,
        req,
        'payment.collect',
        'installment.' + i.action,
        i,
        async (tx) => {
          const session = await openSession(tx, i.sessionId),
            shift = await openShift(tx, req.user.id);
          if (session.version !== i.version) fail('Phiên bàn đã thay đổi, hãy tải lại.');
          if (i.action === 'collect') {
            const paid = await installments(tx, i.sessionId),
              q = await quote(tx, i.sessionId);
            if (paid.total + i.amount > q.total) fail('Vượt số tiền tạm tính còn lại.');
            const [row] = await tx.query(
              'INSERT INTO cash_installments(session_id,payer,amount,shift_id,business_date) VALUES($1,$2,$3,$4,$5) RETURNING id',
              [i.sessionId, i.payer, i.amount, shift.id, businessDate()],
            );
            await audit(tx, req.user, 'cash.collected', 'installment', String(row!.id), {
              amount: i.amount,
              session: i.sessionId,
            });
          } else {
            changed(
              (
                await tx.query(
                  'UPDATE cash_installments SET returned_shift=$1,returned_day=$2,returned_at=now(),reason=$3 WHERE id=$4 AND session_id=$5 AND invoice_id IS NULL AND returned_shift IS NULL AND EXISTS (SELECT 1 FROM shifts WHERE id=cash_installments.shift_id AND (user_id=$6 OR $7)) RETURNING id',
                  [
                    shift.id,
                    businessDate(),
                    i.reason,
                    i.id,
                    i.sessionId,
                    req.user.id,
                    req.user.permissions.includes('refund.approve'),
                  ],
                )
              )[0],
            );
          }
          await touchSession(tx, i.sessionId);
          await emit(tx, 'payment.requested', i.sessionId, {});
        },
        true,
      ),
    );
  });
  r.get('/quote/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    res.json(
      await db.transaction(async (tx) => {
        const session = await openSession(tx, id);
        return {
          ...(await quote(tx, id)),
          sessionVersion: session.version,
          paid: await installments(tx, id),
        };
      }),
    );
  });
  r.post('/requests', async (req, res) => {
    const i = z
      .object({
        sessionId: idSchema,
        sessionVersion: z.number().int(),
        method: z.enum(['cash', 'simulated_qr']),
        checkout: choices.optional(),
      })
      .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      'payment.request',
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        await checkAccess(tx, req.user.id, req.sessionToken, i.checkout?.adjustment);
        const s = await openSession(tx, i.sessionId);
        await openShift(tx, req.user.id);
        if (s.version !== i.sessionVersion)
          throw new AppError(409, 'VERSION_CONFLICT', 'Đơn đã thay đổi. Hãy xem lại tạm tính.');
        const q = await quote(tx, i.sessionId);
        if (q.pending)
          throw new AppError(
            409,
            'UNFINISHED_PORTIONS',
            'Còn món chưa phục vụ hoặc chưa xử lý hủy.',
          );
        if (!q.lines.length)
          throw new AppError(409, 'EMPTY_ORDER', 'Chưa có lượt gọi để thanh toán.');
        await tx.query(
          "UPDATE payment_requests SET status='invalidated' WHERE session_id=$1 AND status='pending'",
          [i.sessionId],
        );
        const options = prepare(i.checkout ?? choices.parse({}));
        const result = await calculate(tx, q, options, i.method);
        const paid = await installments(tx, i.sessionId),
          balances = outstanding(result, paid, i.method);
        const id = randomUUID(),
          expiresAt = new Date(Date.now() + 10 * 60_000);
        await tx.query(
          'INSERT INTO payment_requests(id,session_id,session_version,method,amount,expires_at,checkout) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [
            id,
            i.sessionId,
            s.version,
            i.method,
            result.due,
            expiresAt,
            JSON.stringify({ options, result }),
          ],
        );
        await emit(tx, 'payment.requested', i.sessionId, {});
        return {
          id,
          amount: result.due - paid.total,
          paid: paid.rows,
          policy: result.policy,
          allocations: balances,
          method: i.method,
          expiresAt,
          qrPayload:
            i.method === 'simulated_qr'
              ? JSON.stringify({
                  type: 'NHATLEE_SIMULATION',
                  reference: id,
                  amount: q.total,
                  currency: 'VND',
                  notice: 'Mô phỏng – không chuyển tiền thật',
                })
              : null,
        };
      },
    );
    res.status(201).json(result);
  });
  r.post('/requests/:id/confirm', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ cashTendered: moneySchema.optional() }).strict().parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      `payment.confirm:${id}`,
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        const [ref] = await tx.query('SELECT session_id FROM payment_requests WHERE id=$1', [id]);
        if (!ref) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu thanh toán.');
        const sessionId = String(ref.session_id),
          s = await openSession(tx, sessionId),
          shift = await openShift(tx, req.user.id);
        const [p] = await tx.query('SELECT * FROM payment_requests WHERE id=$1 FOR UPDATE', [id]);
        if (
          !p ||
          p.status !== 'pending' ||
          new Date(String(p.expires_at)).getTime() <= Date.now() ||
          p.session_version !== s.version
        )
          throw new AppError(409, 'PAYMENT_INVALID', 'Yêu cầu hết hiệu lực. Hãy lập tạm tính mới.');
        const q = await quote(tx, sessionId);
        const stored = p.checkout as { options: ReturnType<typeof prepare> } | null;
        await checkAccess(tx, req.user.id, req.sessionToken, stored?.options.adjustment);
        const benefits = await calculate(
          tx,
          q,
          stored?.options ?? prepare(choices.parse({})),
          String(p.method),
        );
        const [match] = await tx.query(
          "SELECT 1 FROM payment_requests WHERE id=$1 AND (checkout IS NULL OR checkout->'result'=$2::jsonb)",
          [id, JSON.stringify(benefits)],
        );
        const receiptCode = randomBytes(24).toString('hex');
        if (!match || q.pending || benefits.due !== Number(p.amount))
          throw new AppError(409, 'QUOTE_CHANGED', 'Tạm tính hoặc tiến độ món đã thay đổi.');
        const paid = await installments(tx, sessionId);
        outstanding(benefits, paid, String(p.method));
        if (
          p.method === 'cash' &&
          (i.cashTendered === undefined || i.cashTendered + paid.total < benefits.due)
        )
          throw new AppError(422, 'INSUFFICIENT_CASH', 'Tiền khách đưa chưa đủ.');
        const tables = await tx.query(
          'SELECT t.id,t.code,a.name AS area_name FROM session_tables st JOIN dining_tables t ON t.id=st.table_id JOIN areas a ON a.id=t.area_id WHERE st.session_id=$1 AND st.detached_at IS NULL ORDER BY t.id FOR UPDATE OF t',
          [sessionId],
        );
        const [content] = await tx.query('SELECT published FROM restaurant_content WHERE id=1');
        const paymentId = randomUUID(),
          invoiceId = randomUUID(),
          date = businessDate();
        await tx.query(
          'INSERT INTO payments(id,request_id,session_id,shift_id,amount,method,cash_tendered,change_amount,confirmed_by,business_date) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
          [
            paymentId,
            id,
            sessionId,
            shift.id,
            benefits.due,
            p.method,
            p.method === 'cash' ? i.cashTendered! + paid.total : null,
            p.method === 'cash' ? i.cashTendered! + paid.total - benefits.due : null,
            req.user.id,
            date,
          ],
        );
        const [pickup] = await tx.query(
          "UPDATE takeaway SET status='completed',version=version+1 WHERE session_id=$1 AND status='accepted' RETURNING number",
          [sessionId],
        );
        const snapshot = {
          seasonal: (
            await tx.query('SELECT dish_id FROM seasonal_dishes WHERE until_day>=$1', [date])
          ).map((x) => x.dish_id),
          restaurant: content?.published,
          tables: pickup ? [{ code: 'Mang đi #' + pickup.number, area_name: 'Mang đi' }] : tables,
          lines: q.lines,
          total: benefits.due,
          cashier: req.user.displayName,
          openedAt: s.opened_at,
          guestCount: s.guest_count,
          method: p.method,
          policy: benefits.policy,
          allocations: benefits.allocations,
          paid: paid.rows,
        };
        await tx.query(
          'INSERT INTO invoices(id,session_id,payment_id,snapshot,total,is_simulated,business_date,customer_id,receipt_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
          [
            invoiceId,
            sessionId,
            paymentId,
            JSON.stringify(snapshot),
            benefits.due,
            p.method === 'simulated_qr',
            date,
            benefits.customer,
            tokenHash(receiptCode),
          ],
        );
        await tx.query(
          'UPDATE cash_installments SET invoice_id=$1 WHERE session_id=$2 AND invoice_id IS NULL AND returned_shift IS NULL',
          [invoiceId, sessionId],
        );
        await settle(tx, invoiceId, benefits);
        await tx.query("UPDATE payment_requests SET status='confirmed' WHERE id=$1", [id]);
        await tx.query(
          `UPDATE service_requests SET status=CASE WHEN kind IN ('checkout','split') THEN 'done' ELSE 'closed' END,
          completed_at=now() WHERE session_id=$1 AND status IN ('waiting','working')`,
          [sessionId],
        );
        await tx.query(
          "UPDATE dining_sessions SET status='closed',closed_at=now(),version=version+1 WHERE id=$1",
          [sessionId],
        );
        await tx.query("UPDATE dining_tables SET status='cleaning' WHERE id=ANY($1::uuid[])", [
          tables.map((t) => t.id),
        ]);
        await tx.query(
          'UPDATE session_tables SET detached_at=now() WHERE session_id=$1 AND detached_at IS NULL',
          [sessionId],
        );
        const reviewCode = randomBytes(24).toString('base64url');
        await tx.query(
          'INSERT INTO review_invites(id,session_id,token_hash,expires_at) VALUES($1,$2,$3,$4)',
          [randomUUID(), sessionId, tokenHash(reviewCode), new Date(Date.now() + 30 * 86400_000)],
        );
        await audit(tx, req.user, 'payment.confirmed', 'invoice', invoiceId, {
          amount: benefits.due,
          policy: benefits.policy,
          method: p.method,
        });
        await emit(tx, 'payment.confirmed', sessionId, { invoiceId });
        return { paymentId, invoiceId, reviewCode, receiptCode };
      },
    );
    res.json(result);
  });
  return r;
}
