// Serves the built page (learn/dist) under a sub-path, as the portfolio site would serve it from
// public/letter-shelf/, to prove its relative paths work there. For checking only.
//   node learn/scripts/serve-dist.mjs [port=5193] [prefix=/letter-shelf/]
import { createServer } from 'node:http'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const port = Number(process.argv[2] || 5193)
const prefix = process.argv[3] || '/letter-shelf/'
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.json': 'application/json' }

createServer((req, res) => {
  const url = decodeURIComponent((req.url || '/').split('?')[0])
  if (!url.startsWith(prefix)) {
    res.writeHead(url === prefix.slice(0, -1) ? 301 : 404, url === prefix.slice(0, -1) ? { Location: prefix } : {})
    return res.end()
  }
  let file = normalize(join(dist, url.slice(prefix.length)))
  if (!file.startsWith(dist)) return res.writeHead(403).end()
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file)) return res.writeHead(404).end()
  const size = statSync(file).size
  const type = TYPES[extname(file)] || 'application/octet-stream'
  // video needs ranges to seek
  const range = req.headers.range && req.headers.range.match(/bytes=(\d*)-(\d*)/)
  if (range) {
    const start = range[1] ? Number(range[1]) : 0
    const end = range[2] ? Number(range[2]) : size - 1
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 })
    return createReadStream(file, { start, end }).pipe(res)
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': size, 'Accept-Ranges': 'bytes' })
  createReadStream(file).pipe(res)
}).listen(port, () => console.log(`serving dist on ${port}${prefix}`))
