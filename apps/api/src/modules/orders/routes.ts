import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, openSession, openShift, touchSession } from '../../shared/validation/common.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { resolveRecipe, type ResolvedRecipe } from '../menu/service.js';
import { activeLimits, remainingLimit } from '../menu/sale-limits.js';
import { ramenPreferences, ramenSummary } from '@nhatlee/contracts';
import { checkRamen } from '../menu/ramen.js';

export const lineSchema = z
  .object({
    dishId: idSchema,
    ramen: ramenPreferences.optional(),
    quantity: z.number().int().min(1).max(50),
    optionIds: z.array(idSchema).max(20),
    notes: z.string().max(1000).default(''),
    seatLabel: z.string().max(30).default(''),
    acceptedUnitPrice: z.number().int().min(0),
  })
  .refine((l) => new Set(l.optionIds).size === l.optionIds.length, 'Tùy chọn bị trùng.');
export function orderRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('service.write'));
  r.put('/:id/draft', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({ expectedVersion: z.number().int(), lines: z.array(lineSchema).max(100) })
        .parse(req.body);
    const draft = await idempotent(
      db,
      req.user.id,
      `order.draft:${id}`,
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        await openShift(tx, req.user.id);
        await openSession(tx, id);
        const rows = await tx.query(
          'UPDATE order_drafts SET lines=$1,version=version+1,updated_at=now() WHERE session_id=$2 AND version=$3 RETURNING *',
          [JSON.stringify(i.lines), id, i.expectedVersion],
        );
        if (!rows.length)
          throw new AppError(
            409,
            'VERSION_CONFLICT',
            'Nháp đã thay đổi trên thiết bị khác. Hãy tải lại trước khi sửa.',
          );
        return rows[0];
      },
    );
    res.json({ draft });
  });
  r.post('/:id/review-prices', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { lines } = z.object({ lines: z.array(lineSchema).max(100) }).parse(req.body);
    const prices = await db.transaction(async (tx) => {
      await openSession(tx, id);
      const result = [];
      for (const [index, line] of lines.entries()) {
        const [dish] = await tx.query(
          'SELECT name,price,visible,manual_lock,broth FROM dishes WHERE id=$1',
          [line.dishId],
        );
        const options = await tx.query(
          'SELECT name,price FROM dish_options WHERE dish_id=$1 AND id=ANY($2::uuid[]) AND active AND NOT manual_lock',
          [line.dishId, line.optionIds],
        );
        if (!dish || !dish.visible || dish.manual_lock || options.length !== line.optionIds.length)
          throw new AppError(
            409,
            'DISH_UNAVAILABLE',
            `Dòng ${index + 1} có món hoặc tùy chọn đã ngừng bán. Hãy sửa hoặc xóa dòng.`,
          );
        if (line.ramen) checkRamen(dish.broth, line.ramen, options);
        result.push({
          index,
          name: String(dish.name),
          oldPrice: line.acceptedUnitPrice,
          newPrice:
            Number(dish.price) + options.reduce((sum, option) => sum + Number(option.price), 0),
        });
      }
      return result;
    });
    res.json({ prices });
  });
  r.post('/:id/submit', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ draftVersion: z.number().int() }).parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      `order.submit:${id}`,
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        await openShift(tx, req.user.id);
        await openSession(tx, id);
        const [draft] = await tx.query(
          'SELECT * FROM order_drafts WHERE session_id=$1 FOR UPDATE',
          [id],
        );
        if (!draft || draft.version !== i.draftVersion)
          throw new AppError(409, 'VERSION_CONFLICT', 'Nháp đã thay đổi. Hãy tải lại.');
        const lines = z.array(lineSchema).min(1).max(100).parse(draft.lines);
        return submitLines(tx, id, req.user, lines, true);
      },
    );
    res.status(201).json(result);
  });
  return r;
}
type Line = z.infer<typeof lineSchema>;
export async function prepareLines(tx: Sql, lines: Line[]) {
  const prepared: {
    line: z.infer<typeof lineSchema>;
    dish: Record<string, unknown>;
    options: Record<string, unknown>[];
    recipe: ResolvedRecipe;
    optionPrice: number;
  }[] = [];
  const totals = new Map<string, number>();
  // Lock catalog owners in a stable order, keeping price/recipe publication consistent with submission.
  await tx.query('SELECT id FROM dishes WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
    lines.map((l) => l.dishId),
  ]);
  const allOptionIds = lines.flatMap((l) => l.optionIds);
  if (allOptionIds.length)
    await tx.query('SELECT id FROM dish_options WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
      allOptionIds,
    ]);
  for (const line of lines) {
    const [dish] = await tx.query('SELECT * FROM dishes WHERE id=$1', [line.dishId]);
    if (!dish || !dish.visible || dish.manual_lock)
      throw new AppError(409, 'DISH_UNAVAILABLE', 'Một món đã tạm ngừng bán. Hãy chọn lại.');
    const options = await tx.query(
      'SELECT id,name,price FROM dish_options WHERE id=ANY($1::uuid[]) AND dish_id=$2 AND active AND NOT manual_lock',
      [line.optionIds, line.dishId],
    );
    if (options.length !== line.optionIds.length)
      throw new AppError(
        409,
        'OPTION_UNAVAILABLE',
        'Tùy chọn không còn bán hoặc không thuộc món này.',
      );
    if (line.ramen) checkRamen(dish.broth, line.ramen, options);
    const optionPrice = options.reduce((sum, o) => sum + Number(o.price), 0);
    if (Number(dish.price) + optionPrice !== line.acceptedUnitPrice)
      throw new AppError(
        409,
        'PRICE_CHANGED',
        `Giá ${dish.name} đã thay đổi. Tải lại thực đơn và xác nhận lại nháp.`,
      );
    const recipe = await resolveRecipe(tx, line.dishId, line.optionIds);
    for (const ingredient of recipe.ingredients)
      totals.set(
        ingredient.ingredientId,
        (totals.get(ingredient.ingredientId) ?? 0) + ingredient.quantity * line.quantity,
      );
    prepared.push({ line, dish, options, recipe, optionPrice });
  }
  const limits = await activeLimits(
    tx,
    lines.map((l) => l.dishId),
    allOptionIds,
    true,
  );
  for (const limit of limits) {
    const required = lines
      .filter(
        (l) =>
          limit.dish_id === l.dishId ||
          Boolean(limit.option_id && l.optionIds.includes(limit.option_id)),
      )
      .reduce((sum, l) => sum + l.quantity, 0);
    if (required > remainingLimit(limit))
      throw new AppError(
        409,
        'SALE_LIMIT_EXCEEDED',
        `Giới hạn ca chỉ còn ${remainingLimit(limit)} phần cho món hoặc topping này.`,
      );
  }
  await tx.query('SELECT id FROM ingredients WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE', [
    [...totals.keys()],
  ]);
  const stock = await tx.query('SELECT * FROM usable_inventory WHERE id=ANY($1::uuid[])', [
    [...totals.keys()],
  ]);
  for (const [ingredientId, required] of totals) {
    const ingredient = stock.find((s) => s.id === ingredientId);
    if (!ingredient || Number(ingredient.on_hand) - Number(ingredient.held) + 1e-7 < required)
      throw new AppError(
        409,
        'INSUFFICIENT_STOCK',
        'Nguyên liệu không đủ cho cả lượt gọi. Giảm số lượng hoặc chọn món khác.',
      );
  }

  return { prepared, limits, totals };
}
export async function submitLines(
  tx: Sql,
  id: string,
  actor: { id: string; displayName: string },
  lines: Line[],
  clearDraft: boolean,
  counter?: string,
) {
  const { prepared, limits, totals } = await prepareLines(tx, lines);
  const [sequence] = await tx.query(
    'SELECT COALESCE(max(batch_no),0)+1 AS next FROM order_batches WHERE origin_session_id=$1',
    [id],
  );
  const batchId = randomUUID();
  await tx.query(
    'INSERT INTO order_batches(id,session_id,origin_session_id,batch_no,submitted_by) VALUES($1,$2,$2,$3,$4)',
    [batchId, id, sequence?.next, actor.id],
  );
  const tables = await tx.query(
    'SELECT t.code FROM session_tables st JOIN dining_tables t ON t.id=st.table_id WHERE st.session_id=$1 AND st.detached_at IS NULL',
    [id],
  );
  for (const p of prepared) {
    const lineId = randomUUID();
    await tx.query(
      'INSERT INTO order_lines(id,batch_id,dish_id,name_snapshot,base_price,option_price,options_snapshot,recipe_snapshot,quantity,notes,seat_label,table_snapshot) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
      [
        lineId,
        batchId,
        p.line.dishId,
        p.dish.name,
        p.dish.price,
        p.optionPrice,
        JSON.stringify(p.options),
        JSON.stringify(p.line.ramen ? { ...p.recipe, ramen: p.line.ramen } : p.recipe),
        p.line.quantity,
        p.line.ramen
          ? [ramenSummary(p.line.ramen), p.line.notes].filter(Boolean).join(' · ')
          : p.line.notes,
        p.line.seatLabel,
        counter ?? tables.map((t) => t.code).join(', '),
      ],
    );
    const [route] = await tx.query(
      `SELECT coalesce(r.station,initial_station(d.code,d.broth,c.name)) AS station
      FROM dishes d JOIN categories c ON c.id=d.category_id LEFT JOIN kitchen_routing r ON r.dish_id=d.id WHERE d.id=$1`,
      [p.line.dishId],
    );
    for (let n = 1; n <= p.line.quantity; n++) {
      const taskId = randomUUID();
      await tx.query(
        'INSERT INTO kitchen_tasks(id,line_id,portion_index,station,target_minutes,allergens) VALUES($1,$2,$3,$4,$5,$6)',
        [
          taskId,
          lineId,
          n,
          route?.station ?? 'final',
          p.dish.preparation_minutes,
          p.dish.allergens,
        ],
      );
      for (const limit of limits.filter(
        (limit) =>
          limit.dish_id === p.line.dishId ||
          Boolean(limit.option_id && p.line.optionIds.includes(limit.option_id)),
      )) {
        await tx.query('INSERT INTO sale_limit_holds(task_id,limit_id) VALUES($1,$2)', [
          taskId,
          limit.id,
        ]);
        await tx.query('UPDATE sale_limits SET reserved_portions=reserved_portions+1 WHERE id=$1', [
          limit.id,
        ]);
      }
      for (const ingredient of p.recipe.ingredients) {
        await tx.query('INSERT INTO stock_holds(task_id,ingredient_id,quantity) VALUES($1,$2,$3)', [
          taskId,
          ingredient.ingredientId,
          ingredient.quantity,
        ]);
        await tx.query(
          "INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id) VALUES($1,$2,'hold',0,$3,$4,$5)",
          [randomUUID(), ingredient.ingredientId, ingredient.quantity, taskId, actor.id],
        );
      }
    }
  }
  for (const [ingredientId, required] of totals)
    await tx.query('UPDATE ingredients SET held=held+$1 WHERE id=$2', [required, ingredientId]);
  if (clearDraft)
    await tx.query(
      "UPDATE order_drafts SET lines='[]',version=version+1,updated_at=now() WHERE session_id=$1",
      [id],
    );
  await touchSession(tx, id);
  await audit(tx, actor, 'order.submitted', 'order_batch', batchId, { sessionId: id });
  await emit(tx, 'order.submitted', id, { batchId });

  return { batchId };
}
