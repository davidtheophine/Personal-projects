// Headless check of the GPU spike (spike.html) on the Mac's GPU. It starts its own Vite server on a
// spare port, opens the spike in headless Chrome (ANGLE Metal), lets each textbook figure settle in
// real time, screenshots it, prints the perf numbers, the field and legibility checks and any page
// errors, then closes the browser and the server. Nothing is left running; every wait is bounded.
//
//   node scripts/spike.mjs [--wait 7000] [--modes n2m4plus,n3m5minus] [--quality high] [--out dir]
//
// Shots: <out>/spike-<mode>.png (full 1440×900 at DPR 2), spike-<mode>-crop.png (1:1 detail of the
// sand), spike-detail-bolt.png and spike-detail-line.png (the sand view zoomed in),
// spike-engraving.png, spike-throw.png, spike-after-throw.png, spike-circle.png (a circle plate),
// spike-three.png (three plates in one exposure), spike-thumb-sand.png and
// spike-thumb-schematic.png (256² thumbnails through Engine.snapshot). Default out:
// ../../.context/shots (the workspace's).
//
// Perf: synced frame times (a 1-pixel readback every frame, no timer queries) over clean windows:
// everything, then with one pass left out at a time (what each costs), then the rig's case of new
// shapes every frame (pass A + B + the reduction) for N = 32 and 48. Timer-query numbers per pass
// are printed for reference only (ANGLE on Metal inflates them).
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer as netServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : def
}
const WAIT = Number(arg('wait', 7000))
const OUT = resolve(arg('out', join(root, '../../.context/shots')))
const QUALITY = arg('quality', 'high')
const ONLY = arg('modes', '')
const GAMMA = arg('gamma', '')
const EXTRA = arg('params', '') // more query parameters for the page, e.g. "fieldPlates=1&grains=512"
const PERF_ONLY = process.argv.includes('--perf-only')
mkdirSync(OUT, { recursive: true })

const AVOID = new Set([5190, 5178, 8081])
const free = (port) =>
  new Promise((ok) => {
    const s = netServer()
    s.once('error', () => ok(false))
    s.once('listening', () => s.close(() => ok(true)))
    s.listen(port, '127.0.0.1')
  })
