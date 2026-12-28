import { insertWashoku } from './catalog.js';
import { createDatabase } from '../../src/shared/transactions/database.js';
import { env } from '../../src/config/env.js';

if (env.DATABASE_DRIVER !== 'pglite' || process.env.NODE_ENV === 'production')
  throw Error('Chỉ dùng cho PGlite local');
const db = await createDatabase();
try {
  await db.transaction(insertWashoku);
} finally {
  await db.close();
}
