import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { projectRoot } from '../src/config/env.js';
import type { Database } from '../src/shared/transactions/database.js';

export async function migrate(db: Database) {
  await db.exec(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  const directory = path.join(projectRoot, 'apps/api/database/migrations');
  for (const name of (await readdir(directory)).filter((name) => name.endsWith('.sql')).sort()) {
    const sql = await readFile(path.join(directory, name), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    await db.transaction(async (tx) => {
      await tx.exec('LOCK TABLE schema_migrations IN EXCLUSIVE MODE');
      const [existing] = await tx.query('SELECT checksum FROM schema_migrations WHERE name=$1', [
        name,
      ]);
      if (existing) {
        if (existing.checksum !== checksum)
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
