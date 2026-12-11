import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['esm'],
  noExternal: ['@nhatlee/contracts'],
  clean: true,
});
