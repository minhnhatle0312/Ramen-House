import type { Database, Sql } from '../../shared/transactions/database.js';
import { emit } from '../../shared/events/outbox.js';
import { AppError } from '../../shared/errors/app-error.js';

// Assigned seats remain in the attendance history after cancellation or expiry.
export const slotQuery = `SELECT s.*, t.code AS counter,a.name AS area_name,
 ARRAY(SELECT n FROM generate_series(1,s.capacity) AS seats(n)
 WHERE NOT EXISTS(SELECT 1 FROM reservations r WHERE r.omakase_id=s.id
 AND (r.status IN ('confirmed','arrived') OR (r.status='pending' AND r.offer_until>now()))
 AND n=ANY(r.seat_numbers)) ORDER BY n) AS available
 FROM omakase_slots s JOIN dining_tables t ON t.id=s.table_id JOIN areas a ON a.id=t.area_id`;

export async function lockSlot(tx: Sql, id: string) {
  const [slot] = await tx.query<{
    id: string;
    capacity: number;
    state: string;
    start_at: Date;
    end_at: Date;
  }>('SELECT * FROM omakase_slots WHERE id=$1 FOR UPDATE', [id]);
  if (!slot) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy suất Omakase.');
  return slot;
}

export async function freeSeats(tx: Sql, id: string) {
  const [slot] = await tx.query<{ available: number[] }>(slotQuery + ' WHERE s.id=$1', [id]);
  return slot?.available ?? [];
}

// Call only while holding the slot lock. Give the earliest group that fits
// the first available seats before allowing new direct bookings.
export async function offerSeats(tx: Sql, id: string) {
  const available = await freeSeats(tx, id);
  if (!available.length) return available;
  const queue = await tx.query<{ id: string; guest_count: number }>(
    `SELECT id,guest_count FROM reservations
 WHERE omakase_id=$1 AND status='pending' AND offered_at IS NULL AND start_at>now() ORDER BY ticket FOR UPDATE`,
    [id],
  );
  for (const row of queue) {
    if (row.guest_count > available.length) continue;
    await tx.query(
      `UPDATE reservations SET seat_numbers=$2,offered_at=now(),offer_until=least(start_at,now()+interval '5 minutes'),version=version+1 WHERE id=$1`,
      [row.id, available.splice(0, row.guest_count)],
    );
    await emit(tx, 'reservation.offered', row.id, {});
    if (!available.length) break;
  }
  return available;
}

export async function advanceOmakase(db: Database) {
  const slots = await db.query<{ id: string }>(
    `SELECT DISTINCT omakase_id AS id FROM reservations WHERE omakase_id IS NOT NULL AND status='pending' AND offered_at IS NULL AND start_at>now()`,
  );
  for (const slot of slots)
    await db.transaction(async (tx) => {
      const current = await lockSlot(tx, slot.id);
      if (current.state === 'open' && +new Date(current.start_at) > Date.now())
        await offerSeats(tx, slot.id);
    });
}
