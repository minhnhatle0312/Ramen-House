import { Router } from 'express';
import { z } from 'zod';
import { requirePermission } from '../../shared/authorization/auth.js';
import type { Database } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emit } from '../../shared/events/outbox.js';
import { audit } from '../audit/audit.js';

export function stations(db: Database) {
  const r = Router();
  r.get('/history', requirePermission('kitchen.read'), async (req, res) => {
    const task = z.uuid().optional().parse(req.query.task);
    const events = await db.query(
      `SELECT e.id,e.action,e.reason,e.created_at,u.display_name,l.name_snapshot,l.table_snapshot,k.portion_index,b.batch_no
 FROM kitchen_events e JOIN kitchen_tasks k ON k.id=e.task_id JOIN order_lines l ON l.id=k.line_id
 JOIN order_batches b ON b.id=l.batch_id JOIN users u ON u.id=e.actor_id
 WHERE ($1::uuid IS NULL OR e.task_id=$1) ORDER BY e.created_at DESC LIMIT 100`,
      [task ?? null],
    );
    res.json({ events });
  });
  r.get('/routing', requirePermission('menu.manage'), async (_req, res) => {
    res.json({
      dishes:
        await db.query(`SELECT d.id,d.name,coalesce(r.station,initial_station(d.code,d.broth,c.name)) AS station
 FROM dishes d JOIN categories c ON c.id=d.category_id LEFT JOIN kitchen_routing r ON r.dish_id=d.id ORDER BY d.name`),
    });
  });
  r.post('/routing', requirePermission('menu.manage'), async (req, res) => {
    const i = z
      .discriminatedUnion('mode', [
        z.object({ mode: z.literal('assign'), dishId: z.uuid(), station: z.string() }),
        z.object({ mode: z.literal('enable'), station: z.string(), enabled: z.boolean() }),
      ])
      .parse(req.body);
    await db.transaction(async (tx) => {
      const [station] = await tx.query('SELECT * FROM kitchen_stations WHERE code=$1 FOR UPDATE', [
        i.station,
      ]);
      if (!station) throw new AppError(404, 'UNKNOWN_STATION', 'Không tìm thấy trạm.');
      if (i.mode === 'enable') {
        if (i.station === 'final' && !i.enabled)
          throw new AppError(
            409,
            'FINAL_REQUIRED',
            'Trạm hoàn thiện tiếp nhận món khi trạm khác tắt.',
          );
        await tx.query('UPDATE kitchen_stations SET enabled=$1 WHERE code=$2', [
          i.enabled,
          i.station,
        ]);
      } else {
        if (!station.enabled) throw new AppError(409, 'DISABLED', 'Trạm này đã tắt.');
        const [dish] = await tx.query('SELECT id FROM dishes WHERE id=$1', [i.dishId]);
        if (!dish) throw new AppError(404, 'DISH_GONE', 'Không tìm thấy món.');
        await tx.query(
          'INSERT INTO kitchen_routing(dish_id,station) VALUES($1,$2) ON CONFLICT(dish_id) DO UPDATE SET station=excluded.station',
          [i.dishId, i.station],
        );
      }
      await audit(tx, req.user, 'kitchen.station', 'station', i.station, i);
      await emit(tx, 'kitchen.station', i.station, {});
    });
    res.sendStatus(204);
  });
  return r;
}
