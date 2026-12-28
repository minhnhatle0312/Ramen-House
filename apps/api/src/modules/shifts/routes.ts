import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { handoverRoutes } from './handover.js';

const money = z.number().int().min(0).max(1_000_000_000_000);
export function shiftRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission('shift.own'));
  router.use(handoverRoutes(db));
  router.get('/', async (req, res) =>
    res.json({
      shifts: await db.query(
        'SELECT * FROM shifts WHERE user_id=$1 ORDER BY opened_at DESC LIMIT 30',
        [req.user.id],
      ),
    }),
  );
  router.post('/open', async (req, res) => {
    const input = z
      .object({
        openingCash: money,
        label: z.string().trim().min(2).max(80).default('Ca tùy chỉnh'),
      })
      .strict()
      .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      'shift.open',
      req.get('Idempotency-Key'),
      input,
      async (tx) => {
        if (
          (
            await tx.query("SELECT id FROM shifts WHERE user_id=$1 AND status='open'", [
              req.user.id,
            ])
          ).length
        )
          throw new AppError(409, 'SHIFT_ALREADY_OPEN', 'Bạn đã có một ca đang mở.');
        const id = randomUUID();
        const [shift] = await tx.query(
          'INSERT INTO shifts(id,user_id,opening_cash,label) VALUES($1,$2,$3,$4) RETURNING *',
          [id, req.user.id, input.openingCash, input.label],
        );
        await audit(tx, req.user, 'shift.opened', 'shift', id, input);
        await emit(tx, 'shift.opened', id, { userId: req.user.id });
        return { shift };
      },
    );
    res.status(201).json(result);
  });
  router.post('/:id/close', async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const input = z
      .object({ countedCash: money, reason: z.string().trim().max(500).default('') })
      .strict()
      .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      `shift.close:${id}`,
      req.get('Idempotency-Key'),
      input,
      async (tx) => {
        const [shift] = await tx.query(
          'SELECT * FROM shifts WHERE id=$1 AND user_id=$2 FOR UPDATE',
          [id, req.user.id],
        );
        if (!shift) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ca của bạn.');
        if (shift.status !== 'open') throw new AppError(409, 'SHIFT_CLOSED', 'Ca đã đóng.');
        const outstanding = await tx.query(
          "SELECT id FROM dining_sessions WHERE responsible_user_id=$1 AND status='open'",
          [req.user.id],
        );
        const cooking = await tx.query(
          "SELECT id FROM kitchen_tasks WHERE assignee_id=$1 AND state='cooking'",
          [req.user.id],
        );
        if (outstanding.length || cooking.length)
          throw new AppError(
            409,
            'OUTSTANDING_WORK',
            'Còn bàn hoặc món đang phụ trách. Hoàn tất hoặc bàn giao trước khi đóng ca.',
          );
        const [cash] = await tx.query(
          "SELECT COALESCE(sum(amount),0) AS total FROM register_entries WHERE shift_id=$1 AND method='cash'",
          [id],
        );
        const expected = Number(shift.opening_cash) + Number(cash?.total);
        if (expected !== input.countedCash && input.reason.length < 3)
          throw new AppError(422, 'VARIANCE_REASON_REQUIRED', 'Cần ghi lý do chênh lệch tiền mặt.');
        const [closed] = await tx.query(
          "UPDATE shifts SET status='closed',closed_at=now(),counted_cash=$1,variance_reason=$2,expected_cash=$3 WHERE id=$4 RETURNING *",
          [input.countedCash, input.reason || null, expected, id],
        );
        await tx.query('UPDATE sale_limits SET active=false WHERE shift_id=$1 AND active', [id]);
        await tx.query(
          "UPDATE shift_handovers SET status='cancelled',resolved_at=now(),response_note='Ca đã kết thúc.' WHERE status='pending' AND (from_shift_id=$1 OR to_shift_id=$1)",
          [id],
        );
        await audit(
          tx,
          req.user,
          'shift.closed',
          'shift',
          id,
          { countedCash: input.countedCash },
          input.reason,
        );
        const released = await tx.query(
          "UPDATE service_requests SET status='waiting',claimed_by=NULL,claimed_at=NULL WHERE claimed_by=$1 AND status='working' RETURNING session_id",
          [req.user.id],
        );
        for (const item of released) await emit(tx, 'service.changed', String(item.session_id), {});
        await emit(tx, 'shift.closed', id, { userId: req.user.id });
        return { shift: closed };
      },
    );
    res.json(result);
  });
  return router;
}
