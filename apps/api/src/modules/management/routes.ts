import { Router } from 'express';
import { z } from 'zod';
import { roles, permissions } from '@nhatlee/contracts';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { businessDate } from '../../shared/validation/common.js';
import { command, amount, label, note, changed, fail } from './common.js';
const id = z.uuid(),
  version = amount,
  work = { id, version };
const jobs = z.discriminatedUnion('action', [
  z.object({ action: z.literal('profile'), ...work, phone: note, position: label, hourly: amount }),
  z.object({
    action: z.literal('access'),
    ...work,
    roles: z.array(z.enum(roles)).max(7),
    overrides: z.record(z.string(), z.boolean()),
  }),
  z.object({
    action: z.literal('schedule'),
    user: id.nullable(),
    job: label,
    starts: z.iso.datetime(),
    ends: z.iso.datetime(),
  }),
  z.object({ action: z.literal('leave'), ...work, substitute: id.nullable(), reason: label }),
  z.object({ action: z.literal('decide'), id, approve: z.boolean() }),
  z.object({ action: z.literal('payroll'), ...work, bonus: amount, advance: amount }),
  z.object({ action: z.enum(['claim', 'in', 'out']), ...work }),
]);
function range(query: unknown) {
  const { from, to } = z
    .object({
      from: z.iso.date().default(businessDate()),
      to: z.iso.date().default(businessDate()),
    })
    .parse(query);
  const days = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
  if (days < 1 || days > 366) fail('Chọn từ 1 đến 366 ngày.', 422);
  return { from, to, days };
}
export function peopleRoutes(db: Database) {
  const r = Router();
  r.get('/', requirePermission('shift.own'), async (req, res) => {
    const { from, to } = range(req.query),
      manage = req.user.permissions.includes('people.manage'),
      admin = req.user.permissions.includes('users.manage'),
      uid = req.user.id;
    const staff = await db.query(
      `SELECT u.id,u.display_name,u.role_code,coalesce(p.version,0) AS version,
 CASE WHEN $1 OR u.id=$2 THEN p.phone END AS phone,p.position_name,CASE WHEN $1 OR u.id=$2 THEN p.hourly END AS hourly,
 CASE WHEN $3 THEN ARRAY(SELECT role_code FROM additional_roles WHERE user_id=u.id) END AS roles,
 CASE WHEN $3 THEN (SELECT jsonb_object_agg(permission_code,allowed) FROM staff_access WHERE user_id=u.id) END AS overrides,
 CASE WHEN $3 THEN ARRAY(SELECT permission_code FROM effective_permissions WHERE user_id=u.id) END AS effective
 FROM users u LEFT JOIN staff_profiles p ON p.user_id=u.id WHERE u.status='active' ORDER BY display_name`,
      [manage, uid, admin],
    );
    const roster = await db.query(
      `SELECT w.*,u.display_name,round(extract(epoch from (checked_out-checked_in))/3600,2) AS hours,
 round(extract(epoch from (checked_out-checked_in))/3600*w.hourly)+bonus-advance AS due FROM work_roster w LEFT JOIN users u ON w.user_id=u.id
 WHERE ($1 OR w.user_id=$2 OR w.user_id IS NULL) AND ((starts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $3 AND $4 OR (w.user_id=$2 AND checked_in IS NOT NULL AND checked_out IS NULL)) ORDER BY starts`,
      [manage, uid, from, to],
    );
    const requests = await db.query(
      `SELECT r.*,w.starts,u.display_name,b.display_name AS replacement FROM roster_requests r JOIN work_roster w ON w.id=r.work_id JOIN users u ON u.id=r.requested_by LEFT JOIN users b ON b.id=r.substitute WHERE $1 OR r.requested_by=$2 ORDER BY r.created_at DESC LIMIT 200`,
      [manage, uid],
    );
    res.json({
      staff,
      roster,
      requests,
      manage,
      admin,
      uid,
      permissions: admin ? await db.query('SELECT * FROM permissions ORDER BY code') : [],
    });
  });
  r.post('/', async (req, res) => {
    const x = jobs.parse(req.body),
      uid = req.user.id;
    res.json(
      await command(
        db,
        req,
        x.action === 'access'
          ? 'users.manage'
          : ['claim', 'in', 'out', 'leave'].includes(x.action)
            ? 'shift.own'
            : 'people.manage',
        'people.' + x.action,
        x,
        async (tx) => {
          if (x.action === 'profile' || x.action === 'access') {
            await tx.query(
              'INSERT INTO staff_profiles(user_id,version) VALUES($1,0) ON CONFLICT DO NOTHING',
              [x.id],
            );
            if (x.action === 'profile') {
              changed(
                (
                  await tx.query(
                    'UPDATE staff_profiles SET phone=$1,position_name=$2,hourly=$3,version=version+1 WHERE user_id=$4 AND version=$5 RETURNING user_id',
                    [x.phone, x.position, x.hourly, x.id, x.version],
                  )
                )[0],
              );
              return;
            }
            if (
              uid === x.id ||
              x.roles.includes('admin') ||
              !(
                await tx.query(
                  "SELECT id FROM users WHERE id=$1 AND role_code<>'admin' FOR UPDATE",
                  [x.id],
                )
              ).length
            )
              fail('Không thể sửa quyền tài khoản này.', 403);
            changed(
              (
                await tx.query(
                  'UPDATE staff_profiles SET version=version+1 WHERE user_id=$1 AND version=$2 RETURNING user_id',
                  [x.id, x.version],
                )
              )[0],
            );
            await tx.query('DELETE FROM additional_roles WHERE user_id=$1', [x.id]);
            await tx.query('DELETE FROM staff_access WHERE user_id=$1', [x.id]);
            for (const role of new Set(x.roles))
              await tx.query('INSERT INTO additional_roles VALUES($1,$2)', [x.id, role]);
            for (const [code, allow] of Object.entries(x.overrides)) {
              if (
                !permissions.some((p) => p === code) ||
                ['users.manage', 'shift.own'].includes(code)
              )
                fail('Quyền không hợp lệ.');
              await tx.query('INSERT INTO staff_access VALUES($1,$2,$3)', [x.id, code, allow]);
            }
            await tx.query('DELETE FROM auth_sessions WHERE user_id=$1', [x.id]);
            return;
          }
          await tx.query('LOCK TABLE work_roster IN SHARE ROW EXCLUSIVE MODE');
          async function available(user: string | null, start: unknown, end: unknown) {
            if (
              user &&
              !(
                await tx.query(
                  `SELECT 1 FROM users WHERE id=$1 AND status='active' AND NOT EXISTS(SELECT 1 FROM work_roster WHERE user_id=$1 AND starts<$3 AND ends>$2)`,
                  [user, start, end],
                )
              ).length
            )
              fail('Nhân viên trùng lịch hoặc bị khóa.');
          }
          if (x.action === 'schedule') {
            const duration = Date.parse(x.ends) - Date.parse(x.starts);
            if (duration <= 0 || duration > 86400000 || Date.parse(x.ends) <= Date.now())
              fail('Ca phải còn hiệu lực và dài tối đa 24 giờ.');
            await available(x.user, x.starts, x.ends);
            await tx.query('INSERT INTO work_roster(user_id,job,starts,ends) VALUES($1,$2,$3,$4)', [
              x.user,
              x.job,
              x.starts,
              x.ends,
            ]);
            return;
          }
          if (x.action === 'decide') {
            const [a] = await tx.query(
              `SELECT r.*,w.starts,w.ends FROM roster_requests r JOIN work_roster w ON r.work_id=w.id WHERE r.id=$1 AND r.status='pending' AND r.requested_by<>$2 AND w.user_id=r.requested_by FOR UPDATE`,
              [x.id, uid],
            );
            if (!a) fail('Đơn đã xử lý hoặc cần người khác duyệt.');
            if (x.approve) {
              await available(a.substitute as string | null, a.starts, a.ends);
              changed(
                (
                  await tx.query(
                    'UPDATE work_roster SET user_id=$1,version=version+1 WHERE id=$2 AND checked_in IS NULL AND ends>now() RETURNING id',
                    [a.substitute, a.work_id],
                  )
                )[0],
              );
            }
            await tx.query('UPDATE roster_requests SET decided_by=$1,status=$2 WHERE id=$3', [
              uid,
              x.approve ? 'approved' : 'rejected',
              x.id,
            ]);
            return;
          }
          const [w] = await tx.query(
            'SELECT * FROM work_roster WHERE id=$1 AND version=$2 AND (ends>now() OR $3) FOR UPDATE',
            [x.id, x.version, ['out', 'payroll'].includes(x.action)],
          );
          if (!w) fail('Ca đã thay đổi hoặc đã kết thúc.');
          if (x.action === 'claim' && !w.user_id) {
            await available(uid, w.starts, w.ends);
            await tx.query('UPDATE work_roster SET user_id=$1,version=version+1 WHERE id=$2', [
              uid,
              x.id,
            ]);
            return;
          }
          if (x.action === 'payroll' && w.checked_out) {
            await tx.query(
              'UPDATE work_roster SET bonus=$1,advance=$2,version=version+1 WHERE id=$3',
              [x.bonus, x.advance, x.id],
            );
            return;
          }
          if (w.user_id !== uid) fail('Bạn không phụ trách ca này.', 403);
          if (x.action === 'leave' && !w.checked_in && x.substitute !== uid) {
            await tx.query(
              'INSERT INTO roster_requests(work_id,requested_by,substitute,reason) VALUES($1,$2,$3,$4)',
              [x.id, uid, x.substitute, x.reason],
            );
            return;
          }
          if (x.action === 'in' && !w.checked_in) {
            changed(
              (
                await tx.query(
                  "UPDATE work_roster SET checked_in=now(),hourly=coalesce((SELECT hourly FROM staff_profiles WHERE user_id=$1),0),version=version+1 WHERE id=$2 AND starts<=now()+interval '15 minutes' RETURNING id",
                  [uid, x.id],
                )
              )[0],
            );
            await tx.query(
              "UPDATE roster_requests SET status='rejected' WHERE work_id=$1 AND status='pending'",
              [x.id],
            );
            return;
          }
          if (x.action === 'out' && w.checked_in && !w.checked_out) {
            await tx.query(
              'UPDATE work_roster SET checked_out=now(),version=version+1 WHERE id=$1',
              [x.id],
            );
            return;
          }
          fail('Không thể thực hiện với ca này.');
        },
        x.action === 'access' || x.action === 'payroll' || x.action === 'profile',
      ),
    );
  });
  return r;
}
export function analysisRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('reports.read'));
  r.post('/', async (req, res) => {
    const x = z
      .object({ day: z.iso.date(), category: label, amount: amount.min(1), notes: note })
      .parse(req.body);
    res.json(
      await command(
        db,
        req,
        'reports.read',
        'expense.add',
        x,
        async (tx) => {
          await tx.query(
            'INSERT INTO operating_expenses(day,category,amount,notes,actor_id) VALUES($1,$2,$3,$4,$5)',
            [x.day, x.category, x.amount, x.notes, req.user.id],
          );
        },
        true,
      ),
    );
  });
  r.get('/', async (req, res) => {
    const { from, to, days } = range(req.query),
      period = [from, to];
    const daily = await db.query(
      `WITH dates AS (SELECT $2::date-g AS day FROM generate_series(0,$3::int*2-1) g),
 sales AS (SELECT business_date AS day,sum(total) AS cash,count(*) AS bills,count(customer_id) AS visits FROM invoices WHERE NOT is_simulated AND business_date BETWEEN $1::date-$3::int AND $2 GROUP BY 1),
 refunds AS (SELECT a.business_date AS day,sum(amount) AS refunds FROM invoice_adjustments a JOIN invoices i ON a.invoice_id=i.id WHERE NOT i.is_simulated GROUP BY 1),
 gifts AS (SELECT (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,-sum(amount) AS gift FROM gift_transactions GROUP BY 1),
 costs AS (SELECT (m.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day,round(sum(b.quantity*b.unit_price)) AS cost,count(*) FILTER(WHERE b.unit_price IS NULL) AS missing FROM stock_movements m LEFT JOIN batch_usage b ON b.movement_id=m.id WHERE m.kind='cook' AND m.on_hand_delta<0 GROUP BY 1),
 expenses AS (SELECT day,sum(amount) AS expense FROM operating_expenses GROUP BY day)
 SELECT day::text,coalesce(cash,0) AS cash,coalesce(gift,0) AS gift,coalesce(refunds,0) AS refunds,coalesce(bills,0) AS bills,coalesce(visits,0) AS visits,coalesce(cost,0) AS cost,coalesce(missing,0) AS missing,coalesce(expense,0) AS expense FROM dates LEFT JOIN sales USING(day) LEFT JOIN refunds USING(day) LEFT JOIN gifts USING(day) LEFT JOIN costs USING(day) LEFT JOIN expenses USING(day) ORDER BY dates.day DESC`,
      [...period, days],
    );
    const recipes = await db.query(
      `WITH prices AS (SELECT ingredient_id,sum(unit_price*remaining)/nullif(sum(remaining),0) AS price FROM inventory_batches WHERE remaining>0 AND (expires IS NULL OR expires>=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) GROUP BY ingredient_id HAVING bool_and(unit_price IS NOT NULL)),
 sold AS (SELECT l.dish_id,count(*) AS portions,sum(l.base_price+l.option_price) AS gross FROM invoices i JOIN order_batches b ON b.session_id=i.session_id JOIN order_lines l ON l.batch_id=b.id JOIN kitchen_tasks k ON k.line_id=l.id WHERE i.business_date BETWEEN $1 AND $2 AND NOT i.is_simulated AND k.state='served' GROUP BY 1)
 SELECT d.name,d.price,coalesce(s.portions,0) AS portions,coalesce(s.gross,0) AS gross,
 CASE WHEN bool_and(p.price IS NOT NULL) THEN round(sum(l.quantity*p.price)) END AS cost
 FROM dishes d LEFT JOIN sold s ON s.dish_id=d.id LEFT JOIN recipe_versions v ON v.dish_id=d.id AND v.active LEFT JOIN recipe_lines l ON l.recipe_id=v.id LEFT JOIN prices p ON p.ingredient_id=l.ingredient_id GROUP BY d.id,s.portions,s.gross ORDER BY portions DESC,d.name`,
      period,
    );
    const staff = await db.query(
      `SELECT u.display_name,k.action,count(*) AS events FROM kitchen_events k JOIN users u ON u.id=k.actor_id WHERE (k.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY u.id,k.action UNION ALL SELECT u.display_name,'payment',count(*) FROM payments p JOIN users u ON p.confirmed_by=u.id WHERE NOT p.method='simulated_qr' AND p.business_date BETWEEN $1 AND $2 GROUP BY u.id ORDER BY 1,2`,
      period,
    );
    const customers = await db.query(
      `SELECT count(*) AS members,count(*) FILTER(WHERE n>1) AS returning_members,round(avg(spent)) AS average FROM (SELECT customer_id,count(*) AS n,sum(total) AS spent FROM invoices WHERE NOT is_simulated AND customer_id IS NOT NULL AND business_date BETWEEN $1 AND $2 GROUP BY customer_id) a`,
      period,
    );
    const vouchers = await db.query(
      `SELECT v.code,count(*) AS uses,sum(v.amount) AS discount FROM voucher_uses v JOIN invoices i ON i.id=v.invoice_id WHERE NOT v.voided AND i.business_date BETWEEN $1 AND $2 GROUP BY 1 ORDER BY 2 DESC`,
      period,
    );
    const performance = await db.query(
      `WITH activity AS (
 SELECT submitted_by AS uid,count(*) AS orders,count(DISTINCT session_id) AS tables FROM order_batches WHERE (submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY 1),
 response AS (SELECT claimed_by AS uid,round(avg(extract(epoch FROM claimed_at-created_at))) AS seconds FROM service_requests WHERE (claimed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY 1),
 prep AS (SELECT assignee_id AS uid,round(avg(extract(epoch FROM ready_at-claimed_at))/60,1) AS minutes,count(*) FILTER(WHERE state='cancelled') AS cancelled,count(*) AS tasks,sum(remake_count) AS remakes FROM kitchen_tasks WHERE (claimed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY 1),
 till AS (SELECT confirmed_by AS uid,sum(amount) AS gross FROM payments WHERE method='cash' AND business_date BETWEEN $1 AND $2 GROUP BY 1)
, worked AS (SELECT user_id AS uid,count(*) AS completed FROM work_roster WHERE checked_out IS NOT NULL AND (starts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY 1),
 ratings AS (SELECT s.responsible_user_id AS uid,count(*) AS reviews,round(avg(r.rating),2) AS rating FROM reviews r JOIN review_invites v ON v.id=r.invite_id JOIN dining_sessions s ON s.id=v.session_id WHERE (r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY 1)
 SELECT u.display_name,a.orders,a.tables,r.seconds,p.minutes,p.remakes,w.completed,f.reviews,f.rating,round(100.0*p.cancelled/p.tasks,1) AS cancelled,t.gross FROM users u LEFT JOIN activity a ON a.uid=u.id LEFT JOIN response r ON r.uid=u.id LEFT JOIN prep p ON p.uid=u.id LEFT JOIN till t ON t.uid=u.id LEFT JOIN worked w ON w.uid=u.id LEFT JOIN ratings f ON f.uid=u.id WHERE coalesce(a.uid,r.uid,p.uid,t.uid,w.uid,f.uid) IS NOT NULL ORDER BY u.display_name`,
      period,
    );
    const areas = await db.query(
      `WITH sessions AS (SELECT i.id,i.total,s.opened_at,s.closed_at,coalesce((SELECT string_agg(DISTINCT t->>'area_name',', ') FROM jsonb_array_elements(i.snapshot->'tables') t),'Khác') AS area FROM invoices i JOIN dining_sessions s ON s.id=i.session_id WHERE NOT i.is_simulated AND i.business_date BETWEEN $1 AND $2)
 SELECT area,count(*) AS turns,sum(total) AS gross,round(avg(extract(epoch FROM closed_at-opened_at))/60,1) AS minutes FROM sessions GROUP BY area ORDER BY gross DESC`,
      period,
    );
    const hours = await db.query(
      `SELECT extract(hour FROM opened_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS hour,count(*) AS turns,sum(guest_count) AS guests FROM dining_sessions WHERE (opened_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 AND status<>'merged' GROUP BY 1 ORDER BY guests DESC`,
      period,
    );
    const losses = await db.query(
      `SELECT i.name,i.unit,-sum(on_hand_delta) AS lost FROM stock_movements m JOIN ingredients i ON i.id=m.ingredient_id WHERE (m.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 AND m.kind IN ('waste','batch_count','stocktake') AND m.on_hand_delta<0 GROUP BY i.id ORDER BY lost DESC`,
      period,
    );
    const suppliers = await db.query(
      `SELECT s.name,round(sum((l.quantity-l.returned)*l.unit_price)) AS purchases FROM suppliers s JOIN purchase_orders p ON s.id=p.supplier_id JOIN purchase_lines l ON l.purchase_id=p.id WHERE (p.received_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY s.id ORDER BY purchases DESC`,
      period,
    );
    const feedback = await db.query(
      `SELECT rating,count(*) AS reviews FROM reviews WHERE (created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY rating ORDER BY rating`,
      period,
    );
    res.json({
      areas,
      hours,
      losses,
      suppliers,
      feedback,
      performance,
      days,
      daily,
      recipes,
      staff,
      customers,
      vouchers,
      expenses: await db.query(
        'SELECT day::text,category,amount,notes FROM operating_expenses WHERE day BETWEEN $1 AND $2 ORDER BY day DESC',
        period,
      ),
    });
  });
  return r;
}