async function sparePort() {
  for (let p = 5391; p < 5420; p++) if (!AVOID.has(p) && (await free(p))) return p
  throw new Error('no spare port in 5391–5419')
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let server = null
let browser = null
async function shutdown() {
  try {
    await browser?.close()
  } catch {}
  try {
    browser?.process()?.kill('SIGKILL')
  } catch {}
  try {
    await server?.close()
  } catch {}
}
const hard = setTimeout(async () => {
  console.error('spike: timed out after 6 minutes')
  await shutdown()
  process.exit(2)
}, 6 * 60 * 1000)

const pageErrors = []
try {
  const port = await sparePort()
  server = await createServer({
    root,
    configFile: join(root, 'vite.config.js'),
    logLevel: 'error',
    server: { port, strictPort: true, host: '127.0.0.1', open: false },
  })
  await server.listen()

  browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: '/tmp/cymatics-spike-profile',
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-gpu-vsync', '--disable-frame-rate-limit', '--window-size=1440,900'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => pageErrors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') pageErrors.push(`${m.type()}: ${m.text().slice(0, 600)}`)
  })
  await page.goto(`http://127.0.0.1:${port}/spike.html?perf&quality=${QUALITY}${GAMMA ? `&gamma=${GAMMA}` : ''}${EXTRA ? `&${EXTRA}` : ''}`, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction('window.__spike && window.__spike.ready', { timeout: 30000 })
  const gpu = await page.evaluate(() => window.__spike.gpu)
  console.log(`gpu: ${gpu.renderer} (timer queries ${gpu.timerQuery ? 'yes' : 'no'}, float linear ${gpu.floatLinear ? 'yes' : 'no'})`)

  const modes = await page.evaluate(() => window.__spike.modes)
  const pick = ONLY ? ONLY.split(',') : modes
  for (const name of pick) {
    const i = modes.indexOf(name)
    if (i < 0) {
      console.log(`skip ${name}: not a mode (${modes.join(', ')})`)
      continue
    }
    await page.evaluate((k) => window.__spike.setMode(k, { reset: true }), i)
    const g0 = (await page.evaluate(() => window.__spike.measure()))[0]
    await sleep(1000)
    const g1 = (await page.evaluate(() => window.__spike.measure()))[0]
    const fc = await page.evaluate(() => window.__spike.fieldCheck())
    const ps = (await page.evaluate(() => window.__spike.plateStats()))[0]
    const early = await page.evaluate(() => window.__spike.legibility())
    await sleep(Math.max(0, WAIT - 1000))
    const leg = await page.evaluate(() => window.__spike.legibility())
    const gl = (await page.evaluate(() => window.__spike.measure()))[0]
    const file = join(OUT, `spike-${name}.png`)
    await page.screenshot({ path: file, captureBeyondViewport: false })
    await page.screenshot({ path: join(OUT, `spike-${name}-crop.png`), clip: { x: 930, y: 300, width: 300, height: 300 }, captureBeyondViewport: false })
    console.log(
      `${name}: field err ${fc.maxRelErrField.toExponential(1)}, shape0 err ${fc.maxRelErrShape0.toExponential(1)}; peak Γ ${ps.peakGamma.toFixed(2)}, spacing ${ps.spacing.toFixed(3)} plate; ` +
        `on lines (±${leg.bandMm.toFixed(1)} mm) ${(early.onLines * 100).toFixed(0)}% at 1 s → ${(leg.onLines * 100).toFixed(0)}% at ${(WAIT / 1000).toFixed(0)} s ` +
        `(even sprinkle ${(leg.bandShareOfPlate * 100).toFixed(0)}%), in the quiet zone ${(leg.inQuietZone * 100).toFixed(0)}%, resting ${leg.restingGrains}; ` +
        `GPU legibility ${g0.legibility.toFixed(3)} at the sprinkle → ${g1.legibility.toFixed(3)} at 1 s → ${gl.legibility.toFixed(3)} (${(gl.dense * 100).toFixed(0)}% of the sand gathered, ${(gl.lines * 100).toFixed(0)}% of that in lines)`,
    )
  }

  // thumbnails (Engine.snapshot: an RGBA8 target read back asynchronously)
  const th = await page.evaluate(() => window.__spike.thumbs())
  for (const [name, url] of Object.entries(th)) writeFileSync(join(OUT, `spike-thumb-${name}.png`), Buffer.from(url.split(',')[1], 'base64'))

  // perf, on the last figure: clean windows of synced frames
  const f = (s) => (s ? `mean ${s.mean} ms, p50 ${s.p50}, p95 ${s.p95} (n=${s.n})` : 'n/a')
  const windowStats = async (ms = 2500) => {
    await page.evaluate(() => window.__spike.resetPerf())
    await sleep(ms)
    return page.evaluate(() => window.__spike.stats())
  }
  await page.evaluate(() => window.__spike.setPerf(true, { queries: false }))
  const perfRows = []
  for (const [name, list] of [
    ['everything', []],
    ['without the Schematic', ['schematic']],
    ['without the Sand view', ['sand']],
    ['without the sand step', ['step']],
    ['without the splat + trail', ['splat']],
  ]) {
    await page.evaluate((l) => window.__spike.skip(l), list)
    await sleep(300)
    perfRows.push([name, (await windowStats()).syncedMs])
  }
  await page.evaluate(() => window.__spike.skip([]))
  for (const [N, K] of [
    [32, 2],
    [48, 2],
    [48, 8],
  ]) {
    await page.evaluate((o) => window.__spike.fieldLoad(o), { N, K })
    await sleep(300)
    perfRows.push([`new shapes every frame, N = ${N}, K = ${K}`, (await windowStats()).syncedMs])
  }
  await page.evaluate(() => window.__spike.fieldLoad(null))
  await page.evaluate(() => window.__spike.setPerf(true, { queries: true }))
  await sleep(300)
  const stats = await windowStats(2500)
  if (PERF_ONLY) {
    for (const [name, st] of perfRows) console.log(`    ${name.padEnd(40)} ${f(st)}`)
    throw Object.assign(new Error('perf only'), { quiet: true })
  }

  // details of the first figure run, zoomed in
  const detailMode = Math.max(0, modes.indexOf(pick[0]))
  await page.evaluate((k) => window.__spike.setMode(k, { reset: true }), detailMode)
  await sleep(WAIT)
  const rightHalf = { x: 720, y: 0, width: 720, height: 900 }
  await page.evaluate(() => window.__spike.view({ zoom: 7, center: [0, 0] }))
  await sleep(400)
  await page.screenshot({ path: join(OUT, 'spike-detail-bolt.png'), clip: rightHalf, captureBeyondViewport: false })
  await page.evaluate(() => window.__spike.view({ zoom: 6, center: [0.25, 0.25] }))
  await sleep(400)
  await page.screenshot({ path: join(OUT, 'spike-detail-line.png'), clip: rightHalf, captureBeyondViewport: false })
  await page.evaluate(() => window.__spike.view({ zoom: 6, center: [-0.44, 0.44] }))
  await sleep(400)
  await page.screenshot({ path: join(OUT, 'spike-detail-corner.png'), clip: rightHalf, captureBeyondViewport: false })
  await page.evaluate(() => window.__spike.view({}))

  // the engraving, then an onset throw, on the last figure
  await page.evaluate(() => window.__spike.style('engraving'))
  await sleep(600)
  await page.screenshot({ path: join(OUT, 'spike-engraving.png'), captureBeyondViewport: false })
  await page.evaluate(() => window.__spike.style('phase'))
  await page.evaluate(() => window.__spike.throwGrains(0.35))
  await sleep(140)
  await page.screenshot({ path: join(OUT, 'spike-throw.png'), captureBeyondViewport: false })
  await sleep(2500)
  await page.screenshot({ path: join(OUT, 'spike-after-throw.png'), captureBeyondViewport: false })

  // a circle plate, then three plates in one exposure
  await page.evaluate(() => window.__spike.setLayout('circle'))
  await page.evaluate(() => window.__spike.setMode(0, { reset: true }))
  await sleep(WAIT)
  await page.screenshot({ path: join(OUT, 'spike-circle.png'), captureBeyondViewport: false })
  const cs = (await page.evaluate(() => window.__spike.plateStats()))[0]
  const cl = (await page.evaluate(() => window.__spike.measure()))[0]
  console.log(`circle: spacing ${cs.spacing.toFixed(3)} plate, kEff ${cs.kEff.toFixed(2)}, mean V ${cs.meanV.toFixed(2)} g² (over the disc), peak Γ ${cs.peakGamma.toFixed(2)}; GPU legibility ${cl.legibility.toFixed(3)}`)
  await page.evaluate(() => window.__spike.setLayout('three'))
  await page.evaluate(() => window.__spike.setMode(0, { reset: true }))
  await sleep(WAIT)
  await page.screenshot({ path: join(OUT, 'spike-three.png'), captureBeyondViewport: false })
  const tl = await page.evaluate(() => window.__spike.measure())
  console.log(`three plates: GPU legibility ${tl.map((r) => r.legibility.toFixed(3)).join(', ')}; sand ${tl.map((r) => Math.round(r.sand)).join(", ")}`)
  await page.evaluate(() => window.__spike.setLayout('one'))
  const end = await page.evaluate(() => window.__spike.stats())

  console.log(`\nperf (${stats.grains.toLocaleString('en')} grains, splat ${stats.splat}², field ${stats.field}², DPR ${stats.quality.dpr}, ${end.frames} frames in all)`)
  console.log('  synced frame (CPU + GPU, a 1-px readback per frame, no timer queries):')
  for (const [name, s] of perfRows) console.log(`    ${name.padEnd(40)} ${f(s)}`)
  console.log(`  timer queries (for reference; inflated on ANGLE Metal): per frame ${f(stats.gpuFrameMs)}`)
  for (const [label, s] of Object.entries(stats.gpuMs)) console.log(`    ${label.padEnd(14)} ${f(s)}`)
  console.log(`  CPU per frame: ${f(stats.cpuMs)}`)
  console.log(`  rAF interval: ${f(stats.rafMs)}`)
  const errs = [...new Set([...pageErrors, ...end.errors])]
  console.log(errs.length ? `\npage errors (${errs.length}):\n  ${errs.join('\n  ')}` : '\npage errors: none')
  console.log(`\nshots in ${OUT}`)
} catch (err) {
  if (!err?.quiet) {
    console.error('spike failed:', err?.stack || err)
    if (pageErrors.length) console.error(pageErrors.join('\n'))
    process.exitCode = 1
  }
} finally {
  clearTimeout(hard)
  await shutdown()
}
