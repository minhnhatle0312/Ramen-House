import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, openSession, openShift, touchSession } from '../../shared/validation/common.js';
import { idempotent } from '../../shared/transactions/idempotency.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { checkReservationOverlap } from '../reservations/routes.js';
import { walkInMinutes } from '@nhatlee/contracts';
import { transferRoutes } from './transfers.js';

export function sessionRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('service.write'));
  r.use(transferRoutes(db));
  r.post('/', async (req, res) => {
    const i = z
      .object({
        tableIds: z.array(idSchema).min(1).max(10),
        guestCount: z.number().int().min(1).max(100),
        reservationId: idSchema.nullable().default(null),
        notes: z.string().max(1000).default(''),
      })
      .parse(req.body);
    if (new Set(i.tableIds).size !== i.tableIds.length)
      throw new AppError(422, 'DUPLICATE_TABLE', 'Bàn bị trùng.');
    const result = await idempotent(
      db,
      req.user.id,
      'session.open',
      req.get('Idempotency-Key'),
      i,
      async (tx) => {
        await openShift(tx, req.user.id);
        if (i.reservationId) {
          const [rv] = await tx.query('SELECT * FROM reservations WHERE id=$1 FOR UPDATE', [
            i.reservationId,
          ]);
          if (!rv || rv.omakase_id || rv.status !== 'confirmed')
            throw new AppError(409, 'INVALID_RESERVATION', 'Lịch cần được xác nhận trước.');
          const booked = await tx.query<{ table_id: string }>(
            'SELECT table_id FROM reservation_tables WHERE reservation_id=$1',
            [i.reservationId],
          );
          if (
            booked.length !== i.tableIds.length ||
            booked.some((t) => !i.tableIds.includes(t.table_id))
          )
            throw new AppError(
              409,
              'TABLE_CHANGED',
              'Bàn đã thay đổi. Hãy xác nhận lại bàn trước khi nhận khách.',
            );
        }
        const tables = await tx.query(
          'SELECT * FROM dining_tables WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
          [i.tableIds],
        );
        if (
          tables.length !== i.tableIds.length ||
          tables.some((t) => t.status !== 'empty') ||
          tables.reduce((n, t) => n + Number(t.capacity), 0) < i.guestCount
        )
          throw new AppError(409, 'TABLE_UNAVAILABLE', 'Bàn không trống hoặc không đủ chỗ.');
        await checkReservationOverlap(
          tx,
          i.tableIds,
          new Date(),
          new Date(Date.now() + walkInMinutes * 60_000),
          i.reservationId ?? undefined,
        );
        const id = randomUUID();
        await tx.query(
          'INSERT INTO dining_sessions(id,reservation_id,guest_count,opened_by,responsible_user_id,notes) VALUES($1,$2,$3,$4,$4,$5)',
          [id, i.reservationId, i.guestCount, req.user.id, i.notes],
        );
        for (const tableId of i.tableIds)
          await tx.query('INSERT INTO session_tables(id,session_id,table_id) VALUES($1,$2,$3)', [
            randomUUID(),
            id,
            tableId,
          ]);
        await tx.query("UPDATE dining_tables SET status='serving' WHERE id=ANY($1::uuid[])", [
          i.tableIds,
        ]);
        await tx.query('INSERT INTO order_drafts(session_id) VALUES($1)', [id]);
        if (i.reservationId)
          await tx.query("UPDATE reservations SET status='arrived',version=version+1 WHERE id=$1", [
            i.reservationId,
          ]);
        await audit(tx, req.user, 'session.opened', 'session', id, i);
        await emit(tx, 'session.opened', id, {});
        return { id };
      },
    );
    res.status(201).json(result);
  });
  r.get('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const [session] = await db.query('SELECT * FROM dining_sessions WHERE id=$1', [id]);
    if (!session) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy phiên.');
    const tables = await db.query(
      'SELECT t.code,t.id,st.attached_at,st.detached_at FROM session_tables st JOIN dining_tables t ON t.id=st.table_id WHERE st.session_id=$1 ORDER BY st.attached_at',
      [id],
    );
    const lines = await db.query(
      `SELECT l.*,b.batch_no,b.submitted_at,b.origin_session_id,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',k.id,'state',k.state,'portion_index',k.portion_index)) FROM kitchen_tasks k WHERE k.line_id=l.id),'[]') AS tasks FROM order_lines l JOIN order_batches b ON b.id=l.batch_id WHERE b.session_id=$1 ORDER BY b.submitted_at,l.id`,
      [id],
    );
    res.json({
      session,
      tables,
      lines,
      draft: (await db.query('SELECT * FROM order_drafts WHERE session_id=$1', [id]))[0],
    });
  });
  r.post('/:id/move', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ tableId: idSchema, reason: z.string().min(3).max(500) }).parse(req.body);
    await db.transaction(async (tx) => {
      const s = await openSession(tx, id);
      await openShift(tx, req.user.id);
      const current = await tx.query(
        'SELECT table_id FROM session_tables WHERE session_id=$1 AND detached_at IS NULL',
        [id],
      );
      const tables = await tx.query(
        'SELECT * FROM dining_tables WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
        [[...current.map((t) => t.table_id), i.tableId]],
      );
      const target = tables.find((t) => t.id === i.tableId);
      if (!target || target.status !== 'empty' || Number(target.capacity) < Number(s.guest_count))
        throw new AppError(409, 'TABLE_UNAVAILABLE', 'Bàn đích phải trống và đủ chỗ.');
      await checkReservationOverlap(
        tx,
        [i.tableId],
        new Date(),
        new Date(Date.now() + walkInMinutes * 60_000),
      );
      await tx.query(
        'UPDATE session_tables SET detached_at=now() WHERE session_id=$1 AND detached_at IS NULL',
        [id],
      );
      await tx.query("UPDATE dining_tables SET status='cleaning' WHERE id=ANY($1::uuid[])", [
        current.map((t) => t.table_id),
      ]);
      await tx.query('INSERT INTO session_tables(id,session_id,table_id) VALUES($1,$2,$3)', [
        randomUUID(),
        id,
        i.tableId,
      ]);
      await tx.query("UPDATE dining_tables SET status='serving' WHERE id=$1", [i.tableId]);
      await touchSession(tx, id);
      await audit(tx, req.user, 'session.moved', 'session', id, i, i.reason);
      await emit(tx, 'session.moved', id, {});
    });
    res.json({ id });
  });
  return r;
}
