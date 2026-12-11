import { Router } from 'express';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { safeUrl, moneySchema } from '../../shared/validation/common.js';
import { audit } from '../audit/audit.js';
import { catalog } from '../menu/service.js';

const contentSchema = z
  .object({
    name: z.string().min(2).max(100),
    tagline: z.string().max(200),
    address: z.string().max(500),
    phone: z.string().max(50),
    hours: z.string().max(100),
    story: z.string().max(10000),
    videoUrl: safeUrl,
    posterUrl: safeUrl,
    mapUrl: safeUrl,
    omakasePrice: moneySchema,
    omakaseDuration: z.number().int().min(30).max(240),
    isDemo: z.boolean(),
  })
  .strict();
export function publicContentRoutes(db: Database) {
  const r = Router();
  r.get('/content', async (_req, res) =>
    res.json({
      content: (await db.query('SELECT published FROM restaurant_content WHERE id=1'))[0]
        ?.published,
      areas: await db.query('SELECT id,name FROM areas ORDER BY sort_order'),
    }),
  );
  r.get('/menu', async (_req, res) =>
    res.json({
      dishes: await catalog(db),
      categories: await db.query('SELECT * FROM categories ORDER BY sort_order'),
    }),
  );
  return r;
}
export function contentRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('content.manage'));
  r.get('/', async (_req, res) =>
    res.json((await db.query('SELECT * FROM restaurant_content WHERE id=1'))[0]),
  );
  r.put('/', async (req, res) => {
    const i = contentSchema.parse(req.body);
    await db.query('UPDATE restaurant_content SET draft=$1,updated_at=now() WHERE id=1', [
      JSON.stringify(i),
    ]);
    res.json({ saved: true });
  });
  r.post('/publish', async (req, res) => {
    await db.transaction(async (tx) => {
      const [row] = await tx.query('SELECT draft FROM restaurant_content WHERE id=1 FOR UPDATE');
      contentSchema.parse(row?.draft);
      await tx.query('UPDATE restaurant_content SET published=draft,updated_at=now() WHERE id=1');
      await audit(tx, req.user, 'content.published', 'content', '1');
    });
    res.json({ published: true });
  });
  return r;
}
