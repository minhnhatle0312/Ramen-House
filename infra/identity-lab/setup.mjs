import { randomBytes } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
const key = () => randomBytes(36).toString('base64url');
await writeFile(
  new URL('.env', import.meta.url),
  'LAB_ADMIN_PASSWORD=' + key() + '\nLAB_CLIENT_SECRET=' + key() + '\n',
  { flag: 'wx', mode: 0o600 },
);
