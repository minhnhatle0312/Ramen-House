import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { businessDate } from '../../shared/validation/common.js';

const range = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    method: z.enum(['cash', 'simulated']).default('cash'),
  })
  .refine(
    (d) => d.from <= d.to && Date.parse(d.to) - Date.parse(d.from) <= 365 * 86400000,
    'Chọn từ 1 đến 366 ngày liên tiếp.',
  );

export async function overview(db: Database, query: unknown) {
  const { from, to, method } = range.parse(query);
  const period = [from, to],
    sales = [from, to, method === 'simulated'];
  const today = businessDate();
  const month = today.slice(0, 8) + '01';
  return db.transaction(async (tx) => {
    const daily = await tx.query(
      `WITH sales AS (
 SELECT business_date AS day,count(*)::int AS invoices,
 sum((snapshot->>'guestCount')::int) AS guests,sum(total) AS gross
 FROM invoices WHERE business_date BETWEEN $1::date AND $2::date AND is_simulated=$3
 GROUP BY business_date
 ), refunds AS (
 SELECT a.business_date AS day,sum(a.amount) AS refunded FROM invoice_adjustments a
 JOIN invoices i ON i.id=a.invoice_id WHERE a.business_date BETWEEN $1::date AND $2::date AND i.is_simulated=$3
 GROUP BY a.business_date
 )
 SELECT to_char(d,'YYYY-MM-DD') AS day,coalesce(s.invoices,0) AS invoices,
 coalesce(s.guests,0)::int AS guests,coalesce(s.gross,0)::float8 AS gross,coalesce(r.refunded,0)::float8 AS refunded
 FROM generate_series($1::date::timestamp,$2::date::timestamp,interval '1 day') d
 LEFT JOIN sales s ON s.day=d::date LEFT JOIN refunds r ON r.day=d::date ORDER BY d`,
      sales,
    );
    const [current] = await tx.query(
      `WITH movements AS (
 SELECT business_date AS day,total AS amount FROM invoices WHERE business_date BETWEEN $1 AND $2 AND NOT is_simulated
 UNION ALL SELECT a.business_date,-a.amount FROM invoice_adjustments a JOIN invoices i ON i.id=a.invoice_id
 WHERE a.business_date BETWEEN $1 AND $2 AND NOT i.is_simulated
 )
 SELECT coalesce(sum(amount) FILTER(WHERE day=$2),0)::float8 AS today,coalesce(sum(amount),0)::float8 AS month,
 (SELECT count(*)::int FROM dining_tables WHERE status<>'inactive') AS capacity,
 (SELECT count(*)::int FROM session_tables WHERE detached_at IS NULL) AS occupied,
 (SELECT count(*)::int FROM kitchen_tasks WHERE state='cooking') AS cooking,
 (SELECT count(*)::int FROM kitchen_tasks WHERE state='ready') AS ready,
 (SELECT count(*)::int FROM service_requests WHERE status IN ('waiting','working')) AS requests
 FROM movements`,
      [month, today],
    );
    const [methods] = await tx.query(
      `SELECT count(*) FILTER(WHERE NOT is_simulated)::int AS cash,
 count(*) FILTER(WHERE is_simulated)::int AS simulated FROM invoices WHERE business_date BETWEEN $1 AND $2`,
      period,
    );
    // Count one row per billed portion. Category follows the current catalog for older invoices.
    const items = await tx.query(
      `SELECT l.name_snapshot AS name,c.name AS category,(l.base_price+l.option_price)::float8 AS price,
 count(*)::int AS quantity FROM invoices i JOIN order_batches b ON b.session_id=i.session_id
 JOIN order_lines l ON l.batch_id=b.id JOIN kitchen_tasks k ON k.line_id=l.id
 JOIN dishes d ON d.id=l.dish_id JOIN categories c ON c.id=d.category_id
 WHERE i.business_date BETWEEN $1 AND $2 AND i.is_simulated=$3 AND k.state='served'
 GROUP BY l.name_snapshot,c.name,l.base_price+l.option_price ORDER BY quantity DESC,l.name_snapshot`,
      sales,
    );
    const [bookings] = await tx.query(
      `SELECT count(*)::int AS booked,
 count(*) FILTER(WHERE r.status IN ('confirmed','arrived','no_show'))::int AS confirmed,
 count(*) FILTER(WHERE r.status='arrived')::int AS arrived,
 count(*) FILTER(WHERE r.status='no_show')::int AS absent,
 count(*) FILTER(WHERE r.status='arrived' AND s.status='closed')::int AS completed
 FROM reservations r LEFT JOIN dining_sessions s ON s.reservation_id=r.id
 WHERE (r.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2`,
      period,
    );
    const traffic = await tx.query(
      `SELECT extract(isodow FROM local_start)::int AS weekday,extract(hour FROM local_start)::int AS hour,
 sum(guest_count)::int AS guests FROM (SELECT opened_at AT TIME ZONE 'Asia/Ho_Chi_Minh' AS local_start,guest_count
 FROM dining_sessions WHERE status<>'merged') visits WHERE local_start::date BETWEEN $1 AND $2 GROUP BY 1,2`,
      period,
    );
    const [speed] = await tx.query(
      `SELECT count(*)::int AS served,
 avg(extract(epoch FROM k.served_at-b.submitted_at)/60)::float8 AS minutes,
 avg(extract(epoch FROM k.claimed_at-b.submitted_at)/60)::float8 AS waiting,
 avg(extract(epoch FROM k.ready_at-k.claimed_at)/60)::float8 AS preparing,
 avg(extract(epoch FROM k.served_at-k.ready_at)/60)::float8 AS carrying,
 count(*) FILTER(WHERE k.ready_at<=b.submitted_at+k.target_minutes*interval '1 minute')::int AS ontime,
 count(*) FILTER(WHERE k.served_at<=k.ready_at+interval '5 minutes')::int AS prompt,
 count(*) FILTER(WHERE k.remake_count=0)::int AS first_try
 FROM kitchen_tasks k JOIN order_lines l ON l.id=k.line_id JOIN order_batches b ON b.id=l.batch_id
 WHERE k.state='served' AND (k.served_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2`,
      period,
    );
    const stock =
      await tx.query(`SELECT id,name,unit,(on_hand-held)::float8 AS available,warning_threshold::float8 AS threshold
 FROM ingredients WHERE on_hand-held<=warning_threshold ORDER BY on_hand-held,name`);
    const usage = await tx.query(
      `SELECT i.id,i.name,i.unit,(-sum(m.on_hand_delta))::float8 AS quantity FROM stock_movements m
 JOIN ingredients i ON i.id=m.ingredient_id WHERE m.kind='cook'
 AND (m.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2
 GROUP BY i.id,i.name,i.unit ORDER BY i.name`,
      period,
    );
    const heat = await tx.query(
      `SELECT a.name AS area,t.code,t.id,count(distinct st.session_id)::int AS visits FROM dining_tables t JOIN areas a ON a.id=t.area_id LEFT JOIN session_tables st ON st.table_id=t.id AND (st.attached_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 GROUP BY a.name,t.code,t.id ORDER BY a.name,t.code`,
      period,
    );
    const events = await tx.query(
      `SELECT e.id,e.created_at,e.action,l.name_snapshot AS dish,l.table_snapshot AS room FROM kitchen_events e JOIN kitchen_tasks k ON e.task_id=k.id JOIN order_lines l ON l.id=k.line_id WHERE (e.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date BETWEEN $1 AND $2 ORDER BY e.created_at DESC,e.id LIMIT 20`,
      period,
    );
    return {
      heat,
      events,
      from,
      to,
      method,
      today,
      asOf: new Date(),
      daily,
      current,
      methods,
      items,
      bookings,
      traffic,
      speed,
      stock,
      usage,
    };
  });
}
