import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { env, projectRoot } from '../../config/env.js';

export interface Sql {
  query<T extends Record<string, unknown> = Record<string, unknown>>(
    text: string,
    values?: unknown[],
  ): Promise<T[]>;
  exec(text: string): Promise<void>;
}
export interface Database extends Sql {
  transaction<T>(run: (tx: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export async function createDatabase(options?: {
  driver: 'pglite';
  dataDir?: string;
}): Promise<Database> {
  const driver = options?.driver ?? env.DATABASE_DRIVER;
  if (driver === 'pglite') {
    const dataDir = options ? options.dataDir : path.resolve(projectRoot, env.PGLITE_DATA_DIR);
    if (dataDir && !dataDir.startsWith('memory://'))
      await mkdir(path.dirname(path.resolve(dataDir)), { recursive: true });
    const db = await PGlite.create(dataDir);
    const wrap = (executor: Pick<PGlite, 'query' | 'exec'>): Sql => ({
      async query<T>(text: string, values: unknown[] = []) {
        return (await executor.query<T>(text, values)).rows;
      },
      async exec(text) {
        await executor.exec(text);
      },
    });
    return {
      ...wrap(db),
      transaction: (run) => db.transaction((tx) => run(wrap(tx))),
      close: () => db.close(),
    };
  }
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL chưa cấu hình.');
  const pool = new pg.Pool({ connectionString: env.DATABASE_URL, connectionTimeoutMillis: 15000 });
  pool.on('error', () => console.error('Kết nối PostgreSQL nhàn rỗi bị mất.'));
  const wrap = (executor: Pick<pg.Pool, 'query'>): Sql => ({
    async query<T extends Record<string, unknown>>(text: string, values: unknown[] = []) {
      return (await executor.query<T>(text, values)).rows;
    },
    async exec(text) {
      await executor.query(text);
    },
  });
  return {
    ...wrap(pool),
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const value = await run(wrap(client));
        await client.query('COMMIT');
        return value;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}
