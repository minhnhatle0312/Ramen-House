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
  r.post('/', rateLimit({ windowMs: 60_000, limit: 10 }), async (req, res) => {
    const i = z
        .object({
          code: z.string().min(20).max(100),
          displayName: z.string().trim().min(2).max(100),
          rating: z.number().int().min(1).max(5),
          body: z.string().trim().min(5).max(2000),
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
      await tx.query('UPDATE review_invites SET used_at=now() WHERE id=$1', [invite.id]);
    });
    res.status(201).json({ id, message: 'Cảm ơn bạn. Đánh giá đang chờ duyệt.' });
  });
  return r;
}
export function reviewRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('content.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      reviews: await db.query('SELECT * FROM reviews ORDER BY created_at DESC LIMIT 200'),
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
