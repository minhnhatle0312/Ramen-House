import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, moneySchema, safeUrl } from '../../shared/validation/common.js';
import { catalog } from './service.js';
import { audit } from '../audit/audit.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emit } from '../../shared/events/outbox.js';
import { saleLimitRoutes } from './sale-limits.js';

const dishInput = z
  .object({
    categoryId: idSchema,
    code: z.string().min(2).max(30),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(100),
    name: z.string().min(2).max(120),
    nameJa: z.string().max(120).default(''),
    description: z.string().max(2000).default(''),
    story: z.string().max(4000).default(''),
    price: moneySchema,
    preparationMinutes: z.number().int().positive().max(1440).optional(),
    broth: z.string().max(100).default(''),
    spicy: z.number().int().min(0).max(3).default(0),
    richness: z.number().int().min(0).max(3).default(1),
    allergens: z.string().max(500).default(''),
    publicRecipe: z.string().max(2000).default(''),
    featured: z.boolean().default(false),
    visible: z.boolean().default(true),
    media: z
      .array(z.object({ url: safeUrl, alt: z.string().max(200) }))
      .max(10)
      .default([]),
  })
  .strict();
export function menuRoutes(db: Database) {
  const router = Router();
  // Nested permission middleware applies only to the sale-limit routes, not the service catalog.
  router.use('/availability', saleLimitRoutes(db));
  router.get('/', async (_req, res) =>
    res.json({
      dishes: await catalog(db, true),
      categories: await db.query('SELECT * FROM categories ORDER BY sort_order'),
    }),
  );
  router.post('/categories', requirePermission('menu.manage'), async (req, res) => {
    const input = z.object({ name: z.string().trim().min(2).max(100) }).parse(req.body);
    res
      .status(201)
      .json({
        category: (
          await db.query('INSERT INTO categories(id,name) VALUES($1,$2) RETURNING *', [
            randomUUID(),
            input.name,
          ])
        )[0],
      });
  });
  router.post('/dishes', requirePermission('menu.manage'), async (req, res) => {
    const i = dishInput.parse(req.body);
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO dishes(id,category_id,code,slug,name,name_ja,description,story,price,broth,spicy,richness,allergens,public_recipe,featured,visible,media,preparation_minutes)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
        [
          id,
          i.categoryId,
          i.code,
          i.slug,
          i.name,
          i.nameJa,
          i.description,
          i.story,
          i.price,
          i.broth,
          i.spicy,
          i.richness,
          i.allergens,
          i.publicRecipe,
          i.featured,
          i.visible,
          JSON.stringify(i.media),
          i.preparationMinutes ?? 10,
        ],
      );
      await tx.query('INSERT INTO price_history(id,dish_id,amount,actor_id) VALUES($1,$2,$3,$4)', [
        randomUUID(),
        id,
        i.price,
        req.user.id,
      ]);
      await audit(tx, req.user, 'dish.created', 'dish', id);
    });
    res.status(201).json({ id });
  });
  router.put('/dishes/:id', requirePermission('menu.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = dishInput.parse(req.body);
    await db.transaction(async (tx) => {
      const [old] = await tx.query('SELECT * FROM dishes WHERE id=$1 FOR UPDATE', [id]);
      if (!old) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy món.');
      await tx.query(
        `UPDATE dishes SET category_id=$1,code=$2,slug=$3,name=$4,name_ja=$5,description=$6,story=$7,price=$8,broth=$9,spicy=$10,richness=$11,allergens=$12,public_recipe=$13,featured=$14,visible=$15,media=$16,price_version=price_version+1,preparation_minutes=$18 WHERE id=$17`,
        [
          i.categoryId,
          i.code,
          i.slug,
          i.name,
          i.nameJa,
          i.description,
          i.story,
          i.price,
          i.broth,
          i.spicy,
          i.richness,
          i.allergens,
          i.publicRecipe,
          i.featured,
          i.visible,
          JSON.stringify(i.media),
          id,
          i.preparationMinutes ?? old.preparation_minutes,
        ],
      );
      if (Number(old.price) !== i.price)
        await tx.query(
          'INSERT INTO price_history(id,dish_id,amount,actor_id) VALUES($1,$2,$3,$4)',
          [randomUUID(), id, i.price, req.user.id],
        );
      await audit(tx, req.user, 'dish.updated', 'dish', id, {
        oldPrice: old.price,
        newPrice: i.price,
      });
      await emit(tx, 'menu.changed', id, {});
    });
    res.json({ id });
  });
  router.post('/dishes/:id/options', requirePermission('menu.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ name: z.string().min(2).max(100), price: moneySchema }).parse(req.body);
    const [option] = await db.query(
      'INSERT INTO dish_options(id,dish_id,name,price) VALUES($1,$2,$3,$4) RETURNING *',
      [randomUUID(), id, i.name, i.price],
    );
    res.status(201).json({ option });
  });
  router.post('/dishes/:id/sale-status', requirePermission('kitchen.write'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ locked: z.boolean(), reason: z.string().min(3).max(500) }).parse(req.body);
    await db.transaction(async (tx) => {
      const rows = await tx.query(
        'UPDATE dishes SET manual_lock=$1,lock_reason=$2 WHERE id=$3 RETURNING id',
        [i.locked, i.reason, id],
      );
      if (!rows.length) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy món.');
      await audit(tx, req.user, 'dish.sale_status', 'dish', id, { locked: i.locked }, i.reason);
      await emit(tx, 'sale-status.changed', id, {});
    });
    res.json({ id });
  });
  return router;
}
