// How long the hosted Board takes to show its stamps, over a throttled line: what's fetched, when
// the board is on screen, and when every stamp in view is printed.
//   node scripts/board-perf.mjs                        # dist-host, served here (npm run build:host first)
//   node scripts/board-perf.mjs https://… 4g warm      # a URL; none|wifi|4g; warm = a second visit
import puppeteer from 'puppeteer-core'
import { createServer } from 'node:http'
import { brotliCompressSync, constants } from 'node:zlib'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) || ''
const throttle = args.find((a) => ['none', 'wifi', '4g'].includes(a)) || '4g'
const warm = args.includes('warm')
const zoom = Number(args.find((a) => /^zoom=/.test(a))?.slice(5) || 0)
const NET = {
  none: null,
  wifi: { downloadThroughput: (30 * 1024 * 1024) / 8, uploadThroughput: (10 * 1024 * 1024) / 8, latency: 20 },
  '4g': { downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (2 * 1024 * 1024) / 8, latency: 60 },
}

// dist-host served as Vercel serves it (brotli, the lab at /, the same caching), so the numbers mean something
let server = null
let base = url
if (!base) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '../dist-host')
  if (!existsSync(root)) throw new Error('no dist-host: npm run build:host first')
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.png': 'image/png' }
  const SQUEEZE = new Set(['.html', '.js', '.css', '.json', '.wasm', '.ttf'])
  const cache = new Map()
  server = createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0])
    if (p === '/') p = '/lab.html'
    const file = join(root, normalize(p).replace(/^(\.\.[/\\])+/, ''))
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.statusCode = 404
      return res.end('not found')
    }
    const ext = extname(file)
    const br = SQUEEZE.has(ext) && /br/.test(req.headers['accept-encoding'] || '')
    const key = file + (br ? '|br' : '')
    let body = cache.get(key)
    if (!body) {
      body = readFileSync(file)
      if (br) body = brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
      cache.set(key, body)
    }
    res.setHeader('Content-Type', TYPES[ext] || 'application/octet-stream')
    res.setHeader('Content-Length', body.length)
    if (br) res.setHeader('Content-Encoding', 'br')
    res.setHeader('Cache-Control', p.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : p.startsWith('/host/data') ? 'public, max-age=300' : p.startsWith('/host/') ? 'public, max-age=86400' : 'public, max-age=0, must-revalidate')
    res.end(body)
  })
  await new Promise((r) => server.listen(5199, r))
  base = 'http://localhost:5199/'
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
await page.setCacheEnabled(warm)
const cdp = await page.target().createCDPSession()
await cdp.send('Network.enable')
if (NET[throttle]) await cdp.send('Network.emulateNetworkConditions', { offline: false, ...NET[throttle] })
const t0 = Date.now()
const reqs = new Map()
const bytes = new Map()
const fin = new Map()
cdp.on('Network.requestWillBeSent', (e) => reqs.set(e.requestId, e.request.url))
cdp.on('Network.loadingFinished', (e) => {
  bytes.set(e.requestId, e.encodedDataLength)
  fin.set(e.requestId, Date.now() - t0)
})
const errs = []
page.on('pageerror', (e) => errs.push(String(e.message)))
page.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
const allPrinted = () => window.__field && window.__field.list().length > 0 && window.__field.list().every((e) => e.printed)

if (warm) {
  await page.goto(base, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(allPrinted, { timeout: 180000, polling: 200 })
}
const nav = Date.now()
await page.goto(base, { waitUntil: 'domcontentloaded' })
await page.waitForFunction(() => window.__field && window.__field.items() > 0, { timeout: 180000, polling: 100 })
const fieldUp = Date.now() - nav
if (zoom) {
  await page.evaluate((z) => window.__field.setCamera(0, 0, z), zoom)
  await new Promise((r) => setTimeout(r, 400))
}
const samples = []
let done = 0
const until = Date.now() + 90000
while (Date.now() < until) {
  const s = await page.evaluate(() => {
    const l = window.__field.list()
    return { inView: l.length, printed: l.filter((e) => e.printed).length, prints: window.__field.prints() }
  })
  samples.push({ t: Date.now() - nav, ...s })
  if (s.inView && s.printed === s.inView) {
    done = Date.now() - nav
    break
  }
  await new Promise((r) => setTimeout(r, 250))
}
const last = samples.at(-1)
const kindOf = (u) => (/\.jpg/.test(u) ? (/\.sm\./.test(u) ? 'art 360px' : /\.md\./.test(u) ? 'art 800px' : 'art 1600px') : /\.wasm/.test(u) ? 'canvaskit' : /\.ttf/.test(u) ? 'type' : /\.js/.test(u) ? 'js' : /\.css/.test(u) ? 'css' : 'other')
const by = {}
let total = 0
for (const [id, u] of reqs) {
  const b = bytes.get(id) || 0
  total += b
  const k = kindOf(u)
  by[k] = by[k] || { n: 0, kb: 0, last: 0 }
  by[k].n++
  by[k].kb += b / 1024
  by[k].last = Math.max(by[k].last, fin.get(id) || 0)
}
console.log(`\n${base}  [${throttle}${warm ? ', second visit' : ''}${zoom ? `, zoom ${zoom}` : ''}]`)
console.log(`the board on screen:         ${fieldUp} ms`)
console.log(`the first stamp printed:     ${samples.find((s) => s.printed > 0)?.t ?? '—'} ms`)
console.log(`every stamp in view printed: ${done || '—'} ms  (${last.printed}/${last.inView})`)
console.log(`transferred: ${Math.round(total / 1024)} KB`)
for (const [k, v] of Object.entries(by).sort((a, b) => b[1].kb - a[1].kb)) console.log(`   ${k.padEnd(11)} ${String(v.n).padStart(3)} reqs ${Math.round(v.kb).toString().padStart(6)} KB   last in at ${v.last} ms`)
if (errs.length) console.log('errors:', errs.slice(0, 5))
await browser.close()
server && server.close()
