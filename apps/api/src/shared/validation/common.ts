import { z } from 'zod';
import type { Sql } from '../transactions/database.js';
import { AppError } from '../errors/app-error.js';

export const idSchema = z.uuid();
export const moneySchema = z.number().int().min(0).max(1_000_000_000);
export const safeUrl = z.union([
  z.literal(''),
  z.url().refine((value) => value.startsWith('https://'), 'Chỉ chấp nhận liên kết HTTPS.'),
]);
export function businessDate(date = new Date()) {
  // The initial business-day cutoff is 00:00 in Vietnam. Documents keep this date permanently.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}
export async function openShift(tx: Sql, userId: string) {
  const [shift] = await tx.query(
    "SELECT * FROM shifts WHERE user_id=$1 AND status='open' FOR UPDATE",
    [userId],
  );
  if (!shift) throw new AppError(409, 'SHIFT_REQUIRED', 'Hãy mở ca trước khi thực hiện thao tác.');
  return shift;
}
export async function openSession(tx: Sql, id: string) {
  const [session] = await tx.query('SELECT * FROM dining_sessions WHERE id=$1 FOR UPDATE', [id]);
  if (!session) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên bàn.');
  if (session.status !== 'open')
    throw new AppError(409, 'SESSION_CLOSED', 'Phiên bàn đã kết thúc.');
  return session;
}
export async function touchSession(tx: Sql, id: string) {
  await tx.query('UPDATE dining_sessions SET version=version+1 WHERE id=$1', [id]);
  await tx.query(
    "UPDATE payment_requests SET status='invalidated' WHERE session_id=$1 AND status='pending'",
    [id],
  );
}
