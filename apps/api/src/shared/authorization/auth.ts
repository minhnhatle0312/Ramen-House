import type { RequestHandler } from 'express';
import type { CurrentUser, Permission } from '@nhatlee/contracts';
import type { Database, Sql } from '../transactions/database.js';
import { AppError } from '../errors/app-error.js';
import { csrfFor, tokenHash } from '../../modules/auth/password.js';

declare global {
  namespace Express {
    interface Request {
      user: CurrentUser;
      sessionToken: string;
      requestId: string;
    }
  }
}
export async function getUser(db: Sql, id: string): Promise<CurrentUser | undefined> {
  const [row] = await db.query(
    `SELECT u.*,p.theme,p.reduced_motion FROM users u JOIN user_preferences p ON p.user_id=u.id WHERE u.id=$1 AND u.status='active'`,
    [id],
  );
  if (!row) return;
  const permissions = await db.query(
    'SELECT permission_code FROM role_permissions WHERE role_code=$1 ORDER BY permission_code',
    [row.role_code],
  );
  return {
    id: String(row.id),
    employeeCode: String(row.employee_code),
    loginName: String(row.login_name),
    displayName: String(row.display_name),
    role: row.role_code as CurrentUser['role'],
    permissions: permissions.map((p) => p.permission_code as Permission),
    mustChangePassword: Boolean(row.must_change_password),
    theme: row.theme as CurrentUser['theme'],
    reducedMotion: Boolean(row.reduced_motion),
  };
}
export function authenticate(db: Database): RequestHandler {
  return async (req, _res, next) => {
    const token: unknown = req.cookies.nhatlee_session;
    if (typeof token !== 'string' || token.length > 128)
      throw new AppError(401, 'UNAUTHENTICATED', 'Vui lòng đăng nhập.');
    const [session] = await db.query(
      'SELECT user_id FROM auth_sessions WHERE token_hash=$1 AND expires_at>now()',
      [tokenHash(token)],
    );
    const user = session && (await getUser(db, String(session.user_id)));
    if (!user)
      throw new AppError(401, 'UNAUTHENTICATED', 'Phiên đã hết hạn hoặc tài khoản đã bị khóa.');
    req.user = user;
    req.sessionToken = token;
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.get('X-CSRF-Token') !== csrfFor(token)
    )
      throw new AppError(403, 'CSRF_REJECTED', 'Phiên bảo vệ không hợp lệ. Hãy tải lại trang.');
    next();
  };
}
export const passwordChanged: RequestHandler = (req, _res, next) => {
  if (req.user.mustChangePassword)
    throw new AppError(403, 'PASSWORD_CHANGE_REQUIRED', 'Bạn cần đổi mật khẩu trước khi làm việc.');
  next();
};
export const requirePermission =
  (permission: Permission): RequestHandler =>
  (req, _res, next) => {
    if (!req.user.permissions.includes(permission))
      throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.');
    next();
  };
