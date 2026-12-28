import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { projectRoot } from '../src/config/env.js';
import type { Database } from '../src/shared/transactions/database.js';

const directory = path.join(projectRoot, 'apps/api/database/migrations');
const files = async () => (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort();
const digest = (sql: string) => createHash('sha256').update(sql).digest('hex');
function matches(sql: string, checksum: unknown) {
  const lf = sql.replaceAll('\r\n', '\n');
  return [digest(sql), digest(lf), digest(lf.replaceAll('\n', '\r\n'))].includes(String(checksum));
}
export async function requireMigrations(db: Database) {
  const applied = new Map(
    (await db.query('SELECT name,checksum FROM schema_migrations')).map((row) => [
      row.name,
      row.checksum,
    ]),
  );
  for (const name of await files()) {
    if (!matches(await readFile(path.join(directory, name), 'utf8'), applied.get(name)))
      throw Error('Thiếu hoặc sai checksum migration ' + name);
  }
}
export async function migrate(db: Database) {
  await db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  for (const name of await files()) {
    const sql = await readFile(path.join(directory, name), 'utf8');
    const checksum = digest(sql.replaceAll('\r\n', '\n'));
    await db.transaction(async (tx) => {
      await tx.exec('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');
      const [existing] = await tx.query('SELECT checksum FROM schema_migrations WHERE name=$1', [
        name,
      ]);
      if (existing) {
        if (!matches(sql, existing.checksum))
          throw new Error(`Migration ${name} đã thay đổi sau khi áp dụng. Hãy thêm migration mới.`);
        return;
      }
      await tx.exec(sql);
      await tx.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)', [
        name,
        checksum,
      ]);
    });
  }
}
