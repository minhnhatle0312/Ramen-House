import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { idSchema, openShift } from '../../shared/validation/common.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { availability, resolveRecipe } from './service.js';

export interface SaleLimit extends Record<string, unknown> {
  id: string;
  dish_id: string | null;
  option_id: string | null;
  max_portions: number;
  reserved_portions: number;
  consumed_portions: number;
}
export async function activeLimits(tx: Sql, dishIds: string[], optionIds: string[], lock = false) {
  return tx.query<SaleLimit>(
    `SELECT l.* FROM sale_limits l JOIN shifts s ON s.id=l.shift_id
    WHERE l.active AND l.expires_at>now() AND s.status='open' AND (l.dish_id=ANY($1::uuid[]) OR l.option_id=ANY($2::uuid[]))
    ORDER BY l.id ${lock ? 'FOR UPDATE OF l' : ''}`,
    [dishIds, optionIds],
  );
}
export const remainingLimit = (limit: SaleLimit) =>
  limit.max_portions - limit.reserved_portions - limit.consumed_portions;
export async function transitionLimitHolds(tx: Sql, taskId: string, action: 'claim' | 'cancel') {
  const holds = await tx.query(
    "SELECT * FROM sale_limit_holds WHERE task_id=$1 AND state='held' ORDER BY limit_id",
    [taskId],
  );
  if (!holds.length) return;
  await tx.query('SELECT id FROM sale_limits WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
    holds.map((h) => h.limit_id),
  ]);
  for (const hold of holds) {
    await tx.query(
      'UPDATE sale_limits SET reserved_portions=reserved_portions-1,consumed_portions=consumed_portions+$1 WHERE id=$2',
      [action === 'claim' ? 1 : 0, hold.limit_id],
    );
    await tx.query('UPDATE sale_limit_holds SET state=$1 WHERE task_id=$2 AND limit_id=$3', [
      action === 'claim' ? 'consumed' : 'released',
      taskId,
      hold.limit_id,
    ]);
  }
}

export function saleLimitRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('kitchen.write'));
  r.get('/sale-limits', async (_req, res) =>
    res.json({
      limits:
        await db.query(`SELECT l.*,d.name AS dish_name,o.name AS option_name,s.label AS shift_label,
    l.active AND l.expires_at>now() AND s.status='open' AS effective
    FROM sale_limits l LEFT JOIN dishes d ON d.id=l.dish_id LEFT JOIN dish_options o ON o.id=l.option_id
    JOIN shifts s ON s.id=l.shift_id ORDER BY l.created_at DESC LIMIT 100`),
    }),
  );
  r.post('/sale-limits', async (req, res) => {
    const i = z
      .object({
        dishId: idSchema.nullable(),
        optionId: idSchema.nullable(),
        remaining: z.number().int().min(0).max(10000),
        expiresAt: z.iso.datetime({ offset: true }),
        reason: z.string().trim().min(3).max(500),
      })
      .refine((i) => Boolean(i.dishId) !== Boolean(i.optionId), 'Chọn món hoặc topping.')
      .parse(req.body);
    const expires = new Date(i.expiresAt);
    if (expires.getTime() <= Date.now() || expires.getTime() > Date.now() + 24 * 3600_000)
      throw new AppError(422, 'LIMIT_EXPIRY', 'Giới hạn phải kết thúc trong 24 giờ tới.');
    const result = await db.transaction(async (tx) => {
      const shift = await openShift(tx, req.user.id);
      let dishId = i.dishId;
      if (i.optionId) {
        const [option] = await tx.query('SELECT dish_id FROM dish_options WHERE id=$1', [
          i.optionId,
        ]);
        if (!option) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy topping.');
        dishId = String(option.dish_id);
      }
      await tx.query('SELECT id FROM dishes WHERE id=$1 FOR UPDATE', [dishId]);
      if (i.optionId)
        await tx.query('SELECT id FROM dish_options WHERE id=$1 FOR UPDATE', [i.optionId]);
      const recipe = await resolveRecipe(tx, dishId!, i.optionId ? [i.optionId] : []);
      const [existing] = await tx.query(
        'SELECT * FROM sale_limits WHERE active AND (dish_id=$1 OR option_id=$2) FOR UPDATE',
        [i.dishId, i.optionId],
      );
      await tx.query('SELECT id FROM ingredients WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
        recipe.ingredients.map((i) => i.ingredientId),
      ]);
      const maximum = await availability(tx, recipe);
      if (i.remaining > maximum)
        throw new AppError(
          409,
          'LIMIT_EXCEEDS_STOCK',
          `Kho chỉ đủ tối đa ${maximum} phần cho cấu hình này.`,
        );
      // Preserve reservations from earlier orders; changing a cap does not recreate their holds.
      let id: string;
      if (existing && existing.shift_id === shift.id) {
        id = String(existing.id);
        await tx.query(
          'UPDATE sale_limits SET max_portions=reserved_portions+consumed_portions+$1,expires_at=$2,reason=$3,actor_id=$4 WHERE id=$5',
          [i.remaining, expires, i.reason, req.user.id, id],
        );
      } else {
        if (existing)
          await tx.query('UPDATE sale_limits SET active=false WHERE id=$1', [existing.id]);
        id = randomUUID();
        await tx.query(
          'INSERT INTO sale_limits(id,dish_id,option_id,shift_id,max_portions,expires_at,actor_id,reason) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
          [id, i.dishId, i.optionId, shift.id, i.remaining, expires, req.user.id, i.reason],
        );
      }
      await audit(
        tx,
        req.user,
        'sale_limit.updated',
        'sale_limit',
        id,
        { remaining: i.remaining, maximum },
        i.reason,
      );
      await emit(tx, 'sale-status.changed', dishId!, {});
      return { id, maximum };
    });
    res.json(result);
  });
  r.post('/options/:id/sale-status', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          locked: z.boolean(),
          reason: z.string().trim().min(3).max(500),
          expectedReturnAt: z.iso.datetime({ offset: true }).nullable().default(null),
        })
        .parse(req.body);
    await db.transaction(async (tx) => {
      const [option] = await tx.query('SELECT dish_id FROM dish_options WHERE id=$1', [id]);
      if (!option) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy topping.');
      await tx.query('SELECT id FROM dishes WHERE id=$1 FOR UPDATE', [option.dish_id]);
      await tx.query(
        'UPDATE dish_options SET manual_lock=$1,lock_reason=$2,expected_return_at=$3 WHERE id=$4',
        [i.locked, i.reason, i.expectedReturnAt, id],
      );
      await audit(tx, req.user, 'option.sale_status', 'option', id, { locked: i.locked }, i.reason);
      await emit(tx, 'sale-status.changed', String(option.dish_id), {});
    });
    res.json({ id });
  });
  return r;
}
