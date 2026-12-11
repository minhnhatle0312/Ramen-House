import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, moneySchema, openShift, businessDate } from '../../shared/validation/common.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';

export function invoiceRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('payment.collect'));
  r.get('/', async (req, res) =>
    res.json({
      invoices: await db.query(
        `SELECT i.* FROM invoices i JOIN payments p ON p.id=i.payment_id WHERE ($1::boolean OR p.confirmed_by=$2) ORDER BY issued_at DESC LIMIT 200`,
        [req.user.role === 'admin', req.user.id],
      ),
    }),
  );
  r.get('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      [invoice] = await db.query(
        'SELECT i.* FROM invoices i JOIN payments p ON p.id=i.payment_id WHERE i.id=$1 AND ($2::boolean OR p.confirmed_by=$3)',
        [id, req.user.role === 'admin', req.user.id],
      );
    if (!invoice)
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn trong phạm vi của bạn.');
    res.json({
      invoice,
      adjustments: await db.query(
        'SELECT * FROM invoice_adjustments WHERE invoice_id=$1 ORDER BY created_at',
        [id],
      ),
    });
  });
  r.post('/:id/refund', requirePermission('reports.read'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          amount: moneySchema.refine((n) => n > 0),
          reason: z.string().trim().min(3).max(500),
        })
        .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      `invoice.refund:${id}`,
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        const shift = await openShift(tx, req.user.id),
          [invoice] = await tx.query('SELECT * FROM invoices WHERE id=$1 FOR UPDATE', [id]);
        if (!invoice) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy hóa đơn.');
        const [previous] = await tx.query(
          'SELECT COALESCE(sum(amount),0) AS total FROM invoice_adjustments WHERE invoice_id=$1',
          [id],
        );
        if (Number(previous?.total) + i.amount > Number(invoice.total))
          throw new AppError(409, 'REFUND_EXCEEDS_TOTAL', 'Số hoàn vượt khoản còn được hoàn.');
        const adjustmentId = randomUUID();
        await tx.query(
          'INSERT INTO invoice_adjustments(id,invoice_id,amount,reason,actor_id,shift_id,business_date) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [adjustmentId, id, i.amount, i.reason, req.user.id, shift.id, businessDate()],
        );
        await audit(
          tx,
          req.user,
          'invoice.refunded',
          'invoice',
          id,
          { amount: i.amount },
          i.reason,
        );
        return { id: adjustmentId };
      },
    );
    res.status(201).json(result);
  });
  return r;
}
