import type { Request } from 'express';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import type { Permission } from '@nhatlee/contracts';
import { AppError } from '../../shared/errors/app-error.js';
import { tokenHash, verifyPassword } from '../auth/password.js';
import { audit } from '../audit/audit.js';
export const label = z.string().trim().min(1).max(120),
  note = z.string().trim().max(500).default(''),
  amount = z.number().int().min(0).max(1000000000),
  qty = z
    .number()
    .positive()
    .max(1e9)
    .refine((n) => Math.abs(n * 1e6 - Math.round(n * 1e6)) < 0.00001);
export function fail(message: string, status = 409): never {
  throw new AppError(status, 'OPERATION_REJECTED', message);
}
export function changed(row: unknown) {
  if (!row) fail('Dữ liệu đã thay đổi. Tải lại trước khi thực hiện.');
}

export async function command(
  db: Database,
  req: Request,
  permission: Permission,
  action: string,
  input: object,
  work: (tx: Sql) => Promise<object | void>,
  sensitive = false,
) {
  const key = z.uuid().parse(req.get('Idempotency-Key'));
  const digest = tokenHash(JSON.stringify([action, input])),
    uid = req.user.id;
  return db.transaction(async (tx) => {
    const [actor] = await tx.query(
      `SELECT u.password_hash FROM users u JOIN auth_sessions a ON u.id=a.user_id WHERE u.id=$1 AND a.token_hash=$2 AND a.expires_at>now() AND u.status='active' AND NOT u.must_change_password FOR UPDATE OF u,a`,
      [uid, tokenHash(req.sessionToken)],
    );
    if (
      !actor ||
      !(
        await tx.query(
          'SELECT 1 FROM effective_permissions WHERE user_id=$1 AND permission_code=$2',
          [uid, permission],
        )
      ).length
    )
      fail('Không có quyền thực hiện.', 403);
    if (
      sensitive &&
      !(await verifyPassword(
        z.string().min(1).max(128).parse(req.body.password),
        String(actor.password_hash),
      ))
    )
      fail('Cần xác nhận lại mật khẩu.', 403);
    const [old] = await tx.query('SELECT * FROM command_keys WHERE actor_id=$1 AND key=$2', [
      uid,
      key,
    ]);
    if (old) {
      if (old.digest !== digest) fail('Mã thao tác đã dùng với nội dung khác.');
      return old.result;
    }
    const result = (await work(tx)) ?? { ok: true };
    await tx.query('INSERT INTO command_keys(actor_id,key,digest,result) VALUES($1,$2,$3,$4)', [
      uid,
      key,
      digest,
      JSON.stringify(result),
    ]);
    await audit(tx, req.user, action, 'command', key, {
      target: 'id' in input ? input.id : undefined,
      ...(action === 'people.access' ? { changes: input } : {}),
    });
    return result;
  });
}
