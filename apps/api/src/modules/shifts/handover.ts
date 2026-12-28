import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { idSchema, openShift } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';

export function handoverRoutes(db: Database) {
  const router = Router();
  router.get('/work', async (req, res) => {
    const sessions = await db.query(
      `SELECT s.id,s.guest_count,s.version,
      COALESCE((SELECT string_agg(t.code,', ' ORDER BY t.code) FROM session_tables st JOIN dining_tables t ON t.id=st.table_id WHERE st.session_id=s.id AND st.detached_at IS NULL),(SELECT 'Mang đi #'||number FROM takeaway WHERE session_id=s.id)) AS tables
      FROM dining_sessions s WHERE s.responsible_user_id=$1 AND s.status='open' ORDER BY s.opened_at`,
      [req.user.id],
    );
    const tasks = await db.query(
      `SELECT k.id,l.name_snapshot,b.session_id,k.state FROM kitchen_tasks k
      JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id
      WHERE k.assignee_id=$1 AND k.state='cooking' ORDER BY k.sequence_no`,
      [req.user.id],
    );
    const colleagues = await db.query(
      `SELECT u.id,u.display_name,u.role_code,s.id AS shift_id FROM users u
      JOIN shifts s ON s.user_id=u.id AND s.status='open' WHERE u.status='active' AND u.id<>$1 ORDER BY u.display_name`,
      [req.user.id],
    );
    const handovers = await db.query(
      `SELECT h.*,f.display_name AS from_name,t.display_name AS to_name
      FROM shift_handovers h JOIN users f ON f.id=h.from_user_id JOIN users t ON t.id=h.to_user_id
      WHERE h.from_user_id=$1 OR h.to_user_id=$1 ORDER BY h.created_at DESC LIMIT 50`,
      [req.user.id],
    );
    res.json({ sessions, tasks, colleagues, handovers });
  });

  router.post('/handover', async (req, res) => {
    const input = z
      .object({
        toUserId: idSchema,
        sessionIds: z.array(idSchema).max(100),
        taskIds: z.array(idSchema).max(200),
        note: z.string().trim().min(3).max(2000),
      })
      .refine(
        (i) => i.sessionIds.length + i.taskIds.length > 0,
        'Chọn ít nhất một bàn hoặc phần món để bàn giao.',
      )
      .refine(
        (i) =>
          new Set(i.sessionIds).size === i.sessionIds.length &&
          new Set(i.taskIds).size === i.taskIds.length,
        'Có công việc bị chọn trùng.',
      )
      .parse(req.body);
    if (input.toUserId === req.user.id)
      throw new AppError(422, 'SELF_HANDOVER', 'Hãy chọn người nhận khác.');
    const result = await idempotent(
      db,
      req.user.id,
      'shift.handover',
      req.get('Idempotency-Key'),
      input,
      async (tx) => {
        const [recipient] = await tx.query("SELECT * FROM users WHERE id=$1 AND status='active'", [
          input.toUserId,
        ]);
        if (!recipient)
          throw new AppError(409, 'RECIPIENT_UNAVAILABLE', 'Người nhận không còn hoạt động.');
        const recipientPermissions = await tx.query(
          'SELECT permission_code FROM effective_permissions WHERE user_id=$1',
          [input.toUserId],
        );
        if (
          input.sessionIds.length &&
          !recipientPermissions.some((p) => p.permission_code === 'service.write')
        )
          throw new AppError(409, 'RECIPIENT_ROLE', 'Người nhận không có quyền phục vụ bàn.');
        if (
          input.taskIds.length &&
          !recipientPermissions.some((p) => p.permission_code === 'kitchen.write')
        )
          throw new AppError(409, 'RECIPIENT_ROLE', 'Người nhận không có quyền chế biến.');
        const shifts = await tx.query(
          "SELECT * FROM shifts WHERE user_id=ANY($1::uuid[]) AND status='open' ORDER BY id FOR UPDATE",
          [[req.user.id, input.toUserId]],
        );
        const from = shifts.find((s) => s.user_id === req.user.id),
          to = shifts.find((s) => s.user_id === input.toUserId);
        if (!from || !to)
          throw new AppError(
            409,
            'SHIFT_REQUIRED',
            'Người giao và người nhận đều cần có ca đang mở.',
          );
        const sessions = await tx.query(
          "SELECT id FROM dining_sessions WHERE id=ANY($1::uuid[]) AND responsible_user_id=$2 AND status='open' ORDER BY id FOR UPDATE",
          [input.sessionIds, req.user.id],
        );
        const tasks = await tx.query(
          "SELECT id FROM kitchen_tasks WHERE id=ANY($1::uuid[]) AND assignee_id=$2 AND state='cooking' ORDER BY id FOR UPDATE",
          [input.taskIds, req.user.id],
        );
        if (sessions.length !== input.sessionIds.length || tasks.length !== input.taskIds.length)
          throw new AppError(
            409,
            'WORK_CHANGED',
            'Có công việc không còn do bạn phụ trách hoặc đã hoàn tất.',
          );
        const pending = await tx.query(
          "SELECT id FROM shift_handovers WHERE status='pending' AND (session_ids && $1::uuid[] OR task_ids && $2::uuid[])",
          [input.sessionIds, input.taskIds],
        );
        if (pending.length)
          throw new AppError(
            409,
            'HANDOVER_PENDING',
            'Có công việc đang chờ xác nhận bàn giao. Hủy yêu cầu cũ trước.',
          );
        const id = randomUUID();
        await tx.query(
          'INSERT INTO shift_handovers(id,from_user_id,to_user_id,from_shift_id,to_shift_id,session_ids,task_ids,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
          [
            id,
            req.user.id,
            input.toUserId,
            from.id,
            to.id,
            input.sessionIds,
            input.taskIds,
            input.note,
          ],
        );
        await audit(
          tx,
          req.user,
          'shift.handover_requested',
          'handover',
          id,
          { toUserId: input.toUserId },
          input.note,
        );
        await emit(tx, 'shift.handover_requested', id, { recipientId: input.toUserId });
        return { id };
      },
      [input.toUserId],
    );
    res.status(201).json(result);
  });

  router.post('/handover/:id/respond', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      input = z
        .object({
          action: z.enum(['accept', 'reject', 'cancel']),
          note: z.string().trim().max(1000).default(''),
        })
        .parse(req.body);
    const [reference] = await db.query(
      'SELECT from_user_id,to_user_id FROM shift_handovers WHERE id=$1 AND (from_user_id=$2 OR to_user_id=$2)',
      [id, req.user.id],
    );
    if (!reference)
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu bàn giao của bạn.');
    const result = await idempotent(
      db,
      req.user.id,
      `handover.respond:${id}`,
      req.get('Idempotency-Key'),
      input,
      async (tx) => {
        const [h] = await tx.query('SELECT * FROM shift_handovers WHERE id=$1 FOR UPDATE', [id]);
        if (!h || h.status !== 'pending')
          throw new AppError(409, 'HANDOVER_RESOLVED', 'Yêu cầu đã được xử lý.');
        if (
          input.action === 'cancel' ? h.from_user_id !== req.user.id : h.to_user_id !== req.user.id
        )
          throw new AppError(403, 'FORBIDDEN', 'Không có quyền xử lý yêu cầu này.');
        if (input.action === 'accept') {
          const shifts = await tx.query(
            "SELECT id,user_id FROM shifts WHERE id=ANY($1::uuid[]) AND status='open' ORDER BY id FOR UPDATE",
            [[h.from_shift_id, h.to_shift_id]],
          );
          if (shifts.length !== 2)
            throw new AppError(409, 'SHIFT_CHANGED', 'Một ca đã kết thúc. Hãy lập bàn giao mới.');
          const sessionIds = h.session_ids as string[],
            taskIds = h.task_ids as string[];
          if (sessionIds.length && !req.user.permissions.includes('service.write'))
            throw new AppError(403, 'FORBIDDEN', 'Không có quyền nhận bàn.');
          if (taskIds.length && !req.user.permissions.includes('kitchen.write'))
            throw new AppError(403, 'FORBIDDEN', 'Không có quyền nhận phần món.');
          const sessions = await tx.query(
            'SELECT * FROM dining_sessions WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
            [sessionIds],
          );
          const tasks = await tx.query(
            'SELECT * FROM kitchen_tasks WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
            [taskIds],
          );
          if (
            sessions.length !== sessionIds.length ||
            sessions.some((s) => s.status !== 'open' || s.responsible_user_id !== h.from_user_id) ||
            tasks.length !== taskIds.length ||
            tasks.some((t) => t.state !== 'cooking' || t.assignee_id !== h.from_user_id)
          )
            throw new AppError(
              409,
              'WORK_CHANGED',
              'Trách nhiệm hoặc trạng thái công việc đã thay đổi. Từ chối yêu cầu và lập lại với công việc hiện tại.',
            );
          await tx.query(
            'UPDATE dining_sessions SET responsible_user_id=$1 WHERE id=ANY($2::uuid[])',
            [req.user.id, sessionIds],
          );
          await tx.query('UPDATE kitchen_tasks SET assignee_id=$1 WHERE id=ANY($2::uuid[])', [
            req.user.id,
            taskIds,
          ]);
          await tx.query(
            "UPDATE service_requests SET claimed_by=$1 WHERE session_id=ANY($2::uuid[]) AND claimed_by=$3 AND status='working'",
            [req.user.id, sessionIds, h.from_user_id],
          );
          if (sessionIds.length) await emit(tx, 'service.changed', String(sessionIds[0]), {});
          if (taskIds.length) await emit(tx, 'kitchen.changed', id, { action: 'handover' });
          for (const taskId of taskIds)
            await tx.query(
              "INSERT INTO kitchen_events(id,task_id,action,actor_id,reason) VALUES($1,$2,'handover',$3,$4)",
              [randomUUID(), taskId, req.user.id, String(h.note)],
            );
          // Assignment changes only: original claim timestamps and stock consumption stay unchanged.
        }
        const status =
          input.action === 'accept'
            ? 'accepted'
            : input.action === 'reject'
              ? 'rejected'
              : 'cancelled';
        await tx.query(
          'UPDATE shift_handovers SET status=$1,resolved_at=now(),response_note=$2 WHERE id=$3',
          [status, input.note, id],
        );
        await audit(
          tx,
          req.user,
          'shift.handover_' + status,
          'handover',
          id,
          { fromUserId: h.from_user_id, toUserId: h.to_user_id },
          input.note,
        );
        await emit(tx, 'shift.handover_resolved', id, { status, recipientId: h.from_user_id });
        return { id, status };
      },
      [String(reference.from_user_id), String(reference.to_user_id)],
    );
    res.json(result);
  });

  router.get('/:id/summary', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const [shift] = await db.query('SELECT * FROM shifts WHERE id=$1 AND user_id=$2', [
      id,
      req.user.id,
    ]);
    if (!shift) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy ca của bạn.');
    const [payments] = await db.query(
      `SELECT COALESCE(sum(amount) FILTER(WHERE method='cash'),0) AS cash,
      COALESCE(sum(amount) FILTER(WHERE method='simulated_qr'),0) AS simulated,count(*) FILTER(WHERE kind='settlement')::int AS invoice_count FROM register_entries WHERE shift_id=$1 AND kind IN ('settlement','advance')`,
      [id],
    );
    const [refunds] = await db.query(
      `SELECT COALESCE(-sum(amount) FILTER(WHERE method='cash'),0) AS cash,COALESCE(-sum(amount) FILTER(WHERE method='simulated_qr'),0) AS simulated FROM register_entries WHERE shift_id=$1 AND kind IN ('refund','return')`,
      [id],
    );
    res.json({
      shift,
      payments,
      refunds,
      expectedCash: Number(shift.opening_cash) + Number(payments?.cash) - Number(refunds?.cash),
    });
  });
  return router;
}
