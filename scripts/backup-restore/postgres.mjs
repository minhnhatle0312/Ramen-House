import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';

const [mode, archive] = process.argv.slice(2);
const { PGHOST, PGDATABASE, PGUSER, PGSSLMODE } = process.env;
if (!PGHOST || !PGUSER || !PGDATABASE || !/^[\w.-]+$/.test(PGDATABASE))
  throw Error('Cần PGHOST, PGUSER, PGDATABASE riêng cho PostgreSQL.');
if (
  !['localhost', '127.0.0.1', '::1'].includes(PGHOST) &&
  !['require', 'verify-full'].includes(PGSSLMODE)
)
  throw Error('Cần PGSSLMODE=require hoặc verify-full cho máy chủ từ xa.');

function run(program, ...args) {
  const result = spawnSync(program, ['--no-password', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (result.error || result.status !== 0)
    throw Error('Không hoàn tất ' + program + '. Kiểm tra PostgreSQL client và cấu hình kết nối.');
  return result.stdout.trim();
}
if (mode === 'backup') {
  const root = resolve('.data/backups');
  mkdirSync(root, { recursive: true, mode: 0o700 });
  const dir = mkdtempSync(join(root, 'pg-' + Date.now() + '-'));
  const file = join(dir, 'database.dump');
  run('pg_dump', '--format=custom', '--file', file, '--dbname', PGDATABASE);
  console.log('Đã lưu ' + file);
} else if (mode === 'restore') {
  if (
    !archive ||
    !statSync(archive).isFile() ||
    !PGDATABASE.startsWith('restore_') ||
    process.env.RESTORE_TARGET !== PGHOST + '/' + PGDATABASE
  )
    throw Error('Chọn tệp dump, database restore_* riêng và RESTORE_TARGET=host/database.');
  const empty = run(
    'psql',
    '-XAt',
    '--dbname',
    PGDATABASE,
    '-c',
    `SELECT NOT EXISTS (
    SELECT FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
    WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname <> 'information_schema'
  )`,
  );
  if (empty !== 't') throw Error('Đích phục hồi phải trống.');
  run(
    'pg_restore',
    '--single-transaction',
    '--no-owner',
    '--no-privileges',
    '--dbname',
    PGDATABASE,
    resolve(archive),
  );
  console.log('Đã phục hồi vào ' + PGDATABASE + '. Đối chiếu dữ liệu và phân quyền riêng.');
} else throw Error('Cần chọn backup hoặc restore.');
