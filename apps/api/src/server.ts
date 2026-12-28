import { requireMigrations } from '../database/migrations.js';
import { createApp } from './app.js';
import { createDatabase } from './shared/transactions/database.js';
import { env } from './config/env.js';
import { advanceQueue as processQueue } from './modules/reservations/seating.js';

const db = await createDatabase();
try {
  await requireMigrations(db);
} catch {
  await db.close();
  throw new Error('Kiểm tra kết nối, checksum và chạy migration trước khi khởi động.');
}
const server = createApp(db).listen(env.PORT, env.HOST, () =>
  console.log(`NhatLee API: http://${env.HOST}:${env.PORT} · ${env.DATABASE_DRIVER}`),
);
let processing = false;
const queueTimer = setInterval(async () => {
  if (processing) return;
  processing = true;
  try {
    await processQueue(db);
  } catch (error) {
    console.error(
      'Không thể cập nhật lượt chờ',
      error instanceof Error ? error.name : 'UnknownError',
    );
  } finally {
    processing = false;
  }
}, 15000);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    clearInterval(queueTimer);
    server.close(() => {
      void db.close().then(() => process.exit(0));
    });
    setTimeout(() => server.closeAllConnections(), 5000).unref();
  });
