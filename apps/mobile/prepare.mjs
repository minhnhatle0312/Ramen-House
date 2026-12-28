import { spawnSync } from 'node:child_process';
import { cp, access, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const dir = '.platform-template';
const child = spawnSync(
  'flutter',
  [
    'create',
    '--no-pub',
    '--platforms=android,ios',
    '--org',
    'vn.nhatlee',
    '--project-name',
    'nhatlee_mobile',
    dir,
  ],
  { stdio: 'inherit', shell: process.platform === 'win32' },
);
if (child.status !== 0) throw child.error ?? Error('Flutter scaffold failed');
for (const p of ['android', 'ios']) {
  try {
    await access(p);
    continue;
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
  await cp(dir + '/' + p, p, { recursive: true, errorOnExist: true, force: false });
}
const manifest = 'android/app/src/main/AndroidManifest.xml';
const xml = await readFile(manifest, 'utf8');
if (!xml.includes('android.permission.INTERNET'))
  await writeFile(
    manifest,
    xml.replace(
      '<application',
      '<uses-permission android:name="android.permission.INTERNET"/>\n    <application',
    ),
  );
