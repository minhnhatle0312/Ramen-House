import { Router } from 'express';
import { idSchema } from '../../shared/validation/common.js';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { AppError } from '../../shared/errors/app-error.js';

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
      gifts: await db.query(
        'SELECT amount,created_at FROM gift_transactions WHERE invoice_id=$1 AND amount>0',
        [id],
      ),
      adjustments: await db.query(
        'SELECT * FROM invoice_adjustments WHERE invoice_id=$1 ORDER BY created_at',
        [id],
      ),
    });
  });
  return r;
}
