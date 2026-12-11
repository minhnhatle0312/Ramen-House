import { createApp } from './app.js';
import { createDatabase } from './shared/transactions/database.js';
import { env } from './config/env.js';

const db = await createDatabase();
try {
  await db.query('SELECT name FROM schema_migrations LIMIT 1');
} catch {
  await db.close();
  throw new Error('Chưa khởi tạo dữ liệu. Chạy npm run db:migrate và npm run db:seed trước.');
}
const server = createApp(db).listen(env.PORT, env.HOST, () =>
  console.log(`NhatLee API: http://${env.HOST}:${env.PORT} · ${env.DATABASE_DRIVER}`),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    server.close(() => {
      void db.close().then(() => process.exit(0));
    });
  });
