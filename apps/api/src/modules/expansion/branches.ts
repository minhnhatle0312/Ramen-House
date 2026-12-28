import pg from 'pg';
import { z } from 'zod';
import type { Database } from '../../shared/transactions/database.js';
import { businessDate } from '../../shared/validation/common.js';
import { fail } from '../management/common.js';
const reports = z
  .array(
    z.object({ name: z.string().min(1), connection: z.string().regex(/^BRANCH_DB_[A-Z0-9_]+$/) }),
  )
  .max(12);
export async function branches(db: Database, query: unknown) {
  const { from, to } = z
    .object({
      from: z.iso.date().default(businessDate()),
      to: z.iso.date().default(businessDate()),
    })
    .parse(query);
  if (from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000)
    fail('Chọn tối đa 366 ngày.');
  const sql =
    'SELECT coalesce(sum(bills),0) AS bills,coalesce(sum(guests),0) AS guests,coalesce(sum(gross),0) AS gross,coalesce(sum(refunded),0) AS refunded,coalesce(sum(net),0) AS net FROM public.branch_daily WHERE day BETWEEN $1 AND $2';
  const local = process.env.BRANCH_NAME || 'NhatLee';
  const sources = reports.parse(JSON.parse(process.env.BRANCH_REPORTS || '[]'));
  if (
    new Set([local, ...sources.map((s) => s.name)]).size !== sources.length + 1 ||
    new Set(sources.map((s) => s.connection)).size !== sources.length
  )
    fail('Trùng cấu hình chi nhánh.');
  const rows = await Promise.all(
    sources.map(async (s) => {
      const url = process.env[s.connection];
      if (!url || url === process.env.DATABASE_URL)
        return { name: s.name, error: 'Kiểm tra cấu hình' };
      const client = new pg.Client({
        connectionString: url,
        connectionTimeoutMillis: 4000,
        statement_timeout: 5000,
        query_timeout: 6000,
      });
      try {
        await client.connect();
        await client.query('BEGIN READ ONLY');
        const r = await client.query(sql, [from, to]);
        await client.query('COMMIT');
        return { name: s.name, ...r.rows[0] };
      } catch {
        return { name: s.name, error: 'Không lấy được báo cáo' };
      } finally {
        await client.end().catch(() => {});
      }
    }),
  );
  return { rows: [{ name: local, ...(await db.query(sql, [from, to]))[0] }, ...rows], from, to };
}
