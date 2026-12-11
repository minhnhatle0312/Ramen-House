import { tokenHash } from '../../modules/auth/password.js';
import { AppError } from '../errors/app-error.js';
import type { Database, Sql } from './database.js';

export async function idempotent<T>(
  db: Database,
  actorId: string,
  operation: string,
  key: string | undefined,
  body: object,
  work: (tx: Sql) => Promise<T>,
  additionalActorIds: string[] = [],
): Promise<T> {
  if (!key || !/^[a-zA-Z0-9_-]{16,128}$/.test(key))
    throw new AppError(
      422,
      'INVALID_IDEMPOTENCY_KEY',
      'Thiếu mã yêu cầu hợp lệ. Hãy tải lại màn hình.',
    );
  const hash = tokenHash(JSON.stringify(body));
  return db.transaction(async (tx) => {
    // Serialize commands for this actor, including retries before their first commit.
    const actors = await tx.query(
      'SELECT id,status FROM users WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
      [[...new Set([actorId, ...additionalActorIds])]],
    );
    const actor = actors.find((row) => row.id === actorId);
    if (actor?.status !== 'active')
      throw new AppError(401, 'UNAUTHENTICATED', 'Tài khoản không còn hoạt động.');
    const [existing] = await tx.query(
      'SELECT request_hash,response FROM idempotency_records WHERE actor_id=$1 AND operation=$2 AND key=$3',
      [actorId, operation, key],
    );
    if (existing) {
      if (existing.request_hash !== hash)
        throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'Mã yêu cầu đã dùng với nội dung khác.');
      return existing.response as T;
    }
    const result = await work(tx);
    await tx.query(
      'INSERT INTO idempotency_records(actor_id,operation,key,request_hash,response) VALUES($1,$2,$3,$4,$5)',
      [actorId, operation, key, hash, JSON.stringify(result)],
    );
    return result;
  });
}
