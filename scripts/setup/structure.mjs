import { readFile, mkdir, access, writeFile } from 'node:fs/promises';
import path from 'node:path';
// Tao dung cay thu muc o muc 17, khong sao chep/xoa tai lieu goc.
const root = process.cwd();
const source = await readFile(path.join(root, 'yeucau.md'), 'utf8');
const start = source.indexOf('nhatlee-ramen-house/');
const end = source.indexOf('Cách dùng cấu trúc.', start);
if (start < 0 || end < 0) throw new Error('Không tìm thấy cây thư mục trong yêu cầu.');
const stack = [];
const missing = [];
let count = 0;
for (const line of source.slice(start, end).split(/\r?\n/).slice(1)) {
  if (!line.trim().endsWith('/')) continue;
  const depth = (line.length - line.trimStart().length) / 2 - 1;
  stack.length = depth;
  stack.push(line.trim().slice(0, -1));
  const directory = path.resolve(root, ...stack);
  if (!directory.startsWith(root + path.sep)) throw new Error('Thư mục vượt phạm vi dự án.');
  count++;
  if (process.argv.includes('--check')) {
    try {
      await access(directory);
    } catch {
      missing.push(path.relative(root, directory));
    }
  } else {
    await mkdir(directory, { recursive: true });
    try {
      await writeFile(path.join(directory, '.gitkeep'), '', { flag: 'wx' });
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
    }
  }
}
if (missing.length) throw new Error(`Thiếu thư mục: ${missing.join(', ')}`);
console.log(`Đã kiểm tra/tạo ${count} thư mục theo yêu cầu.`);
