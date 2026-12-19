#!/usr/bin/env node
// Sand Drawing's cover. The Simulator's GL is a CPU renderer that takes
// minutes per frame, so instead this runs Sand's own web build (the same
// GLSL, on the Mac's GPU through headless Chrome) in an iPhone 17 Pro
// viewport, 402x874 @3x, with the phone's safe-area insets (62/34) emulated
// so the sea band and buttons sit where they do on the phone.
//
//   node scripts/sand-cover.mjs <out.png>     (npm run covers calls this)
//
// Needs Sand's own workspace (its react-native-web install and puppeteer-core)
// and Google Chrome.
import { execFileSync } from 'node:child_process'
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { extname, join, resolve } from 'node:path'

const HUB = resolve(new URL('..', import.meta.url).pathname)
const SOURCES = JSON.parse(readFileSync(join(HUB, 'scripts/sources.json'), 'utf8'))
const SAND = resolve(HUB, SOURCES['sand-drawing'])
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const out = resolve(process.argv[2] ?? join(HUB, '../.context/shots/cover-sand-drawing.png'))

const web = mkdtempSync(join(tmpdir(), 'playground-sand-web-'))
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', web], { cwd: SAND, stdio: 'ignore' })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png' }
const server = createServer((req, res) => {
  const path = join(web, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  const file = existsSync(path) && statSync(path).isFile() ? path : join(web, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const url = `http://127.0.0.1:${server.address().port}/`

const puppeteer = createRequire(join(SAND, 'package.json'))('puppeteer-core')
const browser = await puppeteer.launch({
  headless: true,
  executablePath: CHROME,
  userDataDir: join(web, 'profile'),
  protocolTimeout: 120000,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--hide-scrollbars'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const cdp = await page.createCDPSession()
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, bottom: 34, left: 0, right: 0 } })
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
  await new Promise((r) => setTimeout(r, 10000)) // the sea settles at its resting line
  await page.screenshot({ path: out })
  console.log(`sand-drawing: ${out}`)
} finally {
  await browser.close()
  server.close()
  rmSync(web, { recursive: true, force: true })
}
