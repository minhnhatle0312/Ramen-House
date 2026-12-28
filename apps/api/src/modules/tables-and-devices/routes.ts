import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';
import { floorTile, tablesOverlap } from '@nhatlee/contracts';
import { nextBookingJoin } from './availability.js';
import type { Sql } from '../../shared/transactions/database.js';

async function areaLayout(tx: Sql, areaId: string) {
  const [area] = await tx.query('SELECT id FROM areas WHERE id=$1 FOR NO KEY UPDATE', [areaId]);
  if (!area) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy khu vực.');
  return tx.query<{ id: string; x: number; y: number; code: string }>(
    'SELECT id,x,y,code FROM dining_tables WHERE area_id=$1',
    [areaId],
  );
}

export function floorRoutes(db: Database) {
  const r = Router();
  r.get(
    '/',
    (req, _res, next) => {
      if (
        !req.user.permissions.some((p) =>
          ['floor.manage', 'reservations.manage', 'service.write', 'payment.collect'].includes(p),
        )
      )
        throw new AppError(403, 'FORBIDDEN', 'Bạn không có quyền xem sơ đồ bàn nội bộ.');
      next();
    },
    async (_req, res) =>
      res.json({
        areas: await db.query('SELECT * FROM areas ORDER BY sort_order,name'),
        tables:
          await db.query(`SELECT t.*,t.xmin::text AS revision,a.name AS area_name,st.session_id,s.guest_count,s.opened_at,
    EXISTS(SELECT 1 FROM order_batches b WHERE b.session_id=s.id) AS has_orders,
    booking.start_at AS next_reservation,booking.end_at AS reservation_end,booking.release_at,
    (SELECT id FROM omakase_slots WHERE id=booking.id) AS omakase_id,
    (SELECT max(p.created_at) FROM payment_requests p WHERE p.session_id=s.id
       AND p.session_version=s.version AND p.status='pending' AND p.expires_at>now()) AS payment_since,
    (SELECT min(sr.created_at) FROM service_requests sr WHERE sr.session_id=s.id AND sr.status IN ('waiting','working')) AS help_since,
    (SELECT count(*)::int FROM kitchen_tasks k JOIN order_lines l ON k.line_id=l.id JOIN order_batches b ON l.batch_id=b.id WHERE b.session_id=s.id AND k.state='ready') AS ready_count
    FROM dining_tables t JOIN areas a ON a.id=t.area_id ${nextBookingJoin}
    LEFT JOIN session_tables st ON st.table_id=t.id AND st.detached_at IS NULL
    LEFT JOIN dining_sessions s ON s.id=st.session_id ORDER BY a.sort_order,t.code`),
        asOf: new Date().toISOString(),
      }),
  );
  r.post('/areas', requirePermission('floor.manage'), async (req, res) => {
    const i = z.object({ name: z.string().trim().min(2).max(100) }).parse(req.body);
    const id = randomUUID();
    await db.query('INSERT INTO areas(id,name) VALUES($1,$2)', [id, i.name]);
    res.status(201).json({ id });
  });
  r.post('/tables/bulk', requirePermission('floor.manage'), async (req, res) => {
    const i = z
      .object({
        areaId: idSchema,
        prefix: z.string().regex(/^[A-Z0-9]{1,8}$/),
        start: z.number().int().min(1).max(999),
        count: z.number().int().min(1).max(100),
        capacity: z.number().int().min(1).max(30),
        shape: z.enum(['square', 'rectangle', 'round', 'counter']),
      })
      .parse(req.body);
    const codes = Array.from(
      { length: i.count },
      (_, index) => `${i.prefix}${String(i.start + index).padStart(2, '0')}`,
    );
    await db.transaction(async (tx) => {
      const occupied = await areaLayout(tx, i.areaId);
      // Prefer short rows, then expand to the right for large areas.
      const slots = [];
      for (let block = 0; block <= floorTile.limit; block += 650)
        for (let y = 0; y <= floorTile.limit; y += 110)
          for (let x = block; x < block + 650 && x <= floorTile.limit; x += 130)
            slots.push({ x, y });
      const available = slots.filter((point) => !occupied.some((t) => tablesOverlap(t, point)));
      for (const [n, code] of codes.entries()) {
        const point = available[n];
        if (!point) throw new AppError(409, 'AREA_FULL', 'Khu vực không còn đủ vị trí trống.');
        await tx.query(
          'INSERT INTO dining_tables(id,area_id,code,capacity,shape,x,y) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [randomUUID(), i.areaId, code, i.capacity, i.shape, point.x, point.y],
        );
      }
      await audit(tx, req.user, 'tables.created', 'area', i.areaId, { codes });
      await emit(tx, 'table.updated', i.areaId, {});
    });
    res.status(201).json({ codes });
  });
  r.patch('/tables/:id', requirePermission('floor.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          capacity: z.number().int().min(1).max(30),
          x: z.number().int().min(0).max(floorTile.limit),
          y: z.number().int().min(0).max(floorTile.limit),
          shape: z.enum(['square', 'rectangle', 'round', 'counter']).optional(),
          rotation: z.number().int().min(0).max(360),
          bookable: z.boolean(),
          mergeable: z.boolean(),
          inactive: z.boolean(),
          revision: z.string().optional(),
          location: z.enum(['standard', 'window', 'private']).optional(),
          photo: z
            .string()
            .max(240)
            .regex(/^(?:\/images\/[\w/-]+\.(?:jpg|jpeg|webp|png))?$/i)
            .optional(),
        })
        .parse(req.body);
    await db.transaction(async (tx) => {
      const [table] = await tx.query<{
        area_id: string;
        revision: string;
        status: string;
        shape: string;
        capacity: number;
      }>('SELECT *,xmin::text AS revision FROM dining_tables WHERE id=$1 FOR UPDATE', [id]);
      if (!table) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bàn.');
      if (i.revision !== undefined && table.revision !== i.revision)
        throw new AppError(
          409,
          'STALE_TABLE',
          'Bàn đã thay đổi. Hãy hủy chỉnh sửa và chọn lại bàn.',
        );
      if (table.status === 'serving' || table.status === 'cleaning')
        throw new AppError(409, 'TABLE_BUSY', 'Chỉ sửa cấu hình bàn trống hoặc tạm ngưng.');
      if (
        (i.inactive ||
          !i.bookable ||
          (i.shape && i.shape !== table.shape) ||
          i.capacity < table.capacity) &&
        (
          await tx.query(
            `SELECT 1 FROM table_commitments r WHERE r.table_id=$1 AND r.end_at>now()
             AND ($2::boolean OR EXISTS (SELECT 1 FROM omakase_slots s WHERE s.id=r.id))`,
            [id, i.inactive || i.capacity < table.capacity],
          )
        ).length
      )
        throw new AppError(
          409,
          'UPCOMING_RESERVATION',
          'Bàn còn lịch đã xác nhận. Hãy đổi lịch trước.',
        );
      const conflict = (await areaLayout(tx, table.area_id)).find(
        (t) => t.id !== id && tablesOverlap(t, i),
      );
      if (conflict)
        throw new AppError(
          409,
          'TABLE_OVERLAP',
          `Vị trí trùng với bàn ${conflict.code}. Hãy chọn chỗ khác.`,
        );
      await tx.query(
        'UPDATE dining_tables SET capacity=$1,x=$2,y=$3,rotation=$4,bookable=$5,mergeable=$6,status=$7,shape=$9,seat_location=coalesce($10,seat_location),seat_photo=coalesce($11,seat_photo) WHERE id=$8',
        [
          i.capacity,
          i.x,
          i.y,
          i.rotation,
          i.bookable,
          i.mergeable,
          i.inactive ? 'inactive' : 'empty',
          id,
          i.shape ?? table.shape,
          i.location ?? null,
          i.photo ?? null,
        ],
      );
      await audit(tx, req.user, 'table.updated', 'table', id, i);
      await emit(tx, 'table.updated', id, {});
    });
    res.json({ id });
  });
  r.post('/tables/:id/clean', requirePermission('service.write'), async (req, res) => {
    const id = idSchema.parse(req.params.id);
    await db.transaction(async (tx) => {
      const rows = await tx.query(
        "UPDATE dining_tables SET status='empty' WHERE id=$1 AND status='cleaning' RETURNING id",
        [id],
      );
      if (!rows.length)
        throw new AppError(409, 'TABLE_NOT_CLEANING', 'Bàn không ở trạng thái chờ dọn.');
      await audit(tx, req.user, 'table.cleaned', 'table', id);
      await emit(tx, 'table.cleaned', id, {});
    });
    res.json({ id });
  });
  r.get('/devices', requirePermission('floor.manage'), async (_req, res) =>
    res.json({
      devices: await db.query(
        'SELECT d.*,a.table_id,t.code AS table_code FROM table_devices d LEFT JOIN device_assignments a ON a.device_id=d.id AND a.ended_at IS NULL LEFT JOIN dining_tables t ON t.id=a.table_id ORDER BY d.code',
      ),
      history: await db.query(
        'SELECT a.*,d.name,t.code AS table_code FROM device_assignments a JOIN table_devices d ON d.id=a.device_id JOIN dining_tables t ON t.id=a.table_id ORDER BY a.started_at DESC LIMIT 100',
      ),
    }),
  );
  r.post('/devices', requirePermission('floor.manage'), async (req, res) => {
    const i = z
        .object({
          code: z.string().min(2).max(30),
          name: z.string().min(2).max(100),
          network: z.string().min(1).max(100),
          ip: z.union([z.ipv4(), z.ipv6()]),
          tableId: idSchema,
        })
        .parse(req.body),
      id = randomUUID();
    const warning = (
      await db.query(
        'SELECT id FROM table_devices WHERE network_name=$1 AND declared_ip=$2::inet AND active',
        [i.network, i.ip],
      )
    ).length
      ? 'Có thiết bị đang hoạt động khai báo cùng IP trong mạng này.'
      : null;
    await db.transaction(async (tx) => {
      await tx.query(
        'INSERT INTO table_devices(id,code,name,network_name,declared_ip) VALUES($1,$2,$3,$4,$5)',
        [id, i.code, i.name, i.network, i.ip],
      );
      await tx.query(
        'INSERT INTO device_assignments(id,device_id,table_id,ip_snapshot) VALUES($1,$2,$3,$4)',
        [randomUUID(), id, i.tableId, i.ip],
      );
      await audit(tx, req.user, 'device.created', 'device', id);
    });
    res.status(201).json({ id, warning });
  });
  r.post('/devices/:id/assign', requirePermission('floor.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z.object({ tableId: idSchema, ip: z.union([z.ipv4(), z.ipv6()]) }).parse(req.body);
    await db.transaction(async (tx) => {
      const rows = await tx.query('SELECT id FROM table_devices WHERE id=$1 FOR UPDATE', [id]);
      if (!rows.length) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy thiết bị.');
      await tx.query(
        'UPDATE device_assignments SET ended_at=now() WHERE device_id=$1 AND ended_at IS NULL',
        [id],
      );
      await tx.query('UPDATE table_devices SET declared_ip=$1 WHERE id=$2', [i.ip, id]);
      await tx.query(
        'INSERT INTO device_assignments(id,device_id,table_id,ip_snapshot) VALUES($1,$2,$3,$4)',
        [randomUUID(), id, i.tableId, i.ip],
      );
      await audit(tx, req.user, 'device.assigned', 'device', id, i);
    });
    res.json({ id });
  });
  return r;
}
