import { randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { walkInMinutes } from '@nhatlee/contracts';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema, moneySchema } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { emit } from '../../shared/events/outbox.js';
import { audit } from '../audit/audit.js';
import { tokenHash } from '../auth/password.js';
import { checkReservationOverlap } from '../reservations/routes.js';
import { validateStart } from '../reservations/seating.js';
import { lockSlot, offerSeats, slotQuery } from './seats.js';

const conflict = (message: string) => new AppError(409, 'OMAKASE_CONFLICT', message);
export function publicOmakaseRoutes(db: Database) {
  const r = Router();
  r.get('/', async (_req, res) => {
    const slots = await db.query(
      slotQuery + " WHERE s.state='open' AND s.start_at>now() ORDER BY s.start_at,t.code",
    );
    res.set('Cache-Control', 'no-store').json({ slots });
  });
  r.post('/:id/book', rateLimit({ windowMs: 60000, limit: 15 }), async (req, res) => {
    const slotId = idSchema.parse(req.params.id);
    const i = z
      .object({
        name: z.string().trim().min(2).max(100),
        contact: z.string().trim().min(8).max(30),
        guests: z.number().int().min(1).max(30),
        seats: z.array(z.number().int().positive()).max(30),
        wait: z.boolean(),
        avoid: z.string().trim().max(500),
        notes: z.string().trim().max(500),
        accepted: z.literal(true),
      })
      .parse(req.body);
    const id = randomUUID(),
      lookupCode = randomBytes(24).toString('base64url');
    await db.transaction(async (tx) => {
      const slot = await lockSlot(tx, slotId);
      if (slot.state !== 'open' || +new Date(slot.start_at) <= Date.now())
        throw conflict('Suất này không còn nhận đặt chỗ.');
      if (i.guests > slot.capacity) throw conflict('Nhóm vượt quá số ghế của suất.');
      const free = await offerSeats(tx, slotId);
      if (i.wait) {
        if (i.seats.length || free.length >= i.guests)
          throw conflict('Vẫn đủ ghế cho nhóm. Hãy chọn ghế cụ thể.');
      } else if (
        i.seats.length !== i.guests ||
        new Set(i.seats).size !== i.guests ||
        i.seats.some((n) => !free.includes(n))
      )
        throw conflict('Ghế đã thay đổi. Vui lòng chọn lại.');
      const existing = await tx.query(
        "SELECT id FROM reservations WHERE omakase_id=$1 AND contact=$2 AND status IN ('pending','confirmed','arrived')",
        [slotId, i.contact],
      );
      if (existing.length) throw conflict('Số liên hệ này đã có lịch hoặc lượt chờ cho suất này.');
      await tx.query(
        `INSERT INTO reservations(id,lookup_token_hash,customer_name,contact,guest_count,start_at,end_at,status,notes,omakase_id,seat_numbers,avoid_ingredients,ticket)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,CASE WHEN $13 THEN nextval('reservation_ticket_seq') END)`,
        [
          id,
          tokenHash(lookupCode),
          i.name,
          i.contact,
          i.guests,
          slot.start_at,
          slot.end_at,
          i.wait ? 'pending' : 'confirmed',
          i.notes,
          slotId,
          i.seats,
          i.avoid,
          i.wait,
        ],
      );
      await emit(tx, 'reservation.changed', id, {});
    });
    res.status(201).json({ lookupCode });
  });
  return r;
}

