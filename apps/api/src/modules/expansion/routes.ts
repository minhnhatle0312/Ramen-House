import { mealRooms } from './mealRooms.js';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { projectRoot } from '../../config/env.js';
import { emit } from '../../shared/events/outbox.js';

import { branches } from './branches.js';
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import type { Database, Sql } from '../../shared/transactions/database.js';
import { businessDate, openShift } from '../../shared/validation/common.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { command, changed, label, fail } from '../management/common.js';
import { nextBookingJoin } from '../tables-and-devices/availability.js';
import { tokenHash } from '../auth/password.js';
import { member } from '../customers/routes.js';
import { lineSchema, prepareLines, submitLines } from '../orders/routes.js';

import { insights } from './insights.js';
function approvedVideo() {
  const name = process.env.KITCHEN_VIDEO_PATH ?? '';
  if (process.env.KITCHEN_PUBLIC_CONSENT !== 'yes' || !/^\w[\w.-]*\.(mp4|webm)$/i.test(name))
    return;
  const file = path.join(
    projectRoot,
    '.data',
    'approved-media',
    process.env.NHATLEE_BRANCH || 'default',
    name,
  );
  return existsSync(file) ? file : undefined;
}
const date = z.iso.date(),
  id = z.uuid(),
  secret = z.string().regex(/^[a-f0-9]{48}$/);
const branch = process.env.BRANCH_NAME || 'NhatLee';
async function floor(db: Sql, staff = false) {
  return db.query(
    `SELECT t.id,t.code,t.x,t.y,t.rotation,t.shape,t.capacity,a.name AS area,
 ${
   staff
     ? `s.id AS session_id,s.guest_count,s.opened_at,CASE
 WHEN EXISTS(SELECT 1 FROM service_requests WHERE session_id=s.id AND status IN ('waiting','working') AND kind NOT IN ('split','checkout')) THEN 'help'
 WHEN EXISTS(SELECT 1 FROM payment_requests WHERE session_id=s.id AND status='pending' AND expires_at>now()) OR EXISTS(SELECT 1 FROM service_requests WHERE session_id=s.id AND status IN ('waiting','working') AND kind IN ('checkout','split')) THEN 'payment'
 WHEN t.status='empty' AND booking.start_at<now()+interval '90 minutes' THEN 'reserved' ELSE t.status END`
     : `CASE WHEN t.bookable AND t.status='empty' AND (booking.id IS NULL OR booking.start_at>now()+interval '90 minutes') THEN 'empty' ELSE 'busy' END`
 } AS state
 FROM dining_tables t JOIN areas a ON a.id=t.area_id ${nextBookingJoin}
 LEFT JOIN session_tables st ON st.table_id=t.id AND st.detached_at IS NULL LEFT JOIN dining_sessions s ON s.id=st.session_id
 WHERE $1::boolean OR (t.bookable AND t.status<>'inactive') ORDER BY a.sort_order,t.code`,
    [staff],
  );
}
const track = `SELECT t.number,t.status,t.pickup,t.reason,t.total,
 (SELECT count(*) FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id WHERE b.session_id=t.session_id AND k.state NOT IN ('served','ready','cancelled')) AS pending,
 (SELECT count(*) FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id WHERE b.session_id=t.session_id AND k.state IN ('served','ready')) AS ready`;
