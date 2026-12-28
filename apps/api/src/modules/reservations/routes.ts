import { advanceQueue, duration, preference, seating, validateStart } from './seating.js';
import { walkInMinutes } from '@nhatlee/contracts';
import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { idSchema } from '../../shared/validation/common.js';
import { tokenHash } from '../auth/password.js';
import { AppError } from '../../shared/errors/app-error.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';

export async function checkReservationOverlap(
  tx: Sql,
  tableIds: string[],
  start: Date,
  end: Date,
  exclude?: string,
) {
  const overlaps = await tx.query(
    `SELECT r.id FROM table_commitments r WHERE r.table_id=ANY($1::uuid[]) AND r.start_at<$3 AND r.end_at+r.cleanup_minutes*interval '1 minute'>$2 AND ($4::uuid IS NULL OR r.id<>$4) LIMIT 1`,
    [tableIds, start, end, exclude ?? null],
  );
  if (overlaps.length)
    throw new AppError(409, 'RESERVATION_CONFLICT', 'Bàn có lịch đã xác nhận trong khung giờ này.');
}
export function publicReservationRoutes(db: Database) {
  const r = Router();
  const codeSchema = z.string().trim().min(20).max(100);
  const party = {
    guestCount: z.number().int().min(1).max(30),
    areaId: idSchema.nullable(),
    preference,
  };
  r.get('/availability', rateLimit({ windowMs: 60_000, limit: 90 }), async (req, res) => {
    const q = z
      .object({
        ...party,
        areaId: idSchema.optional(),
        guestCount: z.coerce.number().int().min(1).max(30),
        date: z.iso.date(),
      })
      .parse(req.query);
    const starts = Array.from(
      { length: 20 },
      (_, i) => new Date(Date.parse(q.date + 'T11:00:00+07:00') + i * 1800000),
    ).filter((d) => +d > Date.now());
    const tables = await seating(db, { ...q, areaId: q.areaId ?? null }, starts);
    res.set('Cache-Control', 'no-store').json({
      date: q.date,
      slots: starts.map((d) => new Date(+d + 7 * 3600000).toISOString().slice(11, 16)),
      tables,
    });
  });
  r.use(rateLimit({ windowMs: 60_000, limit: 40 }));
  r.post('/', async (req, res) => {
    const i = z
      .object({
        ...party,
        name: z.string().trim().min(2).max(100),
        contact: z.string().trim().min(8).max(30),
        startAt: z.iso.datetime({ offset: true }),
        notes: z.string().max(1000).default(''),
        tableId: idSchema.optional(),
        wait: z.boolean().default(false),
      })
      .parse(req.body);
    const start = validateStart(i.startAt),
      token = randomBytes(24).toString('base64url'),
      id = randomUUID();
    if (i.tableId || i.wait) await advanceQueue(db);
    const ticket = await db.transaction(async (tx) => {
      if (i.tableId || i.wait) {
        const tables = await seating(tx, i, [start], true, i.wait ? undefined : i.tableId);
        const free = tables.find((t) => t.slots.length);
        if (i.wait) {
          if (!tables.length)
            throw new AppError(
              409,
              'NO_MATCH',
              'Không có bàn phù hợp. Hãy gửi yêu cầu xếp bàn cho quán.',
            );
          if (free) throw new AppError(409, 'AVAILABLE', 'Đã có bàn trống. Hãy chọn lại bàn.');
          const duplicate = await tx.query(
            "SELECT id FROM reservations WHERE omakase_id IS NULL AND status='pending' AND ticket IS NOT NULL AND contact=$1 AND start_at=$2",
            [i.contact, start],
          );
          if (duplicate.length)
            throw new AppError(409, 'DUPLICATE', 'Số liên hệ này đã có lượt chờ vào giờ đã chọn.');
        } else if (!free)
          throw new AppError(409, 'UNAVAILABLE', 'Bàn không còn trống vào giờ này. Hãy chọn lại.');
      }
      const [row] = await tx.query(
        `INSERT INTO reservations(id,lookup_token_hash,customer_name,contact,guest_count,area_id,start_at,end_at,notes,status,preference,ticket)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,CASE WHEN $12 THEN nextval('reservation_ticket_seq') END) RETURNING ticket`,
        [
          id,
          tokenHash(token),
          i.name,
          i.contact,
          i.guestCount,
          i.areaId,
          start,
          new Date(+start + duration),
          i.notes,
          i.tableId && !i.wait ? 'confirmed' : 'pending',
          i.preference,
          i.wait,
        ],
      );
      if (i.tableId && !i.wait)
        await tx.query('INSERT INTO reservation_tables(reservation_id,table_id) VALUES($1,$2)', [
          id,
          i.tableId,
        ]);
      await emit(tx, 'reservation.changed', id, {});
      return row?.ticket;
    });
    res.status(201).json({
      id,
      lookupCode: token,
      ticket,
      status: i.tableId && !i.wait ? 'confirmed' : 'pending',
      message: i.wait
        ? 'Đã đăng ký chờ.'
        : i.tableId
          ? 'Đã giữ chỗ cho bạn.'
          : 'Nhân viên sẽ liên hệ xác nhận.',
    });
  });
  r.post('/lookup', async (req, res) => {
    const { code } = z.object({ code: codeSchema }).parse(req.body);
    const [reservation] = await db.query(
      `SELECT o.experience_kind,o.package_name,o.chef,o.price,o.deposit_policy,t.code AS counter,r.seat_numbers,r.avoid_ingredients,r.customer_name,r.guest_count,r.start_at,r.end_at,r.notes,r.status,r.version,r.ticket,r.offer_until,r.wait_ended_at,
 (SELECT string_agg(t.code,', ') FROM reservation_tables rt JOIN dining_tables t ON t.id=rt.table_id WHERE rt.reservation_id=r.id) AS seats,
 (SELECT count(*)::int FROM reservations w WHERE w.omakase_id IS NOT DISTINCT FROM r.omakase_id AND w.ticket<r.ticket AND w.status='pending' AND w.start_at=r.start_at AND (w.area_id IS NULL OR r.area_id IS NULL OR w.area_id=r.area_id)
 AND (w.preference='' OR r.preference='' OR w.preference=r.preference)) AS ahead,
 CASE WHEN r.ticket IS NOT NULL AND r.status='pending' AND r.offer_until IS NULL THEN
 (SELECT ceil(avg(extract(epoch FROM (w.offered_at-w.created_at)))/60)::int
 FROM reservations w WHERE (w.omakase_id IS NULL)=(r.omakase_id IS NULL) AND w.offered_at>now()-interval '30 days' AND w.guest_count=r.guest_count
 AND (r.area_id IS NULL OR r.area_id=w.area_id) HAVING count(*)>=3) END AS average_wait,
 now() AS server_time
 FROM reservations r LEFT JOIN omakase_slots o ON o.id=r.omakase_id LEFT JOIN dining_tables t ON t.id=o.table_id WHERE r.lookup_token_hash=$1`,
      [tokenHash(code)],
    );
    if (!reservation)
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lịch với mã tra cứu này.');
    res.json({ reservation });
  });
  r.post('/change', async (req, res) => {
    const i = z
      .object({
        code: codeSchema,
        version: z.number().int(),
        action: z.enum(['accept', 'cancel', 'move']),
        startAt: z.iso.datetime({ offset: true }).optional(),
      })
      .parse(req.body);
    await db.transaction(async (tx) => {
      await tx.query(
        'SELECT s.id FROM omakase_slots s JOIN reservations r ON r.omakase_id=s.id WHERE r.lookup_token_hash=$1 FOR UPDATE OF s',
        [tokenHash(i.code)],
      );
      const [rv] = await tx.query<{
        omakase_id: string | null;
        id: string;
        status: string;
        version: number;
        ticket: number | null;
        start_at: Date;
        offer_until: Date | null;
        cleanup_minutes: number;
      }>('SELECT * FROM reservations WHERE lookup_token_hash=$1 FOR UPDATE', [tokenHash(i.code)]);
      if (
        !rv ||
        rv.version !== i.version ||
        !['pending', 'confirmed'].includes(rv.status) ||
        +new Date(rv.start_at) <= Date.now()
      )
        throw new AppError(409, 'STALE', 'Lịch đã thay đổi hoặc quá giờ. Vui lòng tra cứu lại.');
      if (i.action === 'cancel') {
        await tx.query(
          "UPDATE reservations SET status='cancelled',version=version+1,wait_ended_at=coalesce(wait_ended_at,now()) WHERE id=$1",
          [rv.id],
        );
      } else if (i.action === 'accept') {
        // Serialize acceptance with new bookings at the expiry boundary.
        const held = await tx.query(
          'SELECT t.id FROM dining_tables t JOIN reservation_tables rt ON t.id=rt.table_id WHERE rt.reservation_id=$1 FOR UPDATE OF t',
          [rv.id],
        );
        if (
          (!rv.omakase_id && !held.length) ||
          rv.status !== 'pending' ||
          !rv.ticket ||
          !rv.offer_until ||
          +new Date(rv.offer_until) <= Date.now()
        )
          throw new AppError(409, 'EXPIRED', 'Chưa đến lượt hoặc đã hết thời gian xác nhận.');
        await tx.query(
          "UPDATE reservations SET status='confirmed',version=version+1,wait_ended_at=now() WHERE id=$1",
          [rv.id],
        );
      } else {
        if (rv.omakase_id)
          throw new AppError(
            409,
            'FIXED_SLOT',
            'Suất Omakase có giờ cố định. Hãy liên hệ quán để đổi suất.',
          );
        if (!i.startAt || (rv.ticket && rv.status === 'pending'))
          throw new AppError(422, 'NO_MOVE', 'Hãy chọn giờ mới cho lịch đã đặt.');
        const start = validateStart(i.startAt),
          end = new Date(+start + duration);
        const tables = await tx.query<{ id: string; status: string; bookable: boolean }>(
          'SELECT t.id,t.status,t.bookable FROM dining_tables t JOIN reservation_tables rt ON rt.table_id=t.id WHERE rt.reservation_id=$1 ORDER BY t.id FOR UPDATE OF t',
          [rv.id],
        );
        if (
          tables.some(
            (t) =>
              !t.bookable ||
              t.status === 'inactive' ||
              (t.status !== 'empty' && +start < Date.now() + walkInMinutes * 60000),
          )
        )
          throw new AppError(409, 'BUSY', 'Bàn không khả dụng vào giờ mới.');
        if (tables.length)
          await checkReservationOverlap(
            tx,
            tables.map((t) => t.id),
            start,
            new Date(+end + rv.cleanup_minutes * 60000),
            rv.id,
          );
        await tx.query(
          'UPDATE reservations SET start_at=$1,end_at=$2,version=version+1 WHERE id=$3',
          [start, end, rv.id],
        );
      }
      await emit(tx, 'reservation.changed', rv.id, {});
    });
    res.json({ ok: true });
  });
  return r;
}
export function reservationRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('reservations.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      reservations: await db.query(
        `SELECT r.*,a.name AS area_name,coalesce((SELECT t.booking_priority FROM member_balance b JOIN membership_tiers t ON t.minimum<=b.earned WHERE b.id=r.customer_id ORDER BY t.rank DESC LIMIT 1),false) AS member_priority,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',t.id,'code',t.code)) FROM reservation_tables rt JOIN dining_tables t ON t.id=rt.table_id WHERE rt.reservation_id=r.id),'[]') AS tables FROM reservations r LEFT JOIN areas a ON a.id=r.area_id WHERE r.omakase_id IS NULL ORDER BY CASE WHEN r.status='pending' THEN r.ticket END NULLS LAST,member_priority DESC,start_at DESC LIMIT 200`,
      ),
    }),
  );
  r.post('/:id/confirm', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({ tableIds: z.array(idSchema).min(1).max(10), expectedVersion: z.number().int() })
        .parse(req.body);
    if (new Set(i.tableIds).size !== i.tableIds.length)
      throw new AppError(422, 'DUPLICATE_TABLE', 'Bàn bị trùng.');
    await db.transaction(async (tx) => {
      const [rv] = await tx.query(
        'SELECT * FROM reservations WHERE id=$1 AND omakase_id IS NULL FOR UPDATE',
        [id],
      );
      if (rv?.ticket && rv.status === 'pending')
        throw new AppError(409, 'WAITING', 'Khách cần xác nhận lượt chờ trước.');
      if (!rv || !['pending', 'confirmed'].includes(String(rv.status)))
        throw new AppError(409, 'INVALID_STATE', 'Lịch không còn được xác nhận.');
      if (rv.version !== i.expectedVersion)
        throw new AppError(409, 'VERSION_CONFLICT', 'Lịch đã thay đổi. Hãy tải lại.');
      const tables = await tx.query(
        'SELECT * FROM dining_tables WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
        [i.tableIds],
      );
      if (
        tables.length !== i.tableIds.length ||
        tables.some(
          (t) =>
            !t.bookable ||
            t.status === 'inactive' ||
            (t.status !== 'empty' &&
              +new Date(String(rv.start_at)) < Date.now() + walkInMinutes * 60000),
        ) ||
        tables.reduce((n, t) => n + Number(t.capacity), 0) < Number(rv.guest_count)
      )
        throw new AppError(409, 'CAPACITY', 'Bàn không đủ chỗ hoặc không cho đặt trước.');
      await checkReservationOverlap(
        tx,
        i.tableIds,
        new Date(String(rv.start_at)),
        new Date(new Date(String(rv.end_at)).getTime() + Number(rv.cleanup_minutes) * 60_000),
        id,
      );
      await tx.query('DELETE FROM reservation_tables WHERE reservation_id=$1', [id]);
      for (const tableId of i.tableIds)
        await tx.query('INSERT INTO reservation_tables(reservation_id,table_id) VALUES($1,$2)', [
          id,
          tableId,
        ]);
      await tx.query(
        "UPDATE reservations SET status='confirmed',confirmed_by=$1,version=version+1 WHERE id=$2",
        [req.user.id, id],
      );
      await audit(tx, req.user, 'reservation.confirmed', 'reservation', id, i);
      await emit(tx, 'reservation.changed', id, {});
    });
    res.json({ id });
  });
  r.post('/:id/status', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          status: z.enum(['cancelled', 'no_show']),
          expectedVersion: z.number().int().optional(),
          reason: z.string().min(3).max(500),
        })
        .parse(req.body);
    await db.transaction(async (tx) => {
      const rows = await tx.query(
        "UPDATE reservations SET status=$1,version=version+1,wait_ended_at=coalesce(wait_ended_at,now()) WHERE id=$2 AND omakase_id IS NULL AND status IN ('pending','confirmed') AND ($3::integer IS NULL OR version=$3) RETURNING id",
        [i.status, id, i.expectedVersion ?? null],
      );
      if (!rows.length)
        throw new AppError(409, 'INVALID_STATE', 'Không thể đổi trạng thái lịch này.');
      await audit(tx, req.user, 'reservation.' + i.status, 'reservation', id, {}, i.reason);
      await emit(tx, 'reservation.changed', id, {});
    });
    res.json({ id });
  });
  return r;
}
