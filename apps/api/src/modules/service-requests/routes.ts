import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { supportKinds, shiftList } from '@nhatlee/contracts';
import { requirePermission } from '../../shared/authorization/auth.js';
import { openShift, openSession } from '../../shared/validation/common.js';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emit } from '../../shared/events/outbox.js';
import { audit } from '../audit/audit.js';
import type { Guest } from '../qr-ordering/group.js';

export async function myRequests(tx: Sql, g: Guest) {
  return tx.query(
    `SELECT id,kind,notes,status,created_at,completed_at FROM service_requests WHERE guest_id=$1
 ORDER BY created_at DESC LIMIT 40`,
    [g.id],
  );
}
export async function ask(tx: Sql, g: Guest, body: unknown) {
  const i = z
    .object({
      kind: z.enum(supportKinds),
      notes: z.string().trim().max(300).default(''),
      key: z.uuid(),
    })
    .parse(body);
  const [old] = await tx.query(
    'SELECT id,kind,notes FROM service_requests WHERE guest_id=$1 AND request_key=$2',
    [g.id, i.key],
  );
  if (old) {
    if (old.kind !== i.kind || old.notes !== i.notes)
      throw new AppError(409, 'KEY_USED', 'Yêu cầu này đã được gửi.');
    return { id: old.id };
  }
  // QR authentication already locks this session, including requests from other guests.
  const bill = ['checkout', 'split'].includes(i.kind);
  const [pending] = await tx.query(
    `SELECT id FROM service_requests WHERE session_id=$1 AND status IN ('waiting','working')
 AND (CASE WHEN $2::boolean THEN kind IN ('checkout','split') ELSE guest_id=$3 AND kind=$4 END) LIMIT 1`,
    [g.session_id, bill, g.id, i.kind],
  );
  if (pending)
    throw new AppError(
      409,
      'ALREADY_REQUESTED',
      'Yêu cầu này đang được xử lý. Vui lòng chờ nhân viên.',
    );
  const id = randomUUID();
  await tx.query(
    'INSERT INTO service_requests(id,session_id,guest_id,request_key,kind,notes) VALUES($1,$2,$3,$4,$5,$6)',
    [id, g.session_id, g.id, i.key, i.kind, i.notes],
  );
  await emit(tx, bill ? 'service.checkout' : 'service.requested', g.session_id, { code: g.code });
  return { id };
}
export function serviceRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('service.write'));
  r.get('/', async (req, res) => {
    const uid = req.user.id;
    const [shift] = await db.query(
      `SELECT id,opened_at,service_checks,
 (SELECT coalesce(sum(guest_count),0)::int FROM dining_sessions WHERE responsible_user_id=$1 AND status='closed' AND closed_at>=sh.opened_at) AS served
 FROM shifts sh WHERE user_id=$1 AND status='open'`,
      [uid],
    );
    const tables = await db.query(
      `SELECT s.id,s.opened_at,s.guest_count,s.responsible_user_id=$1 AS mine,u.display_name,
 (SELECT string_agg(t.code,', ' ORDER BY t.code) FROM session_tables a JOIN dining_tables t ON t.id=a.table_id WHERE a.session_id=s.id AND a.detached_at IS NULL) AS codes,
 (SELECT count(*)::int FROM session_tables a WHERE a.session_id=s.id AND a.detached_at IS NULL) AS seats,
 (SELECT count(*)::int FROM order_batches b JOIN order_lines l ON l.batch_id=b.id JOIN kitchen_tasks k ON k.line_id=l.id WHERE b.session_id=s.id AND k.state='ready') AS ready,
 (SELECT count(*)::int FROM guest_orders o JOIN guest_session_tokens g ON g.id=o.guest_id JOIN session_tables a ON a.id=g.attachment_id WHERE a.session_id=s.id AND a.detached_at IS NULL AND o.status='pending') AS pending
 FROM dining_sessions s JOIN users u ON u.id=s.responsible_user_id WHERE s.status='open' ORDER BY s.opened_at`,
      [uid],
    );
    const requests =
      await db.query(`SELECT q.id,q.session_id,q.kind,q.status,q.notes,q.created_at,q.claimed_by,q.completed_at,u.display_name AS worker,t.code AS origin,g.nickname FROM service_requests q
 JOIN dining_sessions s ON s.id=q.session_id JOIN guest_session_tokens g ON g.id=q.guest_id
 JOIN session_tables st ON st.id=g.attachment_id JOIN dining_tables t ON t.id=st.table_id
 LEFT JOIN users u ON u.id=q.claimed_by WHERE s.status='open' AND q.status IN ('waiting','working')
 ORDER BY (q.kind IN ('food','checkout','split')) DESC,q.created_at`);
    const notices = await db.query(
      `SELECT n.id,n.created_at,n.body,u.display_name FROM service_notices n JOIN users u ON u.id=n.author_id WHERE n.created_at>now()-interval '24 hours' ORDER BY n.created_at DESC LIMIT 5`,
    );
    res.json({ shift: shift ?? null, tables, requests, notices, now: new Date() });
  });
  r.post('/notice', requirePermission('users.manage'), async (req, res) => {
    const body = z.string().trim().min(1).max(400).parse(req.body.body);
    await db.transaction(async (tx) => {
      const id = randomUUID();
      await tx.query('INSERT INTO service_notices(id,author_id,body) VALUES($1,$2,$3)', [
        id,
        req.user.id,
        body,
      ]);
      await emit(tx, 'service.notice', id, {});
      await audit(tx, req.user, 'service.notice', 'service_notice', id);
    });
    res.sendStatus(204);
  });
  r.post('/check', async (req, res) => {
    const i = z
      .object({ shift: z.uuid(), key: z.enum(Object.keys(shiftList)), value: z.boolean() })
      .parse(req.body);
    await db.transaction(async (tx) => {
      const shift = await openShift(tx, req.user.id);
      if (shift.id !== i.shift)
        throw new AppError(409, 'SHIFT_CHANGED', 'Ca làm việc đã thay đổi.');
      await tx.query('UPDATE shifts SET service_checks=service_checks || $1::jsonb WHERE id=$2', [
        JSON.stringify({ [i.key]: i.value }),
        shift.id,
      ]);
    });
    res.sendStatus(204);
  });
  r.post('/:id/action', async (req, res) => {
    const id = z.uuid().parse(req.params.id);
    const { action, sessionId } = z
      .object({ action: z.enum(['claim', 'release', 'finish']), sessionId: z.uuid() })
      .parse(req.body);
    await db.transaction(async (tx) => {
      const uid = req.user.id;
      await openShift(tx, uid);
      await openSession(tx, sessionId);
      const [row] = await tx.query(
        `SELECT * FROM service_requests WHERE id=$1 AND session_id=$2 FOR UPDATE`,
        [id, sessionId],
      );
      if (!row) throw new AppError(409, 'REQUEST_CHANGED', 'Yêu cầu không còn ở phiên này.');
      if (
        action === 'claim'
          ? row.status !== 'waiting'
          : row.status !== 'working' ||
            (row.claimed_by !== uid && !(action === 'release' && req.user.role === 'admin'))
      )
        throw new AppError(
          409,
          'ALREADY_TAKEN',
          'Yêu cầu đã đổi trạng thái hoặc do người khác phụ trách.',
        );
      if (action === 'claim')
        await tx.query(
          "UPDATE service_requests SET status='working',claimed_by=$2,claimed_at=now() WHERE id=$1",
          [id, uid],
        );
      else if (action === 'release')
        await tx.query(
          "UPDATE service_requests SET status='waiting',claimed_by=NULL,claimed_at=NULL WHERE id=$1",
          [id],
        );
      else
        await tx.query("UPDATE service_requests SET status='done',completed_at=now() WHERE id=$1", [
          id,
        ]);
      await audit(tx, req.user, 'service.' + action, 'service_request', id, { sessionId });
      await emit(tx, 'service.changed', sessionId, {});
    });
    res.sendStatus(204);
  });
  return r;
}
