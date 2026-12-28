import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { createDatabase, type Database } from '../../src/shared/transactions/database.js';
import { hashPassword } from '../../src/modules/auth/password.js';
import { migrate } from '../migrations.js';
import { seedRestaurant } from './restaurant.js';

export async function seed(
  db: Database,
  passwords: Record<'admin' | 'service' | 'kitchen', string>,
) {
  for (const value of Object.values(passwords))
    if (value.length < 12 || value.length > 128)
      throw new Error('Mỗi SEED_*_PASSWORD phải có 12–128 ký tự trong .env.');
  const people = [
    { role: 'admin' as const, code: 'NV001', name: 'Quản trị NhatLee' },
    { role: 'service' as const, code: 'NV002', name: 'Nhân viên phục vụ mẫu' },
    { role: 'kitchen' as const, code: 'NV003', name: 'Nhân viên bếp mẫu' },
  ];
  const hashes = await Promise.all(people.map((person) => hashPassword(passwords[person.role])));
  await db.transaction(async (tx) => {
    for (const [index, person] of people.entries()) {
      const rows = await tx.query(
        'INSERT INTO users(id,employee_code,login_name,password_hash,display_name,role_code) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(login_name) DO NOTHING RETURNING id',
        [randomUUID(), person.code, person.role, hashes[index], person.name, person.role],
      );
      if (rows[0]) await tx.query('INSERT INTO user_preferences(user_id) VALUES($1)', [rows[0].id]);
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.NODE_ENV === 'production') throw Error('Không chạy seed demo trên production.');
  const db = await createDatabase();
  try {
    await migrate(db);
    await seed(db, {
      admin: process.env.SEED_ADMIN_PASSWORD ?? '',
      service: process.env.SEED_SERVICE_PASSWORD ?? '',
      kitchen: process.env.SEED_KITCHEN_PASSWORD ?? '',
    });
    await seedRestaurant(db);
    console.log(
      'Đã tạo tài khoản mẫu admin, service, kitchen nếu chưa có. Mật khẩu trong .env; bắt buộc đổi lần đầu. Không ghi đè tài khoản cũ.',
    );
  } finally {
    await db.close();
  }
}
