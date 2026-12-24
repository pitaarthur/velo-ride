import { defineConfig } from 'vite'
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Only the two requested files, only from a page on this machine. Nothing is
// copied into public/ or embedded in the static build.
function localRide(server) {
  server.middlewares.use('/local-ride', async (req, res) => {
    const file = { '/ride.fit': 'fit', '/ride.gpx': 'gpx' }[req.url]
    if (
      !file ||
      req.method !== 'GET' ||
      req.headers['sec-fetch-site'] !== 'same-origin' ||
      !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') ||
      !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    ) {
      res.writeHead(403).end()
      return
    }
    try {
      const data = await readFile(join(homedir(), 'Downloads', '2026_06_27Ride.' + file))
      res.writeHead(200, {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Cross-Origin-Resource-Policy': 'same-origin',
      })
      res.end(data)
    } catch {
      res.writeHead(404).end()
    }
  })
}

export default defineConfig({
  base: './',
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
  plugins: [{ name: 'local-ride', configureServer: localRide, configurePreviewServer: localRide }],
  build: {
    rollupOptions: {
      input: { simulator: 'index.html', replay: 'replay.html' },
      output: { manualChunks: { three: ['three'] } },
    },
  },
})
