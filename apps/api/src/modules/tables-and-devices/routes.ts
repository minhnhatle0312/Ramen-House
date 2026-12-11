import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { idSchema } from '../../shared/validation/common.js';
import { AppError } from '../../shared/errors/app-error.js';
import { audit } from '../audit/audit.js';
import { emit } from '../../shared/events/outbox.js';

export function floorRoutes(db: Database) {
  const r = Router();
  r.get('/', async (_req, res) =>
    res.json({
      areas: await db.query('SELECT * FROM areas ORDER BY sort_order,name'),
      tables:
        await db.query(`SELECT t.*,a.name AS area_name,st.session_id,s.guest_count,s.opened_at,
    (SELECT min(rv.start_at) FROM reservation_tables rt JOIN reservations rv ON rv.id=rt.reservation_id WHERE rt.table_id=t.id AND rv.status='confirmed' AND rv.end_at>now()) AS next_reservation
    FROM dining_tables t JOIN areas a ON a.id=t.area_id LEFT JOIN session_tables st ON st.table_id=t.id AND st.detached_at IS NULL LEFT JOIN dining_sessions s ON s.id=st.session_id ORDER BY a.sort_order,t.code`),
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
      for (const [n, code] of codes.entries())
        await tx.query(
          'INSERT INTO dining_tables(id,area_id,code,capacity,shape,x,y) VALUES($1,$2,$3,$4,$5,$6,$7)',
          [
            randomUUID(),
            i.areaId,
            code,
            i.capacity,
            i.shape,
            (n % 5) * 130,
            Math.floor(n / 5) * 110,
          ],
        );
      await audit(tx, req.user, 'tables.created', 'area', i.areaId, { codes });
    });
    res.status(201).json({ codes });
  });
  r.patch('/tables/:id', requirePermission('floor.manage'), async (req, res) => {
    const id = idSchema.parse(req.params.id),
      i = z
        .object({
          capacity: z.number().int().min(1).max(30),
          x: z.number().int().min(0).max(3000),
          y: z.number().int().min(0).max(3000),
          rotation: z.number().int().min(0).max(360),
          bookable: z.boolean(),
          mergeable: z.boolean(),
          inactive: z.boolean(),
        })
        .parse(req.body);
    await db.transaction(async (tx) => {
      const [table] = await tx.query('SELECT * FROM dining_tables WHERE id=$1 FOR UPDATE', [id]);
      if (!table) throw new AppError(404, 'NOT_FOUND', 'Không tìm thấy bàn.');
      if (table.status === 'serving' || table.status === 'cleaning')
        throw new AppError(409, 'TABLE_BUSY', 'Chỉ sửa cấu hình bàn trống hoặc tạm ngưng.');
      if (
        i.inactive &&
        (
          await tx.query(
            "SELECT 1 FROM reservation_tables rt JOIN reservations r ON r.id=rt.reservation_id WHERE rt.table_id=$1 AND r.status='confirmed' AND r.end_at>now()",
            [id],
          )
        ).length
      )
        throw new AppError(
          409,
          'UPCOMING_RESERVATION',
          'Bàn còn lịch đã xác nhận. Hãy đổi lịch trước.',
        );
      await tx.query(
        'UPDATE dining_tables SET capacity=$1,x=$2,y=$3,rotation=$4,bookable=$5,mergeable=$6,status=$7 WHERE id=$8',
        [
          i.capacity,
          i.x,
          i.y,
          i.rotation,
          i.bookable,
          i.mergeable,
          i.inactive ? 'inactive' : 'empty',
          id,
        ],
      );
      await audit(tx, req.user, 'table.updated', 'table', id, i);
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
