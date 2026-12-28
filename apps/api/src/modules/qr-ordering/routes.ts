import { randomBytes, randomUUID } from 'node:crypto';
import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, openSession, openShift } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { tokenHash } from '../auth/password.js';
import { ask, myRequests } from '../service-requests/routes.js';
import { emit } from '../../shared/events/outbox.js';
import { lineSchema, prepareLines, submitLines } from '../orders/routes.js';
import { groupAction, groupView, history, type Guest } from './group.js';

const cart = z.array(lineSchema).min(1).max(30);
async function guest(tx: Sql, req: Request) {
  const [g] = await tx.query<Guest>(
    `SELECT g.id,t.code,g.attachment_id,g.nickname,st.session_id FROM guest_session_tokens g
 JOIN session_tables st ON st.id=g.attachment_id JOIN dining_sessions s ON s.id=st.session_id
 JOIN dining_tables t ON t.id=st.table_id
 WHERE g.token_hash=$1 AND g.expires_at>now() AND st.detached_at IS NULL AND s.status='open' FOR UPDATE OF s,st,g`,
    [tokenHash(req.get('X-Guest-Token') ?? '')],
  );
  if (!g)
    throw new AppError(
      401,
      'GUEST_EXPIRED',
      'Quyền gọi món đã hết hạn hoặc bàn đã đổi. Vui lòng quét lại QR.',
    );
  return g;
}
export function guestRoutes(db: Database) {
  const r = Router();
  r.post('/join', rateLimit({ windowMs: 60000, limit: 30 }), async (req, res) => {
    const { code, pin } = z
      .object({ code: z.string().min(1).max(100), pin: z.string().trim().length(8).toUpperCase() })
      .parse(req.body);
    const token = randomBytes(32).toString('base64url');
    const [row] = await db.query(
      `INSERT INTO guest_session_tokens(id,attachment_id,token_hash,expires_at)
 SELECT $1,st.id,$2,now()+interval '3 hours' FROM session_tables st
 JOIN dining_tables t ON t.id=st.table_id JOIN dining_sessions s ON s.id=st.session_id
 WHERE t.code=$3 AND st.join_code=$4 AND st.detached_at IS NULL AND s.status='open' RETURNING expires_at`,
      [randomUUID(), tokenHash(token), code, pin],
    );
    if (!row) throw new AppError(403, 'JOIN_FAILED', 'Mã phiên chưa đúng hoặc bàn chưa mở.');
    res.json({ token, code, expiresAt: row.expires_at });
  });
  r.get('/mine', async (req, res) => {
    res.json(
      await db.transaction(async (tx) => {
        const g = await guest(tx, req);
        return {
          code: g.code,
          orders: await history(tx, g, false),
          group: await groupView(tx, g),
          requests: await myRequests(tx, g),
        };
      }),
    );
  });
  r.post('/support', rateLimit({ windowMs: 60000, limit: 60 }), async (req, res) => {
    res.json(await db.transaction(async (tx) => ask(tx, await guest(tx, req), req.body)));
  });
  r.post('/group', rateLimit({ windowMs: 60000, limit: 120 }), async (req, res) => {
    await db.transaction(async (tx) => {
      const g = await guest(tx, req);
      await groupAction(tx, g, req.body);
      await emit(tx, 'qr.group', g.attachment_id, {});
      if (req.body.action === 'submit')
        await emit(tx, 'qr.requested', g.session_id, { code: g.code });
    });
    res.sendStatus(204);
  });
  r.post('/orders', rateLimit({ windowMs: 60000, limit: 60 }), async (req, res) => {
    const key = idSchema.parse(req.get('Idempotency-Key'));
    const input = cart.parse(req.body.lines);
    const result = await db.transaction(async (tx) => {
      const g = await guest(tx, req);
      const lines = input.map((l) => ({ ...l, seatLabel: ('QR ' + g.code).slice(0, 30) }));
      const [prior] = await tx.query(
        'SELECT id,lines=$3::jsonb AS same FROM guest_orders WHERE guest_id=$1 AND request_key=$2',
        [g.id, key, JSON.stringify(lines)],
      );
      if (prior) {
        if (!prior.same) throw new AppError(409, 'KEY_CONFLICT', 'Mã gửi đã dùng cho giỏ khác.');
        return { id: prior.id };
      }
      await prepareLines(tx, lines);
      const id = randomUUID();
      await tx.query(
        'INSERT INTO guest_orders(id,guest_id,request_key,lines) VALUES($1,$2,$3,$4)',
        [id, g.id, key, JSON.stringify(lines)],
      );
      await emit(tx, 'qr.requested', g.session_id, { code: g.code });
      return { id };
    });
    res.status(201).json(result);
  });
  return r;
}
const pending = `FROM guest_orders o JOIN guest_session_tokens g ON g.id=o.guest_id
 JOIN session_tables st ON st.id=g.attachment_id JOIN dining_tables t ON t.id=st.table_id
 JOIN dining_sessions s ON s.id=st.session_id
 WHERE s.id=$1 AND s.status='open' AND st.detached_at IS NULL AND o.status='pending'`;
export function qrRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('service.write'));
  r.get('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const tables = await db.query(
      `SELECT t.code,st.join_code FROM session_tables st JOIN dining_tables t ON t.id=st.table_id JOIN dining_sessions s ON s.id=st.session_id WHERE s.id=$1 AND s.status='open' AND st.detached_at IS NULL`,
      [id],
    );
    const orders = await db.query(
      'SELECT o.id,o.lines,t.code ' + pending + ' ORDER BY o.created_at',
      [id],
    );
    res.json({ tables, orders });
  });
  r.post('/:id/review', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { orderId, accept } = z
      .object({ orderId: idSchema, accept: z.boolean() })
      .parse(req.body);
    await db.transaction(async (tx) => {
      await openShift(tx, req.user.id);
      await openSession(tx, id);
      const [order] = await tx.query('SELECT o.lines ' + pending + ' AND o.id=$2 FOR UPDATE OF o', [
        id,
        orderId,
      ]);
      if (!order) throw new AppError(409, 'ORDER_GONE', 'Yêu cầu đã xử lý hoặc bàn đã đổi.');
      const batch = accept
        ? await submitLines(tx, id, req.user, cart.parse(order.lines), false)
        : null;
      const status = accept ? 'accepted' : 'rejected';
      await tx.query('UPDATE guest_orders SET status=$2,batch_id=$3 WHERE id=$1', [
        orderId,
        status,
        batch?.batchId ?? null,
      ]);
      await emit(tx, 'qr.reviewed', id, {});
      await audit(tx, req.user, 'guest_order.' + status, 'guest_order', orderId, {
        sessionId: id,
        batchId: batch?.batchId,
      });
    });
    res.sendStatus(204);
  });
  return r;
}
