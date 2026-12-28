import { readFile, writeFile, access } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import './structure.mjs';
try {
  await access('.env');
  console.log('.env đã có, giữ nguyên cấu hình.');
} catch {
  let content = await readFile('.env.example', 'utf8');
  for (const role of ['ADMIN', 'SERVICE', 'KITCHEN'])
    content = content.replace(
      `SEED_${role}_PASSWORD=`,
      `SEED_${role}_PASSWORD=${randomBytes(18).toString('base64url')}`,
    );
  content = content.replace(/^MFA_KEY=.*$/m, 'MFA_KEY=' + randomBytes(32).toString('base64'));
  await writeFile('.env', content, { flag: 'wx' });
  console.log(
    'Đã tạo .env với mật khẩu ngẫu nhiên. Xem SEED_*_PASSWORD trong .env để đăng nhập sau khi seed.',
  );
}
