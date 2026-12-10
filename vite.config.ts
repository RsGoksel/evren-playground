/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// EVREN API yalnız birkaç kaynağa CORS izni veriyor; tarayıcı bu yüzden API'ye
// aynı kaynaktaki /evren yolu üzerinden gider. Geliştirmede Vite, üretimde server.mjs iletir.
const EVREN = 'https://evren-llmapi.ssyz.org.tr'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/evren': {
        target: EVREN,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/evren/, ''),
        configure: (proxy) => {
          proxy.on('proxyReq', (req) => {
            req.removeHeader('origin')
            req.removeHeader('referer')
            req.removeHeader('cookie')
          })
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'extension/src/**/*.test.ts'],
  },
})
