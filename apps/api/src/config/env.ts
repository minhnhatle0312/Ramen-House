import path from 'node:path';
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
config({ path: path.join(projectRoot, '.env'), quiet: true });
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_DRIVER: z.enum(['postgres', 'pglite']).default('pglite'),
  DATABASE_URL: z.string().optional(),
  PGLITE_DATA_DIR: z.string().default('.data/pglite'),
  SESSION_HOURS: z.coerce.number().min(1).max(72).default(12),
});
export const env = schema.parse(process.env);
if (
  env.NODE_ENV === 'production' &&
  (env.DATABASE_DRIVER !== 'postgres' || !env.APP_ORIGIN.startsWith('https://'))
) {
  throw new Error('Production yêu cầu PostgreSQL và APP_ORIGIN HTTPS.');
}
