import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema } from '../../shared/validation/common.js';
import { tokenHash } from '../auth/password.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';

const stars = z.number().int().min(1).max(5);
const lineScore = z.object({
  lineId: idSchema,
  rating: stars,
  aspects: z
    .object({
      broth: stars.optional(),
      noodle: stars.optional(),
      topping: stars.optional(),
      portion: stars.optional(),
      value: stars.optional(),
      speed: stars.optional(),
    })
    .strict()
    .default({}),
  note: z.string().trim().max(500).default(''),
  photo: z
    .string()
    .max(64000)
    .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/)
    .optional(),
});
const served = `SELECT l.id AS "lineId",l.name_snapshot AS name FROM order_lines l
 JOIN order_batches b ON b.id=l.batch_id WHERE b.session_id=$1
 AND EXISTS(SELECT 1 FROM kitchen_tasks k WHERE k.line_id=l.id AND k.state='served') ORDER BY l.name_snapshot,l.id`;
export function publicReviewRoutes(db: Database) {
  const r = Router();
  r.get('/', async (_req, res) =>
    res.json({
      reviews: await db.query(
        "SELECT display_name,rating,body,reply,created_at FROM reviews WHERE status='published' ORDER BY created_at DESC LIMIT 50",
      ),
      distribution: await db.query(
        "SELECT rating,count(*)::int AS count FROM reviews WHERE status='published' GROUP BY rating ORDER BY rating",
      ),
    }),
  );
  r.post('/items', rateLimit({ windowMs: 60000, limit: 12 }), async (req, res) => {
    const { code } = z.object({ code: z.string().min(20).max(100) }).parse(req.body);
    const [invite] = await db.query(
      'SELECT session_id FROM review_invites WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now()',
      [tokenHash(code)],
    );
    if (!invite)
      throw new AppError(404, 'INVITE_INVALID', 'Mã không hợp lệ, đã dùng hoặc hết hạn.');
    res
      .set('Cache-Control', 'no-store')
      .json({ items: await db.query(served, [invite.session_id]) });
  });
  r.get('/dish/:dishId', async (req, res) => {
    const dish = idSchema.parse(req.params.dishId);
    const source = ` FROM dish_reviews d JOIN reviews r ON r.id=d.review_id JOIN order_lines l ON l.id=d.line_id WHERE r.status='published' AND l.dish_id=$1`;
    const [summary] = await db.query(
      'SELECT count(*)::int AS total,round(avg(d.rating),1)::float AS score' + source,
      [dish],
    );
    const entries = await db.query(
      'SELECT d.rating,d.note,d.aspects,d.photo,r.display_name' +
        source +
        ' ORDER BY r.created_at DESC LIMIT 5',
      [dish],
    );
    res.json({ ...summary, entries });
  });
  r.post('/', rateLimit({ windowMs: 60_000, limit: 10 }), async (req, res) => {
    const i = z
        .object({
          code: z.string().min(20).max(100),
          displayName: z.string().trim().min(2).max(100),
          rating: z.number().int().min(1).max(5),
          body: z.string().trim().min(5).max(2000),
          items: z
            .array(lineScore)
            .max(30)
            .refine((rows) => rows.filter((x) => x.photo).length <= 4, 'Tối đa bốn ảnh')
            .default([]),
        })
        .parse(req.body),
      id = randomUUID();
    await db.transaction(async (tx) => {
      const [invite] = await tx.query(
        'SELECT * FROM review_invites WHERE token_hash=$1 AND used_at IS NULL AND expires_at>now() FOR UPDATE',
        [tokenHash(i.code)],
      );
      if (!invite)
        throw new AppError(404, 'INVITE_INVALID', 'Mã đánh giá không hợp lệ hoặc đã dùng.');
      await tx.query(
        'INSERT INTO reviews(id,invite_id,display_name,rating,body) VALUES($1,$2,$3,$4,$5)',
        [id, invite.id, i.displayName, i.rating, i.body],
      );
      if (i.items.length) {
        const allowed = new Set(
          (await tx.query(served, [invite.session_id])).map((row) => row.lineId),
        );
        for (const item of i.items) {
          if (!allowed.delete(item.lineId))
            throw new AppError(
              422,
              'NOT_SERVED',
              'Chỉ đánh giá mỗi dòng đã phục vụ một lần trong đúng phiên ăn.',
            );
          await tx.query(
            'INSERT INTO dish_reviews(review_id,line_id,rating,aspects,note,photo) VALUES($1,$2,$3,$4,$5,$6)',
            [
              id,
              item.lineId,
              item.rating,
              JSON.stringify(item.aspects),
              item.note,
              item.photo ?? null,
            ],
          );
        }
      }
      await tx.query('UPDATE review_invites SET used_at=now() WHERE id=$1', [invite.id]);
    });
    res.status(201).json({ id, message: 'Cảm ơn bạn. Đánh giá đang chờ duyệt.' });
  });
  return r;
}
export function reviewRoutes(db: Database) {
  const r = Router();
  r.get('/recipes', requirePermission('kitchen.read'), async (_req, res) => {
    const rows =
      await db.query(`SELECT l.name_snapshot AS name,l.recipe_snapshot->'versionIds' AS versions,
 count(*)::int AS total, round(avg(d.rating),1) AS score,
 round(avg((d.aspects->>'broth')::int),1) AS broth,
 round(avg((d.aspects->>'noodle')::int),1) AS noodle,
 round(avg((d.aspects->>'topping')::int),1) AS topping,
 round(avg((d.aspects->>'portion')::int),1) AS portion,
 round(avg((d.aspects->>'value')::int),1) AS value,
 round(avg((d.aspects->>'speed')::int),1) AS speed,
 max(r.created_at) AS recent
 FROM dish_reviews d JOIN order_lines l ON d.line_id=l.id JOIN reviews r ON d.review_id=r.id
 WHERE r.status='published' GROUP BY l.dish_id,l.name_snapshot,l.recipe_snapshot->'versionIds' ORDER BY recent DESC LIMIT 100`);
    res.json({ rows });
  });
  r.use(requirePermission('content.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      reviews: await db.query(
        `SELECT r.*,(SELECT json_agg(json_build_object('name',l.name_snapshot,'rating',d.rating,'note',d.note,'photo',d.photo,'aspects',d.aspects)) FROM dish_reviews d JOIN order_lines l ON l.id=d.line_id WHERE d.review_id=r.id) AS items FROM reviews r ORDER BY r.created_at DESC LIMIT 200`,
      ),
    }),
  );
  r.patch('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          status: z.enum(['published', 'hidden']),
          reply: z.string().max(2000),
          reason: z.string().min(3).max(500),
        })
        .parse(req.body);
    await db.transaction(async (tx) => {
      await tx.query(
        'UPDATE reviews SET status=$1,reply=$2,moderation_reason=$3,moderated_by=$4 WHERE id=$5',
        [i.status, i.reply, i.reason, req.user.id, id],
      );
      await audit(tx, req.user, 'review.moderated', 'review', id, { status: i.status }, i.reason);
    });
    res.json({ id });
  });
  return r;
}
