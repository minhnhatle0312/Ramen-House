import { randomUUID } from 'node:crypto';
import { env } from '../src/config/env.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { createDatabase } from '../src/shared/transactions/database.js';
import { migrate } from './migrations.js';
import { insertRestaurant } from './seeds/restaurant.js';
import { insertWashoku } from './seeds/catalog.js';

if (env.DATABASE_DRIVER !== 'postgres') throw Error('Cần PostgreSQL để phát hành.');
const db = await createDatabase();
try {
  await migrate(db);
  await db.transaction(async (tx) => {
    await tx.exec('LOCK TABLE users IN EXCLUSIVE MODE');
    if ((await tx.query('SELECT 1 FROM users LIMIT 1')).length) return;
    const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '';
    if (password.trim().length < 12 || password.length > 128)
      throw Error('Cần BOOTSTRAP_ADMIN_PASSWORD dài 12–128 ký tự cho lần chạy đầu.');
    const id = randomUUID();
    await tx.query(
      `INSERT INTO users(id,employee_code,login_name,password_hash,display_name,role_code)
       VALUES($1,'NV001','admin',$2,'Quản trị NhatLee','admin')`,
      [id, await hashPassword(password)],
    );
    await tx.query('INSERT INTO user_preferences(user_id) VALUES($1)', [id]);
    if (process.env.INITIAL_MENU === 'sample') {
      await insertRestaurant(tx);
      await insertWashoku(tx);
    }
  });
} finally {
  await db.close();
}
