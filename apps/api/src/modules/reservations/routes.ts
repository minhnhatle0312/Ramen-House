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
    `SELECT r.id FROM reservations r JOIN reservation_tables rt ON rt.reservation_id=r.id WHERE rt.table_id=ANY($1::uuid[]) AND r.status='confirmed' AND r.start_at<$3 AND r.end_at+r.cleanup_minutes*interval '1 minute'>$2 AND ($4::uuid IS NULL OR r.id<>$4) LIMIT 1`,
    [tableIds, start, end, exclude ?? null],
  );
  if (overlaps.length)
    throw new AppError(409, 'RESERVATION_CONFLICT', 'Bàn có lịch đã xác nhận trong khung giờ này.');
}
export function publicReservationRoutes(db: Database) {
  const r = Router();
  r.use(rateLimit({ windowMs: 60_000, limit: 20 }));
  r.post('/', async (req, res) => {
    const i = z
      .object({
        name: z.string().trim().min(2).max(100),
        contact: z.string().trim().min(8).max(30),
        guestCount: z.number().int().min(1).max(30),
        areaId: idSchema.nullable(),
        startAt: z.iso.datetime({ offset: true }),
        notes: z.string().max(1000).default(''),
      })
      .parse(req.body);
    const start = new Date(i.startAt);
    if (start.getTime() < Date.now())
      throw new AppError(422, 'PAST_TIME', 'Vui lòng chọn thời gian trong tương lai.');
    const hour = Number(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        hour12: false,
      }).format(start),
    );
    if (hour < 11 || hour >= 21)
      throw new AppError(422, 'OUTSIDE_HOURS', 'Khung đặt bàn hiện tại từ 11:00 đến trước 21:00.');
    const token = randomBytes(24).toString('base64url'),
      id = randomUUID();
    await db.query(
      'INSERT INTO reservations(id,lookup_token_hash,customer_name,contact,guest_count,area_id,start_at,end_at,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',
      [
        id,
        tokenHash(token),
        i.name,
        i.contact,
        i.guestCount,
        i.areaId,
        start,
        new Date(start.getTime() + 90 * 60_000),
        i.notes,
      ],
    );
    res
      .status(201)
      .json({
        id,
        lookupCode: token,
        status: 'pending',
        message: 'Đã tiếp nhận yêu cầu. Nhân viên sẽ xác nhận chỗ ngồi với bạn.',
      });
  });
  r.post('/lookup', async (req, res) => {
    const i = z.object({ code: z.string().min(20).max(100) }).parse(req.body);
    const [reservation] = await db.query(
      'SELECT customer_name,guest_count,start_at,end_at,notes,status FROM reservations WHERE lookup_token_hash=$1',
      [tokenHash(i.code)],
    );
    if (!reservation)
      throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy lịch với mã tra cứu này.');
    res.json({ reservation });
  });
  return r;
}
export function reservationRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('reservations.manage'));
  r.get('/', async (_req, res) =>
    res.json({
      reservations: await db.query(
        `SELECT r.*,a.name AS area_name,COALESCE((SELECT jsonb_agg(jsonb_build_object('id',t.id,'code',t.code)) FROM reservation_tables rt JOIN dining_tables t ON t.id=rt.table_id WHERE rt.reservation_id=r.id),'[]') AS tables FROM reservations r LEFT JOIN areas a ON a.id=r.area_id ORDER BY start_at DESC LIMIT 200`,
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
      const [rv] = await tx.query('SELECT * FROM reservations WHERE id=$1 FOR UPDATE', [id]);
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
        tables.some((t) => !t.bookable || t.status === 'inactive') ||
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
        .object({ status: z.enum(['cancelled', 'no_show']), reason: z.string().min(3).max(500) })
        .parse(req.body);
    await db.transaction(async (tx) => {
      const rows = await tx.query(
        "UPDATE reservations SET status=$1,version=version+1 WHERE id=$2 AND status IN ('pending','confirmed') RETURNING id",
        [i.status, id],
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
