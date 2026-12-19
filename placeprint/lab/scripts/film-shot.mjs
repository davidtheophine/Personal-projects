// Stills of the launch film's pages, headless on the Mac's GPU, for checking them by eye. Starts its own
// dev server (a fixed port and its own Vite cache, so it never touches the one David runs) and closes it.
//   node scripts/film-shot.mjs --path 'film/sheet.html?set=places' --full [--out DIR] [--size 1400x900]
//   node scripts/film-shot.mjs --path 'film/?export' --at 0,500,2500 [--dpr 2] [--name hero] [--info]
//   [--port 6291] [--profile /tmp/pp-film-profile] [--cache node_modules/.vite-film]
//   node scripts/film-shot.mjs --flow 0,12 [--out DIR]: how fast the camera moves the picture, each frame
//   (median px a frame at 1920 wide over the print's points on screen, its ground taken flat) → flow.tsv
// --full shoots the whole page once it sets window.__done; --at seeks the film (window.__film) to each
// time (ms) and shoots its stage (and with --eval <js>, prints what that gives there). Files land in
// --out (default: the workspace's .context/film).
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`)
  return i < 0 ? d : args[i + 1]
}
const path = opt('path', 'film/?export')
const out = opt('out', join(root, '..', '..', '.context', 'film'))
const size = opt('size', '1920x1080').split('x').map(Number)
const dpr = Number(opt('dpr', 2))
const name = opt('name', 'shot')
const full = args.includes('--full')
const at = (opt('at', '') || '').split(',').filter(Boolean).map(Number)
const port = Number(opt('port', 6291))
// (its own Chrome profile and Vite cache, so shots can run beside another: two Chromes can't share one)
const profile = opt('profile', '/tmp/pp-film-profile')
const cache = opt('cache', join('node_modules', '.vite-film'))
mkdirSync(out, { recursive: true })

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), cacheDir: join(root, cache), logLevel: 'error', server: { port, strictPort: false, open: false, hmr: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: profile,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const errors = []
const t0 = Date.now()
try {
  const page = await browser.newPage()
  await page.setViewport({ width: size[0], height: size[1], deviceScaleFactor: dpr })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`))
  await page.goto(`${base}${path}`, { waitUntil: 'domcontentloaded' })
  const ready = full ? 'window.__done || window.__error' : '(window.__film && (window.__film.ready || window.__film.error)) || window.__error'
  await page.waitForFunction(ready, { timeout: Number(opt('wait', 600000)), polling: 250 })
  const err = await page.evaluate(() => window.__error || (window.__film && window.__film.error) || null)
  if (err) throw new Error(err)
  if (args.includes('--info')) console.log(await page.evaluate(() => JSON.stringify(window.__filmInfo || null)))
  const flow = opt('flow', '')
  if (flow) {
    const [from, to] = flow.split(',').map(Number)
    const rows = await page.evaluate(
      (from, to) => {
        const cam = globalThis.__filmCam
        const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
        const eye = ({ T, el, hd, d, fov }) => {
          const ce = Math.cos(el), se = Math.sin(el), ch = Math.cos(hd), sh = Math.sin(hd)
          const fwd = [ce * sh, ce * ch, -se]
          const pos = [T[0] - fwd[0] * d, T[1] - fwd[1] * d, T[2] - fwd[2] * d]
          const right = [ch, -sh, 0]
          const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]]
          const t = Math.tan(fov / 2)
          return { pos, fwd, right, up, tan: [t * (16 / 9), t] }
        }
        const N = 12
        const out = []
        for (let i = Math.round(from * 60); i < Math.round(to * 60); i++) {
          const a = eye(cam(i / 60))
          const b = eye(cam((i + 1) / 60))
          const mags = []
          for (let gy = 0; gy < N; gy++)
            for (let gx = 0; gx < N; gx++) {
              const sx = ((gx + 0.5) / N) * 2 - 1
              const sy = ((gy + 0.5) / N) * 2 - 1
              const dir = [0, 1, 2].map((k) => a.fwd[k] + a.right[k] * sx * a.tan[0] + a.up[k] * sy * a.tan[1])
              if (dir[2] > -1e-4) continue
              const s = -a.pos[2] / dir[2]
              const p = [a.pos[0] + dir[0] * s, a.pos[1] + dir[1] * s, 0]
              if (Math.abs(p[0]) > 0.5 || Math.abs(p[1]) > 0.75) continue
              const d = [p[0] - b.pos[0], p[1] - b.pos[1], p[2] - b.pos[2]]
              const z = dot(d, b.fwd)
              const qx = dot(d, b.right) / z / b.tan[0]
              const qy = dot(d, b.up) / z / b.tan[1]
              mags.push(Math.hypot((qx - sx) * 960, (qy - sy) * 540))
            }
          mags.sort((p, q) => p - q)
          out.push([(i / 60).toFixed(3), mags.length ? mags[mags.length >> 1].toFixed(2) : 'NaN', mags.length].join('\t'))
        }
        return out
      },
      from,
      to,
    )
    const file = join(out, 'flow.tsv')
    writeFileSync(file, ['t\tpx\tpoints', ...rows].join('\n') + '\n')
    console.log(file)
  }
  if (full) {
    const file = join(out, `${name}.png`)
    await page.screenshot({ path: file, fullPage: true })
    console.log(file)
  }
  for (const t of at) {
    await page.evaluate((t) => window.__film.seek(t), t)
    const stage = await page.$('#film-stage')
    const file = join(out, `${name}-${String(Math.round(t)).padStart(5, '0')}.png`)
    await stage.screenshot({ path: file, captureBeyondViewport: false })
    console.log(file)
    if (opt('eval', '')) console.log(await page.evaluate(opt('eval', '')))
  }
} finally {
  await browser.close()
  await server.close()
  if (errors.length) console.log(errors.slice(0, 12).join('\n'))
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s)`)
}
