import { fileURLToPath, URL } from 'node:url';

import { defineConfig } from 'vitest/config';

/** Session, client, registry and coverage logic are unit tested; screens are checked in the live run. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
});
