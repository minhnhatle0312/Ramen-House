import path from 'node:path';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { config } from 'dotenv';
import { z } from 'zod';

function findRoot() {
  let directory = process.cwd();
  while (true) {
    const file = path.join(directory, 'package.json');
    if (existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).name === 'nhatlee-ramen-house')
      return directory;
    const parent = path.dirname(directory);
    if (parent === directory) throw new Error('Hãy chạy ứng dụng bên trong thư mục dự án.');
    directory = parent;
  }
}
export const projectRoot = findRoot();
const site = process.env.NHATLEE_BRANCH;
const runtime = process.env.NODE_ENV;
if (site && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(site)) throw Error('Mã cơ sở không hợp lệ.');
const loaded = config({
  path: path.join(projectRoot, site ? '.env.branch-' + site : '.env'),
  quiet: true,
  override: !!site,
});
if (site) {
  const settings = loaded.parsed;
  if (runtime === 'production' && settings?.NODE_ENV !== 'production')
    throw Error('Không thể hạ môi trường production bằng tệp cơ sở.');
  if (
    !settings?.BRANCH_NAME ||
    !settings.APP_ORIGIN ||
    !settings.PORT ||
    !settings.MFA_KEY ||
    !settings.DATABASE_DRIVER
  )
    throw Error(
      'Cần tệp cấu hình riêng cho cơ sở với tên, nguồn web, cổng, khóa và cơ sở dữ liệu.',
    );
  if (settings.DATABASE_DRIVER === 'postgres' && !settings.DATABASE_URL)
    throw Error('Thiếu kết nối PostgreSQL riêng.');
  if (settings.DATABASE_DRIVER === 'pglite') process.env.PGLITE_DATA_DIR = '.data/branches/' + site;
  process.env.BRANCH_REPORTS = settings.BRANCH_REPORTS ?? '[]';
  process.env.BRANCH_LINKS = settings.BRANCH_LINKS ?? '[]';
  process.env.KITCHEN_PUBLIC_CONSENT = settings.KITCHEN_PUBLIC_CONSENT ?? 'no';
  process.env.KITCHEN_VIDEO_PATH = settings.KITCHEN_VIDEO_PATH ?? '';
}
if (process.env.RENDER === 'true' && runtime === 'production' && !site) {
  if (!process.env.APP_ORIGIN && process.env.RENDER_EXTERNAL_URL)
    process.env.APP_ORIGIN = new URL(process.env.RENDER_EXTERNAL_URL).origin;
  if (!process.env.MFA_KEY && process.env.MFA_SECRET && process.env.MFA_SECRET.length >= 32)
    process.env.MFA_KEY = createHash('sha256').update(process.env.MFA_SECRET).digest('base64');
  if (process.env.RENDER_INTERNAL_DB) {
    const url = new URL(process.env.RENDER_INTERNAL_DB);
    // Render's private Postgres endpoints use self-signed certificates.
    if (!/^dpg-[a-z0-9-]+$/.test(url.hostname))
      throw Error('Cần hostname PostgreSQL nội bộ Render.');
    url.searchParams.set('sslmode', 'require');
    url.searchParams.set('uselibpqcompat', 'true');
    process.env.DATABASE_URL = url.href;
  }
}
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z
    .string()
    .min(1)
    .default(process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_DRIVER: z.enum(['postgres', 'pglite']).default('pglite'),
  DATABASE_URL: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default('.data/pglite'),
  SESSION_HOURS: z.coerce.number().min(1).max(72).default(12),
});
export const env = schema.parse(process.env);
if (env.NODE_ENV === 'production') {
  const origin = new URL(env.APP_ORIGIN);
  if (origin.protocol !== 'https:' || origin.origin !== env.APP_ORIGIN)
    throw Error('APP_ORIGIN phải là origin HTTPS chính xác, không có đường dẫn hoặc dấu / cuối.');
  if (env.DATABASE_DRIVER !== 'postgres' || !env.DATABASE_URL || !URL.canParse(env.DATABASE_URL))
    throw Error('Production yêu cầu DATABASE_DRIVER=postgres và DATABASE_URL hợp lệ.');
  const db = new URL(env.DATABASE_URL);
  if (
    !['postgres:', 'postgresql:'].includes(db.protocol) ||
    !db.hostname ||
    db.pathname.length < 2 ||
    !['require', 'verify-full'].includes(db.searchParams.get('sslmode') ?? '')
  )
    throw Error('Cần URL PostgreSQL có tên database và sslmode=require hoặc verify-full.');
  const key = process.env.MFA_KEY ?? '';
  const bytes = Buffer.from(key, 'base64');
  if (bytes.length !== 32 || bytes.toString('base64') !== key)
    throw Error('Production yêu cầu MFA_KEY gồm 32 byte mã hóa base64.');
}
