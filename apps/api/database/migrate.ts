import { createDatabase } from '../src/shared/transactions/database.js';
import { migrate } from './migrations.js';
const db = await createDatabase();
try {
  await migrate(db);
  console.log('Migration hoàn tất.');
} finally {
  await db.close();
}