export function omakaseRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('reservations.manage'));
  r.get('/', async (_req, res) => {
    const slots = await db.query(
      slotQuery +
        ' ORDER BY (s.end_at>now()) DESC, CASE WHEN s.end_at>now() THEN s.start_at END,s.start_at DESC',
    );
    const bookings = await db.query(
      `SELECT id,omakase_id,customer_name,contact,guest_count,seat_numbers,status,notes,avoid_ingredients,ticket,offer_until,version FROM reservations WHERE omakase_id IS NOT NULL ORDER BY created_at`,
    );
    res.json({ slots, bookings });
  });
  r.post('/', async (req, res) => {
    const i = z
      .object({
        tableId: idSchema,
        kind: z.enum(['omakase', 'workshop', 'chef']).default('omakase'),
        packageName: z.string().trim().min(2).max(100),
        chef: z.string().trim().min(2).max(120),
        menu: z.string().trim().min(2).max(3000),
        price: moneySchema,
        policy: z.string().trim().min(2).max(1000),
        capacity: z.number().int().min(1).max(30),
        duration: z.number().int().min(30).max(240),
        startAt: z.iso.datetime({ offset: true }),
      })
      .parse(req.body);
    const start = validateStart(i.startAt),
      end = new Date(+start + i.duration * 60000),
      release = new Date(+end + 15 * 60000),
      id = randomUUID();
    await db.transaction(async (tx) => {
      // Serialize schedule creation across counters for the same chef.
      await tx.query('LOCK TABLE omakase_slots IN SHARE ROW EXCLUSIVE MODE');
      const [counter] = await tx.query(
        "SELECT capacity,status FROM dining_tables WHERE id=$1 AND shape='counter' AND bookable AND status<>'inactive' FOR UPDATE",
        [i.tableId],
      );
      if (
        !counter ||
        Number(counter.capacity) < i.capacity ||
        (counter.status !== 'empty' && +start < Date.now() + walkInMinutes * 60000)
      )
        throw conflict('Quầy không sẵn sàng hoặc không đủ ghế.');
      await checkReservationOverlap(tx, [i.tableId], start, release);
      const chefBusy = await tx.query(
        "SELECT id FROM omakase_slots WHERE state<>'cancelled' AND lower(chef)=lower($1) AND start_at<$3 AND end_at+interval '15 minutes'>$2",
        [i.chef, start, release],
      );
      if (chefBusy.length) throw conflict('Đầu bếp đã có suất khác trong khung giờ này.');
      await tx.query(
        `INSERT INTO omakase_slots(id,table_id,package_name,chef,seasonal_menu,price,deposit_policy,capacity,start_at,end_at,experience_kind)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [
          id,
          i.tableId,
          i.packageName,
          i.chef,
          i.menu,
          i.price,
          i.policy,
          i.capacity,
          start,
          end,
          i.kind,
        ],
      );
      await audit(tx, req.user, 'omakase.created', 'omakase', id, { tableId: i.tableId });
      await emit(tx, 'omakase.changed', id, {});
    });
    res.status(201).json({ id });
  });
  r.post('/:id/state', async (req, res) => {
    const id = idSchema.parse(req.params.id);
    const { state } = z.object({ state: z.enum(['open', 'paused', 'cancelled']) }).parse(req.body);
    await db.transaction(async (tx) => {
      const slot = await lockSlot(tx, id);
      if (slot.state === 'cancelled' || +new Date(slot.start_at) <= Date.now())
        throw conflict('Suất đã bắt đầu hoặc đã hủy.');
      if (
        state === 'cancelled' &&
        (
          await tx.query(
            "SELECT id FROM reservations WHERE omakase_id=$1 AND status IN ('pending','confirmed','arrived') LIMIT 1",
            [id],
          )
        ).length
      )
        throw conflict('Hãy liên hệ và xử lý hết lịch khách trước khi hủy suất.');
      await tx.query('UPDATE omakase_slots SET state=$1 WHERE id=$2', [state, id]);
      await audit(tx, req.user, 'omakase.' + state, 'omakase', id, {});
      await emit(tx, 'omakase.changed', id, {});
    });
    res.json({ id });
  });
  r.post('/:id/guests/:booking', async (req, res) => {
    const id = idSchema.parse(req.params.id),
      booking = idSchema.parse(req.params.booking);
    const { status, version } = z
      .object({ status: z.enum(['arrived', 'cancelled', 'no_show']), version: z.number().int() })
      .parse(req.body);
    await db.transaction(async (tx) => {
      const slot = await lockSlot(tx, id);
      if (
        status === 'arrived' &&
        (Date.now() < +new Date(slot.start_at) - 30 * 60000 || Date.now() >= +new Date(slot.end_at))
      )
        throw conflict('Chỉ nhận khách từ 30 phút trước giờ hẹn đến khi kết thúc suất.');
      if (status === 'no_show' && Date.now() < +new Date(slot.start_at))
        throw conflict('Chưa đến giờ hẹn.');
      const rows = await tx.query(
        `UPDATE reservations SET status=$1,version=version+1,wait_ended_at=coalesce(wait_ended_at,now())
 WHERE id=$2 AND omakase_id=$3 AND version=$4 AND (status='confirmed' OR (status='pending' AND $1='cancelled')) RETURNING id`,
        [status, booking, id, version],
      );
      if (!rows.length) throw conflict('Lịch khách đã thay đổi. Vui lòng cập nhật.');
      await audit(tx, req.user, 'omakase.guest.' + status, 'reservation', booking, {});
      await emit(tx, 'reservation.changed', booking, {});
    });
    res.json({ id });
  });
  return r;
}
