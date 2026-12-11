import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema } from '../../shared/validation/common.js';
import { audit } from '../audit/audit.js';

export function recipeRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('inventory.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      recipes: await db.query(`SELECT rv.*,d.name AS dish_name,o.name AS option_name,
    COALESCE((SELECT jsonb_agg(jsonb_build_object('ingredientId',rl.ingredient_id,'name',i.name,'quantity',rl.quantity,'unit',i.unit)) FROM recipe_lines rl JOIN ingredients i ON i.id=rl.ingredient_id WHERE rl.recipe_id=rv.id),'[]') AS lines
    FROM recipe_versions rv LEFT JOIN dishes d ON d.id=rv.dish_id LEFT JOIN dish_options o ON o.id=rv.option_id ORDER BY rv.created_at DESC`),
    }),
  );
  r.post('/', requirePermission('menu.manage'), async (req, res) => {
    const i = z
      .object({
        dishId: idSchema.nullable(),
        optionId: idSchema.nullable(),
        instructions: z.string().max(5000),
        lines: z
          .array(z.object({ ingredientId: idSchema, quantity: z.number().positive().max(1e8) }))
          .min(1)
          .max(100),
      })
      .refine((v) => Boolean(v.dishId) !== Boolean(v.optionId), 'Chọn món hoặc tùy chọn.')
      .refine(
        (v) => new Set(v.lines.map((l) => l.ingredientId)).size === v.lines.length,
        'Nguyên liệu bị trùng.',
      )
      .parse(req.body);
    const id = randomUUID();
    await db.transaction(async (tx) => {
      // Lock the owner so two editors cannot publish active versions simultaneously.
      await tx.query(
        i.dishId
          ? 'SELECT id FROM dishes WHERE id=$1 FOR UPDATE'
          : 'SELECT id FROM dish_options WHERE id=$1 FOR UPDATE',
        [i.dishId ?? i.optionId],
      );
      const [v] = await tx.query(
        'SELECT COALESCE(max(version),0)+1 AS next FROM recipe_versions WHERE dish_id=$1 OR option_id=$2',
        [i.dishId, i.optionId],
      );
      await tx.query('UPDATE recipe_versions SET active=false WHERE dish_id=$1 OR option_id=$2', [
        i.dishId,
        i.optionId,
      ]);
      await tx.query(
        'INSERT INTO recipe_versions(id,dish_id,option_id,version,instructions,created_by) VALUES($1,$2,$3,$4,$5,$6)',
        [id, i.dishId, i.optionId, v?.next, i.instructions, req.user.id],
      );
      for (const l of i.lines)
        await tx.query(
          'INSERT INTO recipe_lines(recipe_id,ingredient_id,quantity) VALUES($1,$2,$3)',
          [id, l.ingredientId, l.quantity],
        );
      await audit(tx, req.user, 'recipe.published', 'recipe', id, {
        dishId: i.dishId,
        optionId: i.optionId,
      });
    });
    res.status(201).json({ id });
  });
  return r;
}
