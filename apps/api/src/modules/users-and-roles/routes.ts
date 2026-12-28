import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { roles } from '@nhatlee/contracts';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { hashPassword } from '../auth/password.js';
import { passwordSchema } from '../auth/routes.js';
import { audit } from '../audit/audit.js';
import { AppError } from '../../shared/errors/app-error.js';

const columns = `id,employee_code AS "employeeCode",login_name AS "loginName",display_name AS "displayName",role_code AS role,status,must_change_password AS "mustChangePassword"`;
export function userRoutes(db: Database) {
  const router = Router();
  router.use(requirePermission('users.manage'));
  router.get('/', async (_req, res) =>
    res.json({ users: await db.query(`SELECT ${columns} FROM users ORDER BY employee_code`) }),
  );
  router.post('/', async (req, res) => {
    const input = z
      .object({
        employeeCode: z
          .string()
          .trim()
          .regex(/^[A-Z0-9_-]{2,30}$/),
        loginName: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9_.-]{3,80}$/),
        displayName: z.string().trim().min(2).max(100),
        role: z.enum(roles),
        password: passwordSchema,
      })
      .strict()
      .parse(req.body);
    const hash = await hashPassword(input.password);
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.query(
        'INSERT INTO users(id,employee_code,login_name,display_name,role_code,password_hash) VALUES($1,$2,$3,$4,$5,$6)',
        [id, input.employeeCode, input.loginName, input.displayName, input.role, hash],
      );
      await tx.query('INSERT INTO user_preferences(user_id) VALUES($1)', [id]);
      await audit(tx, req.user, 'user.created', 'user', id, {
        employeeCode: input.employeeCode,
        role: input.role,
      });
    });
    res
      .status(201)
      .json({ user: (await db.query(`SELECT ${columns} FROM users WHERE id=$1`, [id]))[0] });
  });
  router.patch('/:id', async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const input = z
      .object({
        status: z.enum(['active', 'locked']),
        role: z.enum(roles),
        reason: z.string().trim().min(3).max(500),
      })
      .strict()
      .parse(req.body);
    if (id === req.user.id)
      throw new AppError(
        409,
        'SELF_CHANGE_FORBIDDEN',
        'Không thể tự đổi quyền hoặc khóa tài khoản của mình.',
      );
    await db.transaction(async (tx) => {
      // A consistent global lock order protects the last active administrator.
      const users = await tx.query('SELECT id,role_code,status FROM users ORDER BY id FOR UPDATE');
      const target = users.find((user) => user.id === id);
      if (!target) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nhân viên.');
      const actor = users.find((user) => user.id === req.user.id);
      if (actor?.status !== 'active' || actor.role_code !== 'admin')
        throw new AppError(403, 'FORBIDDEN', 'Quyền quản trị đã thay đổi.');
      if (
        target.role_code === 'admin' &&
        target.status === 'active' &&
        (input.role !== 'admin' || input.status !== 'active') &&
        users.filter((user) => user.role_code === 'admin' && user.status === 'active').length <= 1
      )
        throw new AppError(409, 'LAST_ADMIN', 'Phải giữ ít nhất một quản trị viên hoạt động.');
      if (target.role_code !== input.role) {
        await tx.query(
          'INSERT INTO staff_profiles(user_id) VALUES($1) ON CONFLICT(user_id) DO UPDATE SET version=staff_profiles.version+1',
          [id],
        );
        await tx.query('DELETE FROM additional_roles WHERE user_id=$1', [id]);
        await tx.query('DELETE FROM staff_access WHERE user_id=$1', [id]);
        await tx.query('UPDATE staff_profiles SET version=version+1 WHERE user_id=$1', [id]);
      }
      await tx.query('UPDATE users SET status=$1,role_code=$2,updated_at=now() WHERE id=$3', [
        input.status,
        input.role,
        id,
      ]);
      await tx.query('DELETE FROM auth_sessions WHERE user_id=$1', [id]);
      await audit(
        tx,
        req.user,
        'user.access_changed',
        'user',
        id,
        {
          before: { role: target.role_code, status: target.status },
          after: { role: input.role, status: input.status },
        },
        input.reason,
      );
    });
    res.json({ user: (await db.query(`SELECT ${columns} FROM users WHERE id=$1`, [id]))[0] });
  });
  router.post('/:id/reset-password', async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const input = z
      .object({ password: passwordSchema, reason: z.string().trim().min(3).max(500) })
      .strict()
      .parse(req.body);
    if (id === req.user.id)
      throw new AppError(
        409,
        'SELF_RESET_FORBIDDEN',
        'Hãy dùng chức năng đổi mật khẩu trong hồ sơ của bạn.',
      );
    const hash = await hashPassword(input.password);
    await db.transaction(async (tx) => {
      const users = await tx.query(
        'SELECT id,status,role_code FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
        [[id, req.user.id]],
      );
      const actor = users.find((user) => user.id === req.user.id);
      if (actor?.status !== 'active' || actor.role_code !== 'admin')
        throw new AppError(403, 'FORBIDDEN', 'Quyền quản trị đã thay đổi.');
      if (!users.some((user) => user.id === id))
        throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy nhân viên.');
      await tx.query(
        'UPDATE users SET password_hash=$1,must_change_password=true,updated_at=now() WHERE id=$2',
        [hash, id],
      );
      await tx.query('DELETE FROM auth_sessions WHERE user_id=$1', [id]);
      // Never record the temporary password or its hash in the audit log.
      await audit(
        tx,
        req.user,
        'user.password_reset',
        'user',
        id,
        { sessionsRevoked: true },
        input.reason,
      );
    });
    res.json({
      message:
        'Đã đặt lại mật khẩu và thu hồi các phiên đăng nhập. Nhân viên phải đổi mật khẩu khi đăng nhập lại.',
    });
  });
  return router;
}
