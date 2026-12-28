import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema } from '../../shared/validation/common.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';

export function inventoryRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('inventory.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      ingredients: await db.query(
        'SELECT i.*,u.on_hand-u.held AS available FROM ingredients i JOIN usable_inventory u ON u.id=i.id ORDER BY i.name',
      ),
      movements: await db.query(
        'SELECT m.*,i.name,i.unit,u.display_name AS actor_name FROM stock_movements m JOIN ingredients i ON i.id=m.ingredient_id JOIN users u ON u.id=m.actor_id ORDER BY m.created_at DESC LIMIT 100',
      ),
    }),
  );
  r.post('/ingredients', requirePermission('menu.manage'), async (req, res) => {
    const i = z
      .object({
        code: z.string().min(2).max(30),
        name: z.string().min(2).max(100),
        unit: z.enum(['g', 'ml', 'cái', 'phần']),
        warningThreshold: z.number().min(0).max(1e9),
      })
      .parse(req.body);
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.query(
        'INSERT INTO ingredients(id,code,name,unit,warning_threshold) VALUES($1,$2,$3,$4,$5)',
        [id, i.code, i.name, i.unit, i.warningThreshold],
      );
      await audit(tx, req.user, 'ingredient.created', 'ingredient', id);
    });
    res.status(201).json({ id });
  });
  r.post('/movements', async (req, res) => {
    const i = z
      .object({
        ingredientId: idSchema,
        revision: z.number().int().optional(),
        kind: z.enum(['receipt', 'waste', 'stocktake']),
        quantity: z.number().min(0).max(1e9),
        reason: z.string().trim().min(3).max(500),
      })
      .parse(req.body);
    const result = await idempotent(
      db,
      req.user.id,
      'stock.movement',
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        const [old] = await tx.query('SELECT * FROM ingredients WHERE id=$1 FOR UPDATE', [
          i.ingredientId,
        ]);
        if (!old) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nguyên liệu.');
        if (i.kind === 'stocktake' && i.revision !== old.revision)
          throw new AppError(
            409,
            'VERSION_CONFLICT',
            'Tồn kho đã thay đổi. Chọn lại nguyên liệu để kiểm kê.',
          );
        const delta =
          i.kind === 'stocktake'
            ? i.quantity - Number(old.on_hand)
            : i.kind === 'receipt'
              ? i.quantity
              : -i.quantity;
        if (Number(old.on_hand) + delta < Number(old.held))
          throw new AppError(
            409,
            'STOCK_HELD',
            'Tồn mới nhỏ hơn lượng đã giữ. Hãy xử lý các đơn liên quan trước.',
          );
        await tx.query('UPDATE ingredients SET on_hand=on_hand+$1 WHERE id=$2', [
          delta,
          i.ingredientId,
        ]);
        const id = randomUUID();
        await tx.query(
          'INSERT INTO stock_movements(id,ingredient_id,kind,on_hand_delta,held_delta,source_id,actor_id,reason) VALUES($1,$2,$3,$4,0,$1::text,$5,$6)',
          [id, i.ingredientId, i.kind, delta, req.user.id, i.reason],
        );
        await audit(
          tx,
          req.user,
          'stock.changed',
          'ingredient',
          i.ingredientId,
          { delta },
          i.reason,
        );
        await emit(tx, 'inventory.changed', i.ingredientId, {});
        return { id };
      },
    );
    res.status(201).json(result);
  });
  return r;
}
