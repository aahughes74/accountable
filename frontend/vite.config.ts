import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Tests set these so that they never share ports or caches with a running app.
const webPort = Number(process.env.ACCOUNTABLE_WEB_PORT ?? 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)

// The only two Supabase settings the browser gets
const SETTINGS = ['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY']

export default defineConfig(({ command }) => ({
  define: Object.fromEntries(
    SETTINGS.map((name) => {
      // A build without them would be an app nobody can sign in to
      if (command === 'build' && !process.env[name]) throw new Error(`${name} is not set`)
      return [`import.meta.env.${name}`, JSON.stringify(process.env[name] ?? '')]
    }),
  ),
  plugins: [react(), tailwindcss()],
  cacheDir: process.env.ACCOUNTABLE_VITE_CACHE,
  server: {
    host: '127.0.0.1',
    port: webPort,
    strictPort: true,
    proxy: { '/api': `http://127.0.0.1:${apiPort}` },
  },
  test: {
    environment: 'jsdom',
    allowOnly: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/**/*.test-helpers.tsx', 'src/crm/testDeals.ts'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
}))
