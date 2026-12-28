import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { businessDate, openShift } from '../../shared/validation/common.js';
import { command, fail, note } from '../management/common.js';
import { emit } from '../../shared/events/outbox.js';
import { audit } from '../audit/audit.js';
async function amounts(tx: Sql, id: string) {
  const [i] = await tx.query(
    `SELECT i.*,p.confirmed_by,coalesce((SELECT sum(amount) FROM invoice_adjustments WHERE invoice_id=i.id),0) AS cash_back,
 coalesce((SELECT -sum(amount) FROM gift_transactions WHERE invoice_id=i.id),0) AS gift_left
 FROM invoices i JOIN payments p ON p.id=i.payment_id WHERE i.id=$1 FOR UPDATE OF i`,
    [id],
  );
  if (!i) fail('Không tìm thấy hóa đơn.', 404);
  return { i, cash: Number(i.total) - Number(i.cash_back), gift: Number(i.gift_left) };
}
async function expected(tx: Sql, day: string) {
  return tx.query(
    `WITH methods(method) AS (VALUES('cash'),('simulated_qr'),('gift')), entries AS (SELECT method,amount FROM register_entries WHERE day=$1)
 SELECT m.method,coalesce(sum(e.amount),0)::float8 AS expected,r.expected AS recorded,r.counted,r.notes FROM methods m LEFT JOIN entries e ON e.method=m.method LEFT JOIN reconciliation r ON r.method=m.method AND r.day=$1 GROUP BY m.method,r.expected,r.counted,r.notes ORDER BY m.method`,
    [day],
  );
}
export function financeRoutes(db: Database) {
  const r = Router();
  r.use(rateLimit({ windowMs: 60000, limit: 60 }));
  r.get('/', async (req, res) => {
    const approve = req.user.permissions.includes('refund.approve'),
      report = req.user.permissions.includes('reports.read');
    if (!approve && !report && !req.user.permissions.includes('payment.collect'))
      fail('Không có quyền.', 403);
    const day = z.iso.date().default(businessDate()).parse(req.query.day);
    const requests = await db.query(
      `SELECT r.*,i.invoice_number,i.is_simulated,u.display_name FROM refund_requests r JOIN invoices i ON i.id=r.invoice_id JOIN users u ON u.id=r.requested_by WHERE $1::boolean OR r.requested_by=$2 ORDER BY (r.status='pending') DESC,r.created_at DESC LIMIT 200`,
      [approve || report, req.user.id],
    );
    const sessions = req.user.permissions.includes('payment.collect')
      ? await db.query(
          `SELECT s.id,string_agg(t.code,', ' ORDER BY t.code) AS codes FROM dining_sessions s JOIN session_tables st ON st.session_id=s.id JOIN dining_tables t ON t.id=st.table_id WHERE s.status='open' AND st.detached_at IS NULL GROUP BY s.id UNION ALL SELECT t.session_id,'Mang đi #'||t.number FROM takeaway t WHERE t.status='accepted'`,
        )
      : [];
    const transactions = report
      ? await db.query(
          `SELECT i.invoice_number,p.method,CASE WHEN p.kind='return' THEN 'Trả thu trước' ELSE p.kind END AS kind,p.amount,p.occurred AS confirmed_at,u.display_name FROM register_entries p LEFT JOIN invoices i ON i.id=p.invoice_id JOIN shifts s ON s.id=p.shift_id JOIN users u ON u.id=s.user_id WHERE p.day=$1 ORDER BY p.occurred DESC`,
          [day],
        )
      : [];
    res.json({ requests, sessions, transactions, totals: report ? await expected(db, day) : [] });
  });
  r.post('/request', async (req, res) => {
    const i = z
      .object({
        id: z.uuid(),
        amount: z.number().int().min(0).max(1e9),
        reason: z.string().trim().min(3).max(500),
      })
      .parse(req.body);
    res.json(
      await command(
        db,
        req,
        'payment.collect',
        'refund.request',
        i,
        async (tx) => {
          const b = await amounts(tx, i.id);
          if (b.i.confirmed_by !== req.user.id && req.user.role !== 'admin')
            fail('Chỉ thu ngân phụ trách được yêu cầu.', 403);
          if (!i.amount) {
            const policy = (
              b.i.snapshot as { policy?: { gift?: number; points?: number; voucher?: string } }
            ).policy;
            if (
              !b.i.customer_id ||
              Number(b.i.total) ||
              policy?.gift ||
              !(policy?.points || policy?.voucher) ||
              (
                await tx.query(
                  "SELECT 1 FROM refund_requests WHERE invoice_id=$1 AND status='approved'",
                  [i.id],
                )
              ).length
            )
              fail('Chỉ hoàn quyền lợi một lần cho hóa đơn không thu tiền hoặc thẻ.');
          }
          if (i.amount > b.cash + b.gift) fail('Vượt số tiền còn có thể hoàn.');
          await tx.query(
            'INSERT INTO refund_requests(invoice_id,amount,reason,requested_by) VALUES($1,$2,$3,$4)',
            [i.id, i.amount, i.reason, req.user.id],
          );
          await emit(tx, 'payment.refund_requested', i.id, {});
        },
        true,
      ),
    );
  });
  r.post('/decide', async (req, res) => {
    const i = z.object({ id: z.uuid(), approve: z.boolean() }).parse(req.body);
    res.json(
      await command(
        db,
        req,
        'refund.approve',
        'refund.decide',
        i,
        async (tx) => {
          const [r] = await tx.query(
            "SELECT * FROM refund_requests WHERE id=$1 AND status='pending' FOR UPDATE",
            [i.id],
          );
          if (!r || r.requested_by === req.user.id)
            fail('Yêu cầu đã xử lý hoặc cần người duyệt khác.');
          const id = String(r.invoice_id);
          await tx.query(
            'UPDATE refund_requests SET status=$1,decided_by=$2,decided_at=now() WHERE id=$3',
            [i.approve ? 'approved' : 'rejected', req.user.id, i.id],
          );
          if (!i.approve) {
            await emit(tx, 'payment.refund_decided', id, { recipientId: r.requested_by });
            return;
          }
          const shift = await openShift(tx, req.user.id);
          await tx.query('UPDATE refund_requests SET approval_shift=$1 WHERE id=$2', [
            shift.id,
            i.id,
          ]);
          const { i: bill, cash, gift } = await amounts(tx, id);
          const value = Number(r.amount);
          if (value > cash + gift) fail('Vượt số dư hóa đơn.');
          const back = Math.min(value, cash);
          if (back)
            await tx.query(
              'INSERT INTO invoice_adjustments(id,invoice_id,amount,reason,actor_id,shift_id,business_date) VALUES($1,$2,$3,$4,$5,$6,$7)',
              [i.id, id, back, r.reason, req.user.id, shift.id, businessDate()],
            );
          const policy = (
            bill.snapshot as { policy?: { earned?: number; points?: number; gift?: number } }
          ).policy;
          if (bill.customer_id) {
            await tx.query('SELECT id FROM customers WHERE id=$1 FOR UPDATE', [bill.customer_id]);
            const gross = Number(bill.total) + Number(policy?.gift ?? 0),
              prior = gross - cash - gift;
            const prorate = (n: number) =>
              !gross
                ? n
                : Number(
                    (BigInt(n) * BigInt(prior + value)) / BigInt(gross) -
                      (BigInt(n) * BigInt(prior)) / BigInt(gross),
                  );
            for (const [kind, n] of [
              ['reverse', -prorate(policy?.earned ?? 0)],
              ['restore', prorate(policy?.points ?? 0)],
            ] as const) {
              if (n)
                await tx.query(
                  'INSERT INTO point_ledger(customer_id,invoice_id,amount,kind,reference) VALUES($1,$2,$3,$4,$5)',
                  [bill.customer_id, id, n, kind, i.id],
                );
            }
            if (value === cash + gift)
              await tx.query('UPDATE voucher_uses SET voided=true WHERE invoice_id=$1', [id]);
          }
          if (value > back) {
            const [entry] = await tx.query(
              'SELECT card_id FROM gift_transactions WHERE invoice_id=$1 AND amount<0',
              [id],
            );
            await tx.query(
              'UPDATE gift_cards SET balance=balance+$1,expires=greatest(expires,$2::date+30) WHERE id=$3',
              [value - back, businessDate(), entry?.card_id],
            );
            await tx.query(
              'INSERT INTO gift_transactions(card_id,invoice_id,amount,reference) VALUES($1,$2,$3,$4)',
              [entry?.card_id, id, value - back, i.id],
            );
          }
          await audit(tx, req.user, 'invoice.refunded', 'invoice', id, {
            cash: back,
            gift: value - back,
          });
          await emit(tx, 'payment.refunded', id, { recipientId: r.requested_by });
        },
        true,
      ),
    );
  });
  r.post('/close', async (req, res) => {
    const i = z
      .object({
        day: z.iso.date(),
        method: z.enum(['cash', 'simulated_qr', 'gift']),
        counted: z.number().int().min(-1e12).max(1e12),
        notes: note,
        expected: z.number(),
      })
      .parse(req.body);
    res.json(
      await command(
        db,
        req,
        'reports.read',
        'finance.close',
        i,
        async (tx) => {
          if (i.day > businessDate()) fail('Ngày chưa đến.');
          const target = (await expected(tx, i.day)).find((r) => r.method === i.method);
          if (!target || Number(target.expected) !== i.expected) fail('Số liệu đã thay đổi.');
          if (i.counted !== i.expected && i.notes.length < 3) fail('Nhập lý do chênh lệch.');
          const saved = await tx.query(
            `INSERT INTO reconciliation(day,method,expected,counted,notes,actor_id) VALUES($1,$2,$3,$4,$5,$6)
 ON CONFLICT(day,method) DO UPDATE SET expected=excluded.expected,counted=excluded.counted,notes=excluded.notes,actor_id=excluded.actor_id,created_at=now() WHERE reconciliation.expected<>excluded.expected RETURNING day`,
            [i.day, i.method, i.expected, i.counted, i.notes, req.user.id],
          );
          if (!saved.length) fail('Kỳ đối soát đã được chốt. Tải lại dữ liệu.');
        },
        true,
      ),
    );
  });
  return r;
}
