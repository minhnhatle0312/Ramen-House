import { createDatabase } from '../../apps/api/src/shared/transactions/database.js';
import { migrate } from '../../apps/api/database/migrations.js';
import { seed } from '../../apps/api/database/seeds/seed.js';
import { seedRestaurant } from '../../apps/api/database/seeds/restaurant.js';
import { createApp } from '../../apps/api/src/app.js';

// Deliberately in memory: browser writes must never touch the user's local database.
const db = await createDatabase({ driver: 'pglite' });
await migrate(db);
await seed(db, { admin: 'Browser-admin-test-123', service: 'Browser-service-test-123', kitchen: 'Browser-kitchen-test-123' });
await seedRestaurant(db);
await db.query('UPDATE users SET must_change_password=false');
const server = createApp(db, { origin: 'http://localhost:4101' }).listen(4101, '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {
  server.close(() => { void db.close().finally(() => process.exit(0)); });
});
