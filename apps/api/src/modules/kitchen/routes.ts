import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, openSession, openShift, touchSession } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { transitionLimitHolds } from '../menu/sale-limits.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { stations } from './stations.js';

export function kitchenRoutes(db: Database) {
  const r = Router();
  r.use(stations(db));
  r.get(
    '/',
    (req, _res, next) => {
      if (!req.user.permissions.some((p) => p === 'service.write' || p === 'kitchen.read'))
        throw new AppError(403, 'FORBIDDEN', 'Không có quyền xem bếp.');
      next();
    },
    async (req, res) =>
      res.json({
        now: new Date(),
        low: req.user.permissions.includes('kitchen.read')
          ? await db.query(
              'SELECT name,unit,(on_hand-held)::float8 AS remaining FROM ingredients WHERE on_hand-held<=warning_threshold ORDER BY on_hand-held,name',
            )
          : [],
        stations: await db.query(
          'SELECT code,name,enabled FROM kitchen_stations ORDER BY sort_order',
        ),
        tasks:
          await db.query(`SELECT k.*,l.name_snapshot,l.options_snapshot,l.notes,l.seat_label,l.quantity,l.table_snapshot,b.batch_no,b.session_id,b.submitted_at,u.display_name AS assignee_name,
    cr.reason AS cancellation_reason,cr.id AS cancellation_id,b.id AS batch_id,rv.avoid_ingredients,
    CASE WHEN ks.enabled THEN k.station ELSE 'final' END AS active_station,
    COALESCE((SELECT string_agg(t.code,', ' ORDER BY t.code) FROM session_tables st JOIN dining_tables t ON t.id=st.table_id WHERE st.session_id=b.session_id AND st.detached_at IS NULL),l.table_snapshot) AS table_code
    FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id LEFT JOIN users u ON u.id=k.assignee_id
    JOIN kitchen_stations ks ON ks.code=k.station JOIN dining_sessions ds ON ds.id=b.session_id LEFT JOIN reservations rv ON rv.id=ds.reservation_id
    LEFT JOIN order_cancellation_requests cr ON cr.task_id=k.id AND cr.status='pending'
    WHERE k.state NOT IN ('served','cancelled') OR b.submitted_at>now()-interval '1 day' ORDER BY b.submitted_at,k.sequence_no`),
      }),
  );
  r.post('/:id/action', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          action: z.enum([
            'claim',
            'ready',
            'serve',
            'cancel',
            'request-cancel',
            'reject-cancel',
            'route',
            'delay',
            'remake',
          ]),
          reason: z.string().max(500).default(''),
          ingredientPolicy: z.enum(['consumption', 'waste']).default('waste'),
        })
        .parse(req.body);
    const permission = ['serve', 'request-cancel'].includes(i.action)
      ? 'service.write'
      : 'kitchen.write';
    if (!req.user.permissions.includes(permission))
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thao tác phần món này.');
    const result = await idempotent(
      db,
      req.user.id,
      `kitchen.action:${id}`,
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        await openShift(tx, req.user.id);
        const [reference] = await tx.query(
          'SELECT b.session_id FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id WHERE k.id=$1',
          [id],
        );
        if (!reference) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phần món.');
        const sessionId = String(reference.session_id);
        await openSession(tx, sessionId);
        const [currentSession] = await tx.query(
          'SELECT b.session_id FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id WHERE k.id=$1',
          [id],
        );
        if (currentSession?.session_id !== sessionId)
          throw new AppError(
            409,
            'SESSION_CHANGED',
            'Phiếu vừa chuyển sang phiên khác. Hãy cập nhật bảng bếp rồi thử lại.',
          );
        const [task] = await tx.query('SELECT * FROM kitchen_tasks WHERE id=$1 FOR UPDATE', [id]);
        if (!task) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phần món.');
        const [request] = await tx.query(
          "SELECT * FROM order_cancellation_requests WHERE task_id=$1 AND status='pending' FOR UPDATE",
          [id],
        );
        if (request && ['claim', 'ready', 'serve', 'route', 'delay', 'remake'].includes(i.action))
          throw new AppError(
            409,
            'CANCELLATION_PENDING',
            'Cần duyệt hoặc từ chối yêu cầu hủy trước khi tiếp tục phần món.',
          );
        const allowed =
          i.action === 'claim'
            ? task.state === 'waiting'
            : i.action === 'ready'
              ? task.state === 'cooking'
              : i.action === 'serve'
                ? task.state === 'ready'
                : ['waiting', 'cooking', 'ready'].includes(String(task.state));
        if (!allowed)
          throw new AppError(
            409,
            'TASK_CHANGED',
            'Phần món đã được xử lý hoặc trạng thái đã thay đổi.',
          );
        if (i.action === 'ready' && task.assignee_id !== req.user.id && req.user.role !== 'admin')
          throw new AppError(403, 'NOT_ASSIGNEE', 'Chỉ người đang phụ trách được báo hoàn tất.');
        if (
          ['cancel', 'request-cancel', 'reject-cancel'].includes(i.action) &&
          i.reason.trim().length < 3
        )
          throw new AppError(422, 'REASON_REQUIRED', 'Cần lý do duyệt hủy.');
        if (['route', 'delay', 'remake'].includes(i.action)) {
          if (task.assignee_id && task.assignee_id !== req.user.id && req.user.role !== 'admin')
            throw new AppError(
              403,
              'NOT_ASSIGNEE',
              'Chỉ người phụ trách hoặc quản trị viên được cập nhật.',
            );
          if (i.action === 'remake' ? task.state === 'waiting' : task.state === 'ready')
            throw new AppError(409, 'TASK_CHANGED', 'Trạng thái phần món không phù hợp.');
          if (i.reason.trim().length < 3)
            throw new AppError(422, 'REASON_REQUIRED', 'Nhập lý do ít nhất 3 ký tự.');
          if (i.action === 'route') {
            const [station] = await tx.query(
              'SELECT code FROM kitchen_stations WHERE code=$1 AND enabled FOR SHARE',
              [i.reason],
            );
            if (!station) throw new AppError(409, 'DISABLED', 'Trạm bếp không hoạt động.');
            await tx.query('UPDATE kitchen_tasks SET station=$1 WHERE id=$2', [i.reason, id]);
          } else if (i.action === 'delay') {
            await tx.query('UPDATE kitchen_tasks SET delay_reason=$1 WHERE id=$2', [
              i.reason.trim(),
              id,
            ]);
          } else {
            await tx.query(
              "UPDATE kitchen_tasks SET state='cooking',ready_at=NULL,remake_count=remake_count+1,delay_reason=NULL WHERE id=$1",
              [id],
            );
          }
        }
        if (i.action === 'request-cancel') {
          if (request)
            throw new AppError(
              409,
              'CANCELLATION_PENDING',
              'Phần món đã có yêu cầu hủy chờ duyệt.',
            );
          await tx.query(
            'INSERT INTO order_cancellation_requests(id,task_id,requested_by,reason) VALUES($1,$2,$3,$4)',
            [randomUUID(), id, req.user.id, i.reason],
          );
        }
        if (i.action === 'reject-cancel') {
          if (!request) throw new AppError(409, 'NO_REQUEST', 'Không có yêu cầu hủy chờ duyệt.');
          await tx.query(
            "UPDATE order_cancellation_requests SET status='rejected',resolved_by=$1,resolved_at=now(),resolution_reason=$2 WHERE id=$3",
            [req.user.id, i.reason, request.id],
          );
        }
        if (i.action === 'claim' || i.action === 'cancel') {
          await transitionLimitHolds(tx, id, i.action);
          const holds = await tx.query(
            'SELECT * FROM stock_holds WHERE task_id=$1 ORDER BY ingredient_id',
            [id],
          );
          await tx.query(
            'SELECT id FROM ingredients WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
            [holds.map((h) => h.ingredient_id)],
          );
          for (const h of holds) {
            const held = h.state === 'held';
            if (held) {
              const consume = i.action === 'claim';
              await tx.query('UPDATE ingredients SET held=held-$1,on_hand=on_hand-$2 WHERE id=$3', [
                h.quantity,
                consume ? h.quantity : 0,
                h.ingredient_id,
              ]);
              await tx.query(
                'UPDATE stock_holds SET state=$1 WHERE task_id=$2 AND ingredient_id=$3',
                [consume ? 'consumed' : 'released', id, h.ingredient_id],
              );
              await tx.query(
                'INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
                [
                  randomUUID(),
                  h.ingredient_id,
                  consume ? 'cook' : 'release',
                  consume ? -Number(h.quantity) : 0,
                  -Number(h.quantity),
                  id,
                  req.user.id,
                  i.reason,
                ],
              );
            } else if (
              i.action === 'cancel' &&
              h.state === 'consumed' &&
              i.ingredientPolicy === 'waste'
            ) {
              await tx.query(
                "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES($1,$2,'waste_after_cooking',0,0,$3,$4,$5)",
                [randomUUID(), h.ingredient_id, id, req.user.id, i.reason],
              );
            }
          }
        }
        if (i.action === 'claim')
          await tx.query(
            "UPDATE kitchen_tasks SET state='cooking',assignee_id=$1,claimed_at=now() WHERE id=$2",
            [req.user.id, id],
          );
        if (i.action === 'ready')
          await tx.query("UPDATE kitchen_tasks SET state='ready',ready_at=now() WHERE id=$1", [id]);
        if (i.action === 'serve')
          await tx.query(
            "UPDATE kitchen_tasks SET state='served',served_at=now(),served_by=$1 WHERE id=$2",
            [req.user.id, id],
          );
        if (i.action === 'cancel')
          await tx.query(
            "UPDATE kitchen_tasks SET state='cancelled',cancelled_by=$1,cancel_reason=$2 WHERE id=$3",
            [req.user.id, i.reason, id],
          );
        if (i.action === 'cancel') {
          const [line] = await tx.query(
            'SELECT base_price+option_price AS amount FROM order_lines WHERE id=$1',
            [task.line_id],
          );
          const policy = task.state === 'waiting' ? 'release' : i.ingredientPolicy;
          const requestId = request?.id ?? randomUUID();
          if (!request)
            await tx.query(
              'INSERT INTO order_cancellation_requests(id,task_id,requested_by,reason) VALUES($1,$2,$3,$4)',
              [requestId, id, req.user.id, i.reason],
            );
          await tx.query(
            "UPDATE order_cancellation_requests SET status='approved',resolved_by=$1,resolved_at=now(),resolution_reason=$2,ingredient_policy=$3,adjustment_amount=$4 WHERE id=$5",
            [req.user.id, i.reason, policy, line?.amount ?? 0, requestId],
          );
        }
        await tx.query(
          'INSERT INTO kitchen_events(id,task_id,action,actor_id,reason) VALUES($1,$2,$3,$4,$5)',
          [randomUUID(), id, i.action, req.user.id, i.reason],
        );
        if (i.action === 'cancel') await touchSession(tx, sessionId);
        await audit(tx, req.user, 'kitchen.' + i.action, 'task', id, {}, i.reason);
        await emit(
          tx,
          i.action === 'delay'
            ? 'kitchen.delayed'
            : i.action === 'remake'
              ? 'kitchen.remake'
              : 'kitchen.changed',
          sessionId,
          { taskId: id, action: i.action },
        );
        return { id };
      },
    );
    res.json(result);
  });
  r.get('/cancellations/:sessionId', requirePermission('service.write'), async (req, res) => {
    const sessionId = idSchema.parse(req.params.sessionId);
    res.json({
      requests: await db.query(
        `SELECT c.*,l.name_snapshot,k.portion_index,u.display_name AS requester_name,v.display_name AS resolver_name
      FROM order_cancellation_requests c JOIN kitchen_tasks k ON k.id=c.task_id
      JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id
      JOIN users u ON u.id=c.requested_by LEFT JOIN users v ON v.id=c.resolved_by
      WHERE b.session_id=$1 ORDER BY c.requested_at DESC`,
        [sessionId],
      ),
    });
  });
  r.get('/feedback', requirePermission('kitchen.read'), async (_req, res) =>
    res.json({
      feedback: await db.query(
        'SELECT f.*,u.display_name FROM kitchen_feedback f JOIN users u ON u.id=f.author_id ORDER BY f.created_at DESC LIMIT 100',
      ),
    }),
  );
  r.post('/feedback', requirePermission('kitchen.read'), async (req, res) => {
    const i = z
        .object({
          body: z.string().trim().min(5).max(3000),
          dishId: idSchema.nullable().default(null),
        })
        .parse(req.body),
      id = randomUUID();
    await db.query('INSERT INTO kitchen_feedback(id,author_id,dish_id,body) VALUES($1,$2,$3,$4)', [
      id,
      req.user.id,
      i.dishId,
      i.body,
    ]);
    res.status(201).json({ id });
  });
  r.patch('/feedback/:id', requirePermission('menu.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          status: z.enum(['new', 'reviewing', 'replied', 'applied']),
          response: z.string().min(1).max(3000),
        })
        .parse(req.body);
    await db.query('UPDATE kitchen_feedback SET status=$1,response=$2 WHERE id=$3', [
      i.status,
      i.response,
      id,
    ]);
    res.json({ id });
  });
  return r;
}
