// Dev-only: receives frames from the app's "Send" button (panel, bottom row) and writes them as
// PNGs, so what the phone's GPU actually drew can be inspected on the Mac.
//
//   node scripts/phone-frames.mjs [outDir]     (default: ../.context/phone)
//
// The phone posts to the same host it loaded the JS bundle from, port 8097, so it must be on
// the same network as the Mac (not --tunnel).
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const outDir = path.resolve(process.argv[2] || path.join(here, '../../.context/phone'))
const PORT = 8097
fs.mkdirSync(outDir, { recursive: true })

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(td))
  return Buffer.concat([len, td, crc])
}
// rows arrive top row first (the app renders with row 0 = top of the beach)
function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4)
    // force opaque: alpha isn't meaningful in a captured frame
    for (let x = 0; x < w; x++) raw[y * (w * 4 + 1) + 1 + x * 4 + 3] = 255
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') return res.end()
  if (req.method !== 'POST' || req.url !== '/frame') {
    res.statusCode = 404
    return res.end()
  }
  const parts = []
  req.on('data', (d) => parts.push(d))
  req.on('end', () => {
    try {
      const body = JSON.parse(Buffer.concat(parts).toString('utf8'))
      const label = String(body.label || 'frame').replace(/[^\w.-]/g, '_')
      for (const img of body.images || []) {
        const file = path.join(outDir, `${label}-${img.name}.png`)
        fs.writeFileSync(file, encodePNG(img.w, img.h, Buffer.from(img.rgba, 'base64')))
        console.log('wrote', file, `${img.w}x${img.h}`)
      }
      fs.writeFileSync(path.join(outDir, `${label}-probe.json`), JSON.stringify({ platform: body.platform, probe: body.probe }, null, 2))
      res.end('ok')
    } catch (e) {
      console.error(e)
      res.statusCode = 400
      res.end(String(e))
    }
  })
})
server.listen(PORT, '0.0.0.0', () => console.log(`phone frames -> ${outDir}  (listening on :${PORT})`))
