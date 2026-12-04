import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

// Serves /api/exhume in `vite dev` by loading the same handler Vercel runs.
function exhumeDevApi(): Plugin {
  return {
    name: 'domortem-exhume-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/exhume', async (req, res) => {
        try {
          const mod = await server.ssrLoadModule('/api/exhume.ts')
          // Vercel hands the handler a parsed JSON body; do the same here (1 MB cap).
          const chunks: Buffer[] = []
          let size = 0
          for await (const chunk of req) {
            size += (chunk as Buffer).length
            if (size > 1024 * 1024) throw new Error('body too large')
            chunks.push(chunk as Buffer)
          }
          const raw = Buffer.concat(chunks).toString('utf8')
          let body: unknown = undefined
          try {
            body = raw ? JSON.parse(raw) : undefined
          } catch {
            body = raw
          }
          await mod.default(Object.assign(req, { body }), res)
        } catch {
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: { code: 'UPSTREAM_ERROR', message: 'Dev API failed.' } }))
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), exhumeDevApi()],
  test: {
    environment: 'node',
  },
})

