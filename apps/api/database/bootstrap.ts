import { randomUUID } from 'node:crypto';
import { env } from '../src/config/env.js';
import { createDatabase } from '../src/shared/transactions/database.js';
import { hashPassword } from '../src/modules/auth/password.js';
import { requireMigrations } from './migrations.js';

const password = process.env.BOOTSTRAP_ADMIN_PASSWORD ?? '';
if (env.DATABASE_DRIVER !== 'postgres' || password.trim().length < 12 || password.length > 128)
  throw Error('Cần PostgreSQL và BOOTSTRAP_ADMIN_PASSWORD dài 12–128 ký tự.');
const hash = await hashPassword(password);
const db = await createDatabase();
try {
  await requireMigrations(db);
  await db.transaction(async (tx) => {
    await tx.exec('LOCK TABLE users IN EXCLUSIVE MODE');
    if ((await tx.query('SELECT 1 FROM users LIMIT 1')).length)
      throw Error('Đã có người dùng, bỏ qua khởi tạo.');
    const id = randomUUID();
    await tx.query(
      `INSERT INTO users(id,employee_code,login_name,password_hash,display_name,role_code)
      VALUES($1,'NV001','admin',$2,'Quản trị NhatLee','admin')`,
      [id, hash],
    );
    await tx.query('INSERT INTO user_preferences(user_id) VALUES($1)', [id]);
  });
  console.log('Đã khởi tạo admin. Xóa BOOTSTRAP_ADMIN_PASSWORD và đổi mật khẩu khi đăng nhập.');
} finally {
  await db.close();
}
