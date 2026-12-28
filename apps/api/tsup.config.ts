import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    server: 'src/server.ts',
    migrate: 'database/migrate.ts',
    bootstrap: 'database/bootstrap.ts',
    release: 'database/release.ts',
  },
  format: ['esm'],
  noExternal: ['@nhatlee/contracts'],
  clean: true,
});
