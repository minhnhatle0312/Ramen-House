import { walkInMinutes } from '@nhatlee/contracts';
import { nextBookingJoin } from '../tables-and-devices/availability.js';
import { Router } from 'express';
import { quoteRamen } from '../menu/ramen.js';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { diningThemes, menuHighlights, ramenRecipe, type MenuEvent } from '@nhatlee/contracts';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { safeUrl, moneySchema, idSchema, businessDate } from '../../shared/validation/common.js';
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
    socialUrl: safeUrl.optional(),
    careersUrl: safeUrl.optional(),
    policyUrl: safeUrl.optional(),
    chefIntro: z.string().max(500).optional(),
    seasonalMenu: z.string().max(500).optional(),
    omakasePrice: moneySchema,
    omakaseDuration: z.number().int().min(30).max(240),
    isDemo: z.boolean(),
    menuEvents: z
      .array(
        z
          .object({
            dishId: idSchema,
            kind: z.enum(menuHighlights),
            start: z.iso.date(),
            end: z.iso.date(),
            note: z.string().trim().max(180),
          })
          .strict(),
      )
      .max(100)
      .superRefine((events, ctx) => {
        events.forEach((event, index) => {
          if (event.start > event.end || (event.kind === 'daily' && event.start !== event.end))
            ctx.addIssue({
              code: 'custom',
              message: 'Kiểm tra lại ngày giới thiệu món ở dòng ' + (index + 1),
            });
          if (
            events
              .slice(0, index)
              .some(
                (other) =>
                  other.dishId === event.dishId &&
                  other.kind === event.kind &&
                  other.start <= event.end &&
                  event.start <= other.end,
              )
          )
            ctx.addIssue({
              code: 'custom',
              message: 'Lịch giới thiệu món bị trùng ở dòng ' + (index + 1),
            });
        });
      })
      .optional(),
    appearance: z
      .object({
        theme: z.enum(diningThemes),
        events: z
          .array(
            z
              .object({
                theme: z.enum(diningThemes),
                start: z.iso.date(),
                end: z.iso.date(),
              })
              .strict(),
          )
          .max(24),
      })
      .strict()
      .superRefine(({ events }, ctx) => {
        const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
        sorted.forEach((event, index) => {
          if (event.start > event.end)
            ctx.addIssue({ code: 'custom', message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi.' });
          const previous = sorted[index - 1];
          if (previous && previous.end >= event.start)
            ctx.addIssue({ code: 'custom', message: 'Các lịch giao diện không được trùng ngày.' });
        });
      })
      .optional(),
  })
  .strict();
export function publicContentRoutes(db: Database) {
  const r = Router();
  r.post('/ramen/quote', rateLimit({ windowMs: 60_000, limit: 60 }), async (req, res) => {
    const input = ramenRecipe.parse(req.body);
    res.json(await db.transaction((tx) => quoteRamen(tx, input)));
  });
  // Only aggregate public availability. A free table is not a reservation guarantee.
  r.get('/live', async (_req, res) => {
    const areas = await db.query(`
      WITH seats AS (
        SELECT t.area_id,t.capacity,t.status='empty' AND
          (booking.start_at IS NULL OR booking.start_at >= now()+interval '${walkInMinutes} minutes') AS free
        FROM dining_tables t ${nextBookingJoin} WHERE t.bookable AND t.status <> 'inactive'
      )
      SELECT a.id,a.name,count(*)::int AS total,
        (count(*) FILTER (WHERE s.free))::int AS free,
        coalesce(sum(s.capacity) FILTER (WHERE s.free),0)::int AS seats
      FROM seats s JOIN areas a ON a.id=s.area_id
      GROUP BY a.id,a.name,a.sort_order ORDER BY a.sort_order,a.name`);
    const popular = await db.query(`
      SELECT d.slug,d.name FROM kitchen_tasks k
      JOIN order_lines l ON l.id=k.line_id JOIN dishes d ON d.id=l.dish_id
      WHERE d.visible AND k.state='served'
        AND k.served_at >= (date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
      GROUP BY d.id,d.slug,d.name ORDER BY count(*) DESC,d.name LIMIT 3`);
    const [timing] = await db.query(`
      SELECT round(avg(extract(epoch FROM (k.ready_at-b.submitted_at)))/60)::int AS minutes
      FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id
      JOIN order_batches b ON b.id=l.batch_id
      WHERE k.state IN ('ready','served') AND k.ready_at >= now()-interval '2 hours'`);
    res.json({ areas, popular, minutes: timing?.minutes ?? null, asOf: new Date().toISOString() });
  });
  r.get('/content', async (_req, res) =>
    res.json({
      content: (
        await db.query(
          "SELECT published - 'menuEvents' AS published FROM restaurant_content WHERE id=1",
        )
      )[0]?.published,
      areas: await db.query('SELECT id,name FROM areas ORDER BY sort_order'),
    }),
  );
  r.get('/menu', async (_req, res) => {
    const [row] = await db.query<{ events: MenuEvent[] | null }>(
      "SELECT published->'menuEvents' AS events FROM restaurant_content WHERE id=1",
    );
    const today = businessDate();
    const active = (row?.events ?? []).filter((e) => e.start <= today && today <= e.end);
    const dishes = await catalog(db);
    res.json({
      dishes: dishes.map((dish) => ({
        ...dish,
        highlights: active
          .filter((e) => e.dishId === dish.id)
          .map(({ kind, end, note }) => ({ kind, end, note })),
      })),
      categories: await db.query('SELECT * FROM categories ORDER BY sort_order'),
    });
  });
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
