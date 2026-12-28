import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'nhatlee-public-offline',
      apply: 'build',
      enforce: 'post',
      generateBundle(_options, bundle) {
        // Only cache the entry and its static imports. The public menu stays in the entry.
        const shell = new Set<string>();
        function include(name: string) {
          const item = bundle[name];
          if (!item || shell.has(name)) return;
          shell.add(name);
          if (item.type === 'chunk') {
            item.imports.forEach(include);
            item.viteMetadata?.importedCss.forEach(include);
          }
        }
        for (const item of Object.values(bundle))
          if (item.type === 'chunk' && item.isEntry) include(item.fileName);
        const assets = [...shell].sort().map((name) => '/' + name);
        const source = readFileSync(new URL('./pwa-worker.js', import.meta.url), 'utf8');
        const version = createHash('sha256')
          .update(source)
          .update(JSON.stringify(assets))
          .update(readFileSync(new URL('./index.html', import.meta.url)))
          .update(readFileSync(new URL('./public/manifest.webmanifest', import.meta.url)))
          .digest('hex')
          .slice(0, 16);
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source:
            'const VERSION=' +
            JSON.stringify(version) +
            ',ASSETS=' +
            JSON.stringify(assets) +
            ';\n' +
            source,
        });
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/zod/')) return 'validation';
        },
      },
    },
  },
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:4000' } },
});
