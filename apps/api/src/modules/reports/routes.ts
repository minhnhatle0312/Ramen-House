import { Router } from 'express';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { requirePermission } from '../../shared/authorization/auth.js';
import { businessDate } from '../../shared/validation/common.js';
import { overview } from './overview.js';

export function reportRoutes(db: Database) {
  const r = Router();
  r.use(requirePermission('reports.read'));
  r.get('/overview', async (req, res) => res.json(await overview(db, req.query)));
  r.get('/', async (req, res) => {
    const dates = z
      .object({
        from: z.iso.date().default(businessDate()),
        to: z.iso.date().default(businessDate()),
      })
      .parse(req.query);
    const daily = await db.query(
      `WITH sales AS (
      SELECT business_date,count(*)::int AS invoice_count,sum(total) FILTER(WHERE NOT is_simulated) AS cash,sum(total) FILTER(WHERE is_simulated) AS simulated,
      sum((snapshot->>'guestCount')::integer) AS guests FROM invoices WHERE business_date BETWEEN $1 AND $2 GROUP BY business_date
    ), refunds AS (
      SELECT a.business_date,sum(a.amount) FILTER(WHERE NOT i.is_simulated) AS refund_cash,sum(a.amount) FILTER(WHERE i.is_simulated) AS refund_simulated
      FROM invoice_adjustments a JOIN invoices i ON i.id=a.invoice_id WHERE a.business_date BETWEEN $1 AND $2 GROUP BY a.business_date
    ) SELECT to_char(d,'YYYY-MM-DD') AS day,COALESCE(s.invoice_count,0) AS invoice_count,COALESCE(s.guests,0) AS guests,COALESCE(s.cash,0) AS cash,COALESCE(s.simulated,0) AS simulated,COALESCE(r.refund_cash,0) AS refund_cash,COALESCE(r.refund_simulated,0) AS refund_simulated FROM generate_series($1::date::timestamp,$2::date::timestamp,interval '1 day') d LEFT JOIN sales s ON s.business_date=d::date LEFT JOIN refunds r ON r.business_date=d::date ORDER BY day`,
      [dates.from, dates.to],
    );
    res.json({
      daily,
      operational: (
        await db.query(
          `SELECT (SELECT count(*) FROM dining_sessions WHERE status='open') AS open_sessions,(SELECT count(*) FROM kitchen_tasks WHERE state='ready') AS ready_portions,(SELECT count(*) FROM ingredients WHERE on_hand-held<=warning_threshold) AS low_ingredients`,
        )
      )[0],
    });
  });
  return r;
}
