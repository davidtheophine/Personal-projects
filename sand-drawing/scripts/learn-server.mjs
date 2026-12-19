// Serves the "How the sand works" page (learn/) on localhost. No dependencies.
//
//   npm run learn                # http://localhost:4173
//   PORT=5000 npm run learn
//
// learn/ is the site root. /src/... serves the app's own source, so the page's experiments run
// the real engine and shaders (src/engine/) exactly as the phone does. The mood-board images live
// outside the project, in the Conductor workspace's .context/attachments (never committed: the
// repo is public), so /.context/attachments/... is mapped there. Nothing is cached, so edits
// show on refresh.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const ROOT = resolve(here, '../learn')
const ATTACHMENTS = resolve(here, '../../.context/attachments')
const SRC = resolve(here, '../src')
const PORT = Number(process.env.PORT || 4173)
const HOST = process.env.HOST || '127.0.0.1'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
}

// the file a URL path points at, or null if it would escape its folder
function locate(urlPath) {
  let p = decodeURIComponent(urlPath.split('?')[0])
  let base = ROOT
  if (p.startsWith('/.context/attachments/')) {
    base = ATTACHMENTS
    p = p.slice('/.context/attachments'.length)
  } else if (p.startsWith('/src/')) {
    base = SRC
    p = p.slice('/src'.length)
  }
  if (p.endsWith('/')) p += 'index.html'
  const file = normalize(join(base, p))
  return file === base || file.startsWith(base + sep) ? file : null
}

const server = createServer(async (req, res) => {
  const file = locate(req.url || '/')
  try {
    if (!file) throw Object.assign(new Error('outside'), { code: 'ENOENT' })
    const info = await stat(file)
    if (info.isDirectory()) {
      res.writeHead(301, { Location: req.url.replace(/\/?$/, '/') })
      return res.end()
    }
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    res.end(body)
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end(e.code === 'ENOENT' ? 'Not found' : 'Server error')
  }
  console.log(`${res.statusCode} ${req.method} ${req.url}`)
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`Port ${PORT} is busy. Try: PORT=${PORT + 1} npm run learn`)
  else console.error(e)
  process.exit(1)
})
server.listen(PORT, HOST, () => console.log(`How the sand works: http://localhost:${PORT}`))
