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
import { tokenHash } from '../auth/password.js';

export async function quote(tx: Sql, sessionId: string) {
  const lines = await tx.query(
    `SELECT l.id,l.name_snapshot,l.options_snapshot,l.base_price,l.option_price,b.batch_no,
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
export function paymentRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('payment.collect'));
  r.get('/quote/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    res.json(
      await db.transaction(async (tx) => {
        const session = await openSession(tx, id);
        return { ...(await quote(tx, id)), sessionVersion: session.version };
      }),
    );
  });
  r.post('/requests', async (req, res) => {
    const i = z
      .object({
        sessionId: idSchema,
        sessionVersion: z.number().int(),
        method: z.enum(['cash', 'simulated_qr']),
      })
      .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      'payment.request',
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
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
        const id = randomUUID(),
          expiresAt = new Date(Date.now() + 10 * 60_000);
        await tx.query(
          'INSERT INTO payment_requests(id,session_id,session_version,method,amount,expires_at) VALUES($1,$2,$3,$4,$5,$6)',
          [id, i.sessionId, s.version, i.method, q.total, expiresAt],
        );
        return {
          id,
          amount: q.total,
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
        if (q.pending || q.total !== Number(p.amount))
          throw new AppError(409, 'QUOTE_CHANGED', 'Tạm tính hoặc tiến độ món đã thay đổi.');
        if (p.method === 'cash' && (i.cashTendered === undefined || i.cashTendered < q.total))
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
            q.total,
            p.method,
            p.method === 'cash' ? i.cashTendered : null,
            p.method === 'cash' ? i.cashTendered! - q.total : null,
            req.user.id,
            date,
          ],
        );
        const snapshot = {
          restaurant: content?.published,
          tables,
          lines: q.lines,
          total: q.total,
          cashier: req.user.displayName,
          openedAt: s.opened_at,
          guestCount: s.guest_count,
          method: p.method,
          policy: { discount: 0, surcharge: 0, tax: 0, rounding: 'integer-vnd' },
        };
        await tx.query(
          'INSERT INTO invoices(id,session_id,payment_id,snapshot,total,is_simulated,business_date) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [
            invoiceId,
            sessionId,
            paymentId,
            JSON.stringify(snapshot),
            q.total,
            p.method === 'simulated_qr',
            date,
          ],
        );
        await tx.query("UPDATE payment_requests SET status='confirmed' WHERE id=$1", [id]);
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
          amount: q.total,
          method: p.method,
        });
        await emit(tx, 'payment.confirmed', sessionId, { invoiceId });
        return { paymentId, invoiceId, reviewCode };
      },
    );
    res.json(result);
  });
  return r;
}
