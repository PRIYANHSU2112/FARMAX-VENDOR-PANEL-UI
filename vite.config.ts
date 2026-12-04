import { fileURLToPath, URL } from 'node:url';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  // The gateway this dev server talks to. A trailing "/" or "/v1" is dropped.
  const apiTarget = (env.VITE_API_BASE_URL || 'http://localhost:3000')
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/v1$/, '');
  const demo = env.VITE_DEMO === 'true';
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        // Sample data must never reach real vendors: only `npm run build:demo` may contain src/demo.
        name: 'farmx-no-demo-in-production',
        apply: 'build',
        generateBundle(_options, bundle) {
          if (demo) return;
          for (const file of Object.values(bundle))
            if (file.type === 'chunk' && file.code.includes('farmx-demo-data'))
              this.error(`Sample data leaked into ${file.fileName}. Load src/demo only under import.meta.env.DEV or VITE_DEMO.`);
        },
      },
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      // 5173 = admin panel; the vendor portal always runs beside it on 5175.
      port: 5175,
      strictPort: true,
      // Same origin as the API (no CORS in the backend). Production needs the same /v1 proxy.
      proxy: {
        '/v1': {
          target: apiTarget,
          changeOrigin: true,
          configure: (proxy) => {
            // Without this, Vite answers a bare 500 when the gateway is not running.
            proxy.on('error', (_error, _req, res) => {
              if (!('writeHead' in res) || res.headersSent) return;
              res.writeHead(503, { 'content-type': 'application/json' }).end(
                JSON.stringify({
                  success: false,
                  error: {
                    code: 'GATEWAY_NOT_RUNNING',
                    message: `The API gateway is not running on ${apiTarget}. Start the backend, then try again.`,
                  },
                }),
              );
            });
          },
        },
      },
    },
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-dom/client', 'react-router'],
            vendor: [
              '@tanstack/react-query',
              'sonner',
              '@radix-ui/react-tooltip',
              '@radix-ui/react-dialog',
              '@radix-ui/react-dropdown-menu',
              '@radix-ui/react-popover',
            ],
            charts: ['recharts'],
          },
        },
      },
    },
  };
});
