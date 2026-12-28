import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { TOTP, Secret } from 'otpauth';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { tokenHash, verifyPassword } from '../auth/password.js';
import { fail } from '../management/common.js';
import { audit } from '../audit/audit.js';
export function device(ua?: string) {
  return (ua ?? 'Thiết bị không xác định').slice(0, 180);
}
function key() {
  const k = Buffer.from(process.env.MFA_KEY ?? '', 'base64');
  if (k.length !== 32)
    fail('Máy chủ cần cấu hình MFA_KEY trước khi sử dụng xác thực hai lớp.', 503);
  return k;
}
function encrypt(id: string, value: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(Buffer.from(id));
  const data = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
}
function decrypt(id: string, value: string) {
  const data = Buffer.from(value, 'base64'),
    cipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12));
  cipher.setAAD(Buffer.from(id));
  cipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString();
}
function totp(secret: string) {
  return new TOTP({
    issuer: 'NhatLee',
    label: 'Nhân viên',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  });
}
export async function factor(tx: Sql, id: string, token: string, enroll = false) {
  const [row] = await tx.query('SELECT * FROM staff_mfa WHERE user_id=$1 FOR UPDATE', [id]);
  if (!enroll && !row?.enabled) return true;
  if (!row || (enroll && (row.enabled || Date.now() - Date.parse(String(row.created_at)) > 600000)))
    return false;
  if (!enroll && row.recovery_hash && tokenHash(token) === row.recovery_hash) {
    await tx.query('DELETE FROM staff_mfa WHERE user_id=$1', [id]);
    await tx.query('DELETE FROM auth_sessions WHERE user_id=$1', [id]);
    return true;
  }
  if (!/^\d{6}$/.test(token)) return false;
  const timestamp = Date.now();
  const delta = totp(decrypt(id, String(row.secret))).validate({ token, timestamp, window: 1 });
  if (delta === null) return false;
  const step = Math.floor(timestamp / 30000) + delta;
  if (step <= Number(row.last_step)) return false;
  await tx.query('UPDATE staff_mfa SET last_step=$2 WHERE user_id=$1', [id, step]);
  return true;
}
export function securityRoutes(db: Database) {
  const r = Router();
  r.get('/', async (req, res) => {
    const uid = req.user.id;
    const [m] = await db.query(
      'SELECT enabled,recovery_hash IS NOT NULL AS recovery FROM staff_mfa WHERE user_id=$1',
      [uid],
    );
    const sessions = await db.query(
      'SELECT id,device,created_at,expires_at,token_hash=$2 AS own FROM auth_sessions WHERE user_id=$1 AND expires_at>now() ORDER BY created_at DESC',
      [uid, tokenHash(req.sessionToken)],
    );
    const log = await db.query(
      `SELECT device,success,unfamiliar,created_at,remote_tag<>$2 AS different FROM login_history WHERE user_id=$1 ORDER BY created_at DESC LIMIT 30`,
      [uid, tokenHash(req.ip ?? '')],
    );
    res.json({ sessions, log, enabled: !!m?.enabled, recovery: !!m?.recovery });
  });
  r.post('/', rateLimit({ windowMs: 900000, limit: 20 }), async (req, res) => {
    const i = z
      .object({
        action: z.enum(['start', 'enable', 'disable', 'revoke', 'others']),
        password: z.string().min(1).max(128),
        otp: z.string().trim().max(100).default(''),
        id: z.uuid().optional(),
      })
      .parse(req.body);
    const uid = req.user.id;
    const result = await db.transaction(async (tx) => {
      const [u] = await tx.query('SELECT password_hash FROM users WHERE id=$1 FOR UPDATE', [uid]);
      if (!u || !(await verifyPassword(i.password, String(u.password_hash))))
        fail('Mật khẩu không đúng.', 403);
      const hash = tokenHash(req.sessionToken);
      if (
        !(
          await tx.query('SELECT 1 FROM auth_sessions WHERE token_hash=$1 AND expires_at>now()', [
            hash,
          ])
        ).length
      )
        fail('Phiên đã hết hạn.', 401);
      await audit(tx, req.user, 'security.' + i.action, 'user', uid);
      if (i.action === 'revoke' || i.action === 'others') {
        await tx.query(
          'DELETE FROM auth_sessions WHERE user_id=$1 AND token_hash<>$2 AND ($3::boolean OR id=$4)',
          [uid, hash, i.action === 'others', i.id ?? null],
        );
        return {};
      }
      if (i.action === 'start') {
        const secret = new Secret({ size: 20 }).base32;
        const [inserted] = await tx.query(
          `INSERT INTO staff_mfa(user_id,secret) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET secret=excluded.secret,created_at=now(),last_step=-1 WHERE NOT staff_mfa.enabled RETURNING user_id`,
          [uid, encrypt(uid, secret)],
        );
        if (!inserted) fail('Đã bật xác thực hai lớp.');
        return { secret, uri: totp(secret).toString() };
      }
      if (!(await factor(tx, uid, i.otp, i.action === 'enable')))
        fail('Mã xác thực không hợp lệ hoặc đã dùng.', 403);
      await tx.query('DELETE FROM auth_sessions WHERE user_id=$1 AND token_hash<>$2', [uid, hash]);
      if (i.action === 'enable') {
        const recovery = randomBytes(20).toString('hex');
        await tx.query('UPDATE staff_mfa SET enabled=true,recovery_hash=$2 WHERE user_id=$1', [
          uid,
          tokenHash(recovery),
        ]);
        return { recovery };
      }
      await tx.query('DELETE FROM staff_mfa WHERE user_id=$1', [uid]);
      return {};
    });
    res.json(result);
  });
  return r;
}
