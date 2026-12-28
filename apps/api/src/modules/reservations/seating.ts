import { advanceOmakase } from '../omakase/seats.js';
import { z } from 'zod';
import { walkInMinutes } from '@nhatlee/contracts';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emit } from '../../shared/events/outbox.js';

export const preference = z.enum(['', 'window', 'private', 'counter']).default('');
export const duration = 90 * 60_000;
export function validateStart(value: string) {
  const start = new Date(value);
  if (!Number.isFinite(+start) || +start <= Date.now())
    throw new AppError(422, 'PAST_TIME', 'Vui lòng chọn thời gian trong tương lai.');
  const hour = (start.getUTCHours() + 7) % 24;
  if (hour < 11 || hour >= 21)
    throw new AppError(
      422,
      'OUTSIDE_HOURS',
      'Giờ nhận đặt bàn từ 11:00 đến trước 21:00 giờ Việt Nam.',
    );
  return start;
}

type Request = { guestCount: number; areaId: string | null; preference: string };
type Seat = {
  id: string;
  code: string;
  capacity: number;
  area_id: string;
  area_name: string;
  shape: string;
  x: number;
  y: number;
  rotation: number;
  seat_location: string;
  seat_photo: string;
  slots: string[];
};

// Lock candidates before taking the availability snapshot for a write.
export async function seating(
  tx: Sql,
  request: Request,
  starts: Date[],
  lock = false,
  tableId?: string,
) {
  const filter = `t.bookable AND t.status<>'inactive' AND t.capacity >= $1
 AND ($2::uuid IS NULL OR t.area_id=$2)
 AND ($3::text='' OR t.seat_location=$3 OR ($3='counter' AND t.shape='counter'))
 AND ($4::uuid IS NULL OR t.id=$4)`;
  const values = [request.guestCount, request.areaId, request.preference, tableId ?? null];
  if (lock)
    await tx.query(
      `SELECT t.id FROM dining_tables t WHERE ${filter} ORDER BY t.id FOR UPDATE`,
      values,
    );
  return tx.query<Seat>(
    `SELECT t.id,t.code,t.capacity,t.area_id,a.name AS area_name,t.shape,t.x,t.y,t.rotation,t.seat_location,t.seat_photo,
 ARRAY(SELECT to_char(slot AT TIME ZONE 'Asia/Ho_Chi_Minh','HH24:MI')
 FROM unnest($5::timestamptz[]) AS times(slot)
 WHERE slot>now() AND (t.status='empty' OR slot>=now()+interval '${walkInMinutes} minutes')
 AND NOT EXISTS(SELECT 1 FROM table_commitments r
 WHERE r.table_id=t.id AND r.start_at<slot+interval '${walkInMinutes} minutes'
 AND r.end_at+r.cleanup_minutes*interval '1 minute'>slot)
 ORDER BY slot) AS slots
 FROM dining_tables t JOIN areas a ON a.id=t.area_id WHERE ${filter} ORDER BY t.capacity,a.sort_order,t.code`,
    [...values, starts.map((d) => d.toISOString())],
  );
}

export async function advanceQueue(db: Database) {
  await db.transaction(async (tx) => {
    const expired = await tx.query<{
      id: string;
    }>(`UPDATE reservations SET status='cancelled',wait_ended_at=now(),version=version+1
 WHERE status='pending' AND ticket IS NOT NULL AND coalesce(offer_until,start_at)<=now() RETURNING id`);
    for (const row of expired) await emit(tx, 'reservation.wait_expired', row.id, {});
    const queue = await tx.query<{
      id: string;
      guest_count: number;
      area_id: string | null;
      preference: string;
      start_at: Date;
    }>(`SELECT id,guest_count,area_id,preference,start_at FROM reservations
 WHERE omakase_id IS NULL AND status='pending' AND ticket IS NOT NULL AND offered_at IS NULL AND start_at>now() ORDER BY ticket FOR UPDATE`);
    if (queue.length)
      await tx.query('SELECT id FROM dining_tables WHERE bookable ORDER BY id FOR UPDATE');
    for (const row of queue) {
      const tables = await seating(
        tx,
        { guestCount: row.guest_count, areaId: row.area_id, preference: row.preference },
        [new Date(row.start_at)],
      );
      const table = tables.find((t) => t.slots.length);
      if (!table) continue;
      await tx.query('INSERT INTO reservation_tables(reservation_id,table_id) VALUES($1,$2)', [
        row.id,
        table.id,
      ]);
      await tx.query(
        `UPDATE reservations SET offered_at=now(),offer_until=least(start_at,now()+interval '5 minutes'),version=version+1 WHERE id=$1`,
        [row.id],
      );
      await emit(tx, 'reservation.offered', row.id, {});
    }
  });
  await advanceOmakase(db);
}