export function experience(db: Database) {
  const r = Router();
  r.use(rateLimit({ windowMs: 60000, limit: 100 }));
  r.use('/plans', mealRooms(db));
  r.get('/video', (_req, res) => {
    const file = approvedVideo();
    if (!file) fail('Video chưa được công khai.', 404);
    res.sendFile(file, { cacheControl: false, dotfiles: 'allow' });
  });
  r.get('/room', async (_, res) => res.json({ tables: await floor(db), branch }));
  r.get('/discover', async (req, res) => {
    const c = await member(db, req);
    const jobs = await db.query(
      "SELECT id,title,body,due::text FROM staff_board WHERE kind='job' AND completed_at IS NULL AND (due IS NULL OR due>=$1) ORDER BY created_at DESC",
      [businessDate()],
    );
    const season = await db.query(
      'SELECT dish_id,label,until_day::text FROM seasonal_dishes WHERE until_day>=$1',
      [businessDate()],
    );
    const votes = await db.query(
      "SELECT v.dish_id,d.name,count(*) AS votes FROM community_votes v JOIN dishes d ON d.id=v.dish_id WHERE d.visible AND month=date_trunc('month',$1::date)::date GROUP BY v.dish_id,d.name ORDER BY votes DESC",
      [businessDate()],
    );
    const base = {
      locations: z
        .array(
          z.object({
            name: label,
            url: z.url().refine((x) => {
              const u = new URL(x);
              return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash;
            }),
          }),
        )
        .max(30)
        .parse(JSON.parse(process.env.BRANCH_LINKS || '[]')),
      branch,
      jobs,
      season,
      votes,
      video: !!approvedVideo(),
    };
    if (!c) {
      res.json(base);
      return;
    }
    const [account] = await db.query(
      `SELECT referral,preferences,jsonb_array_length(recipes) AS recipes,
 EXISTS(SELECT 1 FROM customers friend WHERE friend.invited_by=c.id AND friend.deleted_at IS NULL) AS friend,
 EXISTS(SELECT 1 FROM reviews v JOIN review_invites ri ON v.invite_id=ri.id JOIN invoices i USING(session_id) WHERE v.status='published' AND i.customer_id=c.id) AS reviewed,
 (SELECT dish_id FROM community_votes WHERE customer_id=c.id AND month=date_trunc('month',$2::date)::date) AS vote FROM customers c WHERE c.id=$1 AND deleted_at IS NULL`,
      [c.id, businessDate()],
    );
    const stamps = await db.query(
      `SELECT dish_id,max(name_snapshot) AS name,min(business_date)::text AS first_day,count(DISTINCT invoice_id) AS visits,max(spicy) AS heat,
 bool_or(jsonb_array_length(options_snapshot)>0) AS topping FROM passport_lines WHERE customer_id=$1 GROUP BY dish_id ORDER BY first_day`,
      [c.id],
    );
    const [stats] = await db.query(
      `SELECT count(DISTINCT invoice_id) FILTER(WHERE business_date>=date_trunc('month',$2::date)::date) AS visits,
 bool_or(r.omakase_id IS NOT NULL) AS omakase,bool_or(l.seasonal) AS seasonal,count(DISTINCT l.dish_id) FILTER(WHERE l.ramen) AS ramen FROM passport_lines l LEFT JOIN reservations r ON r.id=l.reservation_id WHERE l.customer_id=$1`,
      [c.id, businessDate()],
    );
    const special =
      stamps.length >= 3
        ? (
            await db.query(
              `SELECT d.id,d.name,o.id AS topping,o.name AS extra FROM dishes d JOIN dish_options o ON o.dish_id=d.id AND o.active AND NOT o.manual_lock WHERE d.visible AND NOT d.manual_lock AND d.broth<>'' ORDER BY md5(d.id::text||$1::text),o.price DESC LIMIT 1`,
              [c.id],
            )
          )[0]
        : null;
    const seasons = await db.query(
      `SELECT extract(year FROM business_date)::int AS year,
 count(distinct invoice_id)::int AS visits,count(distinct dish_id)::int AS variety,
 count(distinct business_date) FILTER(WHERE business_date>=date_trunc('week',$2::date)::date)::int AS week_days,
 count(distinct dish_id) FILTER(WHERE seasonal AND business_date>=date_trunc('quarter',$2::date)::date)::int AS seasonal,
 count(distinct dish_id) FILTER(WHERE ramen)::int AS bowls
 FROM passport_lines WHERE customer_id=$1 GROUP BY 1 ORDER BY 1 DESC`,
      [c.id, businessDate()],
    );
    const gallery = await db.query(
      `SELECT DISTINCT ON (l.dish_id) l.dish_id,l.name_snapshot AS name,l.options_snapshot AS toppings,
 l.recipe_snapshot->'ramen' AS prefs,d.broth,i.business_date::text AS day
 FROM invoices i JOIN order_batches b ON b.session_id=i.session_id JOIN order_lines l ON l.batch_id=b.id
 JOIN dishes d ON d.id=l.dish_id
 WHERE i.customer_id=$1 AND EXISTS(SELECT 1 FROM passport_lines pl WHERE pl.invoice_id=i.id AND pl.dish_id=l.dish_id AND pl.ramen)
 AND EXISTS(SELECT 1 FROM kitchen_tasks k WHERE k.line_id=l.id AND k.state='served')
 ORDER BY l.dish_id,i.business_date DESC,i.issued_at DESC,l.id LIMIT 60`,
      [c.id],
    );
    res.json({ ...base, account, stats, stamps, special, seasons, gallery, today: businessDate() });
  });
  r.post('/vote', async (req, res) => {
    const dish = id.parse(req.body.dish);
    await db.transaction(async (tx) => {
      const c = await member(tx, req, true);
      changed(
        (
          await tx.query(
            `INSERT INTO community_votes SELECT $1,date_trunc('month',$2::date)::date,id FROM dishes WHERE id=$3 AND visible ON CONFLICT(customer_id,month) DO UPDATE SET dish_id=excluded.dish_id RETURNING dish_id`,
            [c!.id, businessDate(), dish],
          )
        )[0],
      );
    });
    res.json({ ok: true });
  });
  r.post('/feedback', rateLimit({ windowMs: 60000, limit: 12 }), async (req, res) => {
    const f = z.object({ id, dish: id, liked: z.boolean() }).parse(req.body);
    await db.query(
      'INSERT INTO recommendation_feedback(id,dish_id,liked) SELECT $1,id,$2 FROM dishes WHERE id=$3 AND visible ON CONFLICT DO NOTHING',
      [f.id, f.liked, f.dish],
    );
    res.json({ ok: true });
  });
  r.post('/pickup', rateLimit({ windowMs: 60000, limit: 8 }), async (req, res) => {
    const i = z
      .object({
        code: secret,
        name: label,
        phone: z
          .string()
          .trim()
          .regex(/^\+?[0-9]{8,15}$/),
        pickup: z.iso.datetime(),
        lines: z.array(lineSchema).min(1).max(25),
      })
      .parse(req.body);
    const key = tokenHash(i.code);
    const result = await db.transaction(async (tx) => {
      const [old] = await tx.query('SELECT number FROM takeaway WHERE lookup_hash=$1', [key]);
      if (old) return old;
      const wait = Date.parse(i.pickup) - Date.now();
      if (wait < 15 * 60000 || wait > 48 * 3600000)
        fail('Chọn giờ nhận sau 15 phút và trong 48 giờ tới.');
      if (i.lines.reduce((n, l) => n + l.quantity, 0) > 50) fail('Tối đa 50 phần mỗi đơn.');
      const { prepared } = await prepareLines(tx, i.lines);
      const rows = prepared.map((p) => ({ ...p.line, name: p.dish.name, seatLabel: 'Mang đi' }));
      const total = rows.reduce((n, l) => n + l.quantity * l.acceptedUnitPrice, 0);
      const [order] = await tx.query(
        'INSERT INTO takeaway(id,lookup_hash,name,phone,pickup,lines,total) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(lookup_hash) DO NOTHING RETURNING number',
        [randomUUID(), key, i.name, i.phone, i.pickup, JSON.stringify(rows), total],
      );
      if (order) await emit(tx, 'service.takeaway', String(order.number), {});
      return (
        order ?? (await tx.query('SELECT number FROM takeaway WHERE lookup_hash=$1', [key]))[0]
      );
    });
    res.json(result);
  });
  r.post('/tracking', async (req, res) => {
    const key = tokenHash(secret.parse(req.body.code));
    if (req.body.cancel === true)
      changed(
        (
          await db.query(
            "UPDATE takeaway SET status='cancelled',version=version+1 WHERE lookup_hash=$1 AND status='waiting' RETURNING id",
            [key],
          )
        )[0],
      );
    const [order] = await db.query(track + ' FROM takeaway t WHERE t.lookup_hash=$1', [key]);
    if (!order) fail('Mã nhận không hợp lệ.', 404);
    res.json(order);
  });
  return r;
}
const kinds = z.enum(['maintenance', 'equipment', 'clean', 'lost', 'chat', 'lesson', 'job']);
function permission(k: string) {
  return k === 'chat'
    ? 'shift.own'
    : k === 'lesson' || k === 'job'
      ? 'training.manage'
      : 'facilities.manage';
}
export function expansion(db: Database) {
  const r = Router();
  r.get('/room', requirePermission('service.write'), async (_, res) =>
    res.json({ tables: await floor(db, true), branch }),
  );
  r.get(
    '/branches',
    requirePermission('branches.read'),
    rateLimit({ windowMs: 60000, limit: 20 }),
    async (req, res) => res.json(await branches(db, req.query)),
  );
  r.get('/insights', requirePermission('reports.read'), async (_, res) =>
    res.json(await insights(db)),
  );
  r.get('/pickup', requirePermission('service.write'), async (_, res) =>
    res.json({
      rows: await db.query(
        track +
          ` ,t.id,t.name,CASE WHEN t.status IN ('accepted','waiting') THEN t.phone ELSE '•••'||right(t.phone,3) END AS phone,t.lines,t.session_id,t.version FROM takeaway t ORDER BY (t.status IN ('waiting','accepted')) DESC,CASE WHEN t.status IN ('waiting','accepted') THEN pickup END,pickup DESC LIMIT 300`,
      ),
    }),
  );
  r.post('/pickup', async (req, res) => {
    const x = z
      .object({ id, version: z.number().int(), accept: z.boolean(), reason: label.optional() })
      .parse(req.body);
    res.json(
      await command(db, req, 'service.write', 'takeaway.decide', x, async (tx) => {
        await openShift(tx, req.user.id);
        const [row] = await tx.query(
          "SELECT * FROM takeaway WHERE id=$1 AND version=$2 AND status='waiting' FOR UPDATE",
          [x.id, x.version],
        );
        if (!row) fail('Đơn đã được xử lý.');
        if (!x.accept) {
          await tx.query(
            "UPDATE takeaway SET status='declined',version=version+1,reason=$2 WHERE id=$1",
            [x.id, label.parse(x.reason)],
          );
          return;
        }
        const session = randomUUID(),
          tag =
            'Mang đi #' +
            row.number +
            ' · ' +
            new Date(String(row.pickup)).toLocaleTimeString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              hour: '2-digit',
              minute: '2-digit',
            });
        await tx.query(
          'INSERT INTO dining_sessions(id,guest_count,opened_by,responsible_user_id,notes) VALUES($1,1,$2,$2,$3)',
          [session, req.user.id, tag],
        );
        await tx.query('INSERT INTO order_drafts(session_id) VALUES($1)', [session]);
        await submitLines(tx, session, req.user, z.array(lineSchema).parse(row.lines), false, tag);
        await tx.query(
          "UPDATE takeaway SET status='accepted',version=version+1,session_id=$2 WHERE id=$1",
          [x.id, session],
        );
      }),
    );
  });
  r.get('/board', requirePermission('shift.own'), async (req, res) => {
    const manage = req.user.permissions.includes('facilities.manage'),
      train = req.user.permissions.includes('training.manage');
    res.json({
      manage,
      train,
      rows: await db.query(
        `SELECT b.*,b.due::text AS deadline,u.display_name,p.title AS equipment,EXISTS(SELECT 1 FROM lesson_reads WHERE entry=b.id AND reader=$1) AS seen,(SELECT count(*) FROM lesson_reads WHERE entry=b.id) AS readers FROM staff_board b JOIN users u ON u.id=b.actor LEFT JOIN staff_board p ON b.parent_id=p.id WHERE (b.kind IN ('lesson','chat','job') OR $2) AND (b.completed_at IS NULL OR $2 OR $3 OR b.actor=$1) ORDER BY b.created_at DESC`,
        [req.user.id, manage, train],
      ),
    });
  });
  r.post('/board', async (req, res) => {
    const x = z
      .discriminatedUnion('action', [
        z.object({
          action: z.literal('new'),
          kind: kinds,
          title: label,
          body: z.string().trim().min(1).max(3000),
          due: date.nullable(),
          parent: id.nullable(),
        }),
        z.object({
          action: z.literal('done'),
          kind: kinds,
          id,
          version: z.number(),
          reason: label,
        }),
        z.object({ action: z.literal('read'), kind: z.literal('lesson'), id }),
      ])
      .parse(req.body);
    res.json(
      await command(
        db,
        req,
        x.action === 'read' ? 'shift.own' : permission(x.kind),
        'board.' + x.action,
        x,
        async (tx) => {
          if (x.action === 'read') {
            await tx.query(
              "INSERT INTO lesson_reads(entry,reader) SELECT id,$1 FROM staff_board WHERE id=$2 AND kind='lesson' AND completed_at IS NULL ON CONFLICT DO NOTHING",
              [req.user.id, x.id],
            );
            return;
          }
          if (x.action === 'done') {
            changed(
              (
                await tx.query(
                  "UPDATE staff_board SET completed_at=now(),completed_by=$1,resolution=$2,version=version+1 WHERE id=$3 AND version=$4 AND kind=$5 AND completed_at IS NULL AND (kind<>'chat' OR actor=$1) RETURNING id",
                  [req.user.id, x.reason, x.id, x.version, x.kind],
                )
              )[0],
            );
            return;
          }
          if (
            x.kind === 'maintenance' &&
            (!x.parent ||
              !(
                await tx.query(
                  "SELECT 1 FROM staff_board WHERE id=$1 AND kind='equipment' AND completed_at IS NULL FOR UPDATE",
                  [x.parent],
                )
              ).length)
          )
            fail('Chọn thiết bị đang hoạt động.');
          if (['maintenance', 'clean'].includes(x.kind) && !x.due) fail('Cần chọn ngày thực hiện.');
          await tx.query(
            'INSERT INTO staff_board(kind,title,body,due,parent_id,actor) VALUES($1,$2,$3,$4,$5,$6)',
            [
              x.kind,
              x.title,
              x.body,
              x.due,
              x.kind === 'maintenance' ? x.parent : null,
              req.user.id,
            ],
          );
        },
      ),
    );
  });
  r.post('/season', async (req, res) => {
    const x = z.object({ dish: id, label, until: date }).parse(req.body);
    res.json(
      await command(db, req, 'menu.manage', 'season.publish', x, async (tx) => {
        await tx.query(
          'INSERT INTO seasonal_dishes VALUES($1,$2,$3,$4) ON CONFLICT(dish_id) DO UPDATE SET label=excluded.label,until_day=excluded.until_day,actor=excluded.actor',
          [x.dish, x.label, x.until, req.user.id],
        );
      }),
    );
  });
  return r;
}
