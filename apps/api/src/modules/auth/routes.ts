import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { authenticate, getUser, passwordChanged } from '../../shared/authorization/auth.js';
import { hashPassword, verifyPassword, tokenHash, csrfFor } from './password.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { env } from '../../config/env.js';
import { factor, device } from '../security/routes.js';

export const passwordSchema = z.string().min(12, 'Mật khẩu cần ít nhất 12 ký tự.').max(128);
export function authRoutes(db: Database) {
  const router = Router();
  const cookieOptions = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax' as const,
    path: '/api',
  };
  const loginSchema = z
    .object({
      loginName: z.string().trim().toLowerCase().min(1).max(80),
      otp: z.string().trim().max(100).default(''),
      password: z.string().min(1).max(128),
    })
    .strict();
  // Unknown accounts still perform scrypt to avoid a fast account-existence oracle.
  const dummyHash = hashPassword(randomBytes(24).toString('hex'));
  router.post(
    '/login',
    rateLimit({
      windowMs: 15 * 60_000,
      limit: 30,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (req, res) =>
        res.status(429).json({
          error: {
            code: 'TOO_MANY_ATTEMPTS',
            message: 'Đăng nhập quá nhiều lần. Vui lòng thử lại sau 15 phút.',
            requestId: req.requestId,
          },
        }),
    }),
    async (req, res) => {
      const input = loginSchema.parse(req.body);
      const [row] = await db.query(
        'SELECT id,password_hash,status FROM users WHERE login_name=$1',
        [input.loginName],
      );
      const valid = await verifyPassword(
        input.password,
        row ? String(row.password_hash) : await dummyHash,
      );
      const agent = device(req.get('user-agent')),
        tag = tokenHash(req.ip ?? '');
      if (row && !valid)
        await db.query(
          'INSERT INTO login_history(user_id,device,remote_tag,success) VALUES($1,$2,$3,false)',
          [row.id, agent, tag],
        );
      if (!row || !valid || row.status !== 'active')
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng.');
      const token = randomBytes(32).toString('base64url');
      const user = await db.transaction(async (tx) => {
        const [current] = await tx.query(
          'SELECT status,password_hash FROM users WHERE id=$1 FOR UPDATE',
          [row.id],
        );
        if (current?.status !== 'active' || current.password_hash !== row.password_hash)
          throw new AppError(
            401,
            'INVALID_CREDENTIALS',
            'Tài khoản đã thay đổi. Vui lòng đăng nhập lại.',
          );
        const passed = await factor(tx, String(row.id), input.otp);
        await tx.query(
          "INSERT INTO login_history(user_id,device,remote_tag,success,unfamiliar) SELECT $1::uuid,$2::text,$3::text,$4::boolean,$4::boolean AND EXISTS(SELECT 1 FROM login_history WHERE user_id=$1 AND success) AND NOT EXISTS(SELECT 1 FROM login_history WHERE user_id=$1 AND device=$2 AND remote_tag=$3 AND success AND created_at>now()-interval '30 days')",
          [row.id, agent, tag, passed],
        );
        if (!passed) return null;
        await tx.query('DELETE FROM auth_sessions WHERE expires_at<=now()');
        await tx.query(
          'INSERT INTO auth_sessions(id,user_id,token_hash,expires_at,device,remote_tag) VALUES($1,$2,$3,$4,$5,$6)',
          [
            randomUUID(),
            row.id,
            tokenHash(token),
            new Date(Date.now() + env.SESSION_HOURS * 3600_000),
            agent,
            tag,
          ],
        );
        const user = (await getUser(tx, String(row.id)))!;
        await audit(tx, user, 'auth.login', 'user', user.id);
        return user;
      });
      if (!user)
        throw new AppError(401, 'MFA_REQUIRED', 'Nhập mã ứng dụng xác thực mới hoặc mã khôi phục.');
      res.cookie('nhatlee_session', token, {
        ...cookieOptions,
        maxAge: env.SESSION_HOURS * 3600_000,
      });
      res.json({ user, csrfToken: csrfFor(token) });
    },
  );
  router.use(authenticate(db));
  router.get('/me', (req, res) =>
    res.json({ user: req.user, csrfToken: csrfFor(req.sessionToken) }),
  );
  router.post('/logout', async (req, res) => {
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM auth_sessions WHERE token_hash=$1', [
        tokenHash(req.sessionToken),
      ]);
      await audit(tx, req.user, 'auth.logout', 'user', req.user.id);
    });
    res.clearCookie('nhatlee_session', cookieOptions).status(204).end();
  });
  router.post('/change-password', async (req, res) => {
    const input = z
      .object({ currentPassword: z.string().min(1).max(128), newPassword: passwordSchema })
      .strict()
      .parse(req.body);
    if (input.newPassword === input.currentPassword)
      throw new AppError(422, 'SAME_PASSWORD', 'Mật khẩu mới phải khác mật khẩu hiện tại.');
    const newHash = await hashPassword(input.newPassword);
    await db.transaction(async (tx) => {
      const [row] = await tx.query(
        'SELECT password_hash,status FROM users WHERE id=$1 FOR UPDATE',
        [req.user.id],
      );
      if (
        row?.status !== 'active' ||
        !(await verifyPassword(input.currentPassword, String(row.password_hash)))
      )
        throw new AppError(422, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không đúng.');
      await tx.query(
        'UPDATE users SET password_hash=$1,must_change_password=false,updated_at=now() WHERE id=$2',
        [newHash, req.user.id],
      );
      await tx.query('DELETE FROM auth_sessions WHERE user_id=$1', [req.user.id]);
      await audit(tx, req.user, 'auth.password_changed', 'user', req.user.id);
    });
    res
      .clearCookie('nhatlee_session', cookieOptions)
      .json({ message: 'Đã đổi mật khẩu. Vui lòng đăng nhập lại.' });
  });
  router.patch('/me', passwordChanged, async (req, res) => {
    const input = z
      .object({ displayName: z.string().trim().min(2).max(100) })
      .strict()
      .parse(req.body);
    await db.transaction(async (tx) => {
      await tx.query('UPDATE users SET display_name=$1,updated_at=now() WHERE id=$2', [
        input.displayName,
        req.user.id,
      ]);
      await audit(tx, req.user, 'user.profile_updated', 'user', req.user.id, input);
    });
    res.json({ user: await getUser(db, req.user.id), csrfToken: csrfFor(req.sessionToken) });
  });
  router.patch('/preferences', passwordChanged, async (req, res) => {
    const input = z
      .object({ theme: z.enum(['light', 'dark', 'system']), reducedMotion: z.boolean() })
      .strict()
      .parse(req.body);
    await db.query('UPDATE user_preferences SET theme=$1,reduced_motion=$2 WHERE user_id=$3', [
      input.theme,
      input.reducedMotion,
      req.user.id,
    ]);
    res.json({ user: await getUser(db, req.user.id), csrfToken: csrfFor(req.sessionToken) });
  });
  return router;
}
