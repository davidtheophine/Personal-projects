// Screenshots of the public site (site/), headless on the Mac's GPU, for Claude to look at. Starts its
// own Vite server on a spare port and closes everything at the end; every wait is bounded. The site
// writes nothing on this Mac (its photographs live in the browser's IndexedDB, in a fresh profile).
//
//   node scripts/site-shots.mjs [--out /tmp/cym-site] [--phone] [--dark] [--reduce] [--size 1440x900]
//                               [--mic | --mic-file <abs .wav>] [--deny] [--max 300] [--query "preset=salt"]
//                               --steps "wait:3000; shot:first; click:.key-mic; wait:2000; shot:mic"
//
// --phone   an iPhone 17 Pro: 402×874 CSS px at 3×, touch, with its safe areas (62 top, 34 bottom)
// --dark    the system in dark mode        --reduce  reduced motion
// --mic     Chrome's fake microphone (a beep), granted; --mic-file sings a 16-bit WAV into it, looped
// --deny    the microphone refused
//
// Steps (semicolon-separated):
//   wait:<ms>   shot:<name>   key:<key>   eval:<js> (printed)   until:<js> (≤ 30 s)
//   click:<selector>   a real click on the first match       tap:<selector>   a touch tap (--phone)
//   hover:<selector>   rest the pointer on it                size:<WxH>   resize the window
//   mouse:to <x> <y> · mouse:down · mouse:up · mouse:by <dx> <dy> (16 steps)
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync } from 'node:fs'
import { createServer as netServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const argv = process.argv.slice(2)
const arg = (name, def) => {
  const i = argv.indexOf(`--${name}`)
  return i >= 0 ? argv[i + 1] : def
}
const flag = (name) => argv.includes(`--${name}`)
const OUT = resolve(arg('out', '/tmp/cym-site'))
const PHONE = flag('phone')
const DARK = flag('dark')
const REDUCE = flag('reduce')
const DENY = flag('deny')
const MIC_FILE = arg('mic-file', '')
const MIC = flag('mic') || !!MIC_FILE
const QUERY = arg('query', '') // e.g. "preset=salt&layout=column"
const [W, H] = arg('size', PHONE ? '402x874' : '1440x900').split('x').map(Number)
const STEPS = arg('steps', 'wait:4000; shot:site')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)
mkdirSync(OUT, { recursive: true })

const AVOID = new Set([5190, 5191, 5178, 8081])
const free = (port) =>
  new Promise((ok) => {
    const s = netServer()
    s.once('error', () => ok(false))
    s.once('listening', () => s.close(() => ok(true)))
    s.listen(port, '127.0.0.1')
  })
async function sparePort() {
  for (let p = 5461; p < 5500; p++) if (!AVOID.has(p) && (await free(p))) return p
  throw new Error('no spare port in 5461–5499')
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
const MAX_S = Number(arg('max', 300))
const hard = setTimeout(async () => {
  console.error(`site-shots: timed out after ${MAX_S} s`)
  await shutdown()
  process.exit(2)
}, MAX_S * 1000)

const errors = []
let code = 0
try {
  const port = await sparePort()
  server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port, strictPort: true, host: '127.0.0.1', open: false } })
  await server.listen()
  const profile = `/tmp/cym-site-profile-${port}` // its own, so runs side by side don't share one
  rmSync(profile, { recursive: true, force: true })
  browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: profile,
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      `--window-size=${W},${H}`,
      ...(MIC ? ['--use-fake-device-for-media-stream', ...(DENY ? [] : ['--use-fake-ui-for-media-stream'])] : []),
      ...(MIC_FILE ? [`--use-file-for-fake-audio-capture=${MIC_FILE}`, '--disable-features=AudioServiceSandbox'] : []),
    ],
  })
  const base = `http://127.0.0.1:${port}`
  const ctx = browser.defaultBrowserContext()
  if (DENY) await ctx.overridePermissions(base, [])
  else if (MIC) await ctx.overridePermissions(base, ['microphone'])
  const page = await browser.newPage()
  await page.setViewport(PHONE ? { width: W, height: H, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: W, height: H, deviceScaleFactor: 2 })
  const cdp = await page.createCDPSession()
  if (PHONE) await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 62, topMax: 62, bottom: 34, bottomMax: 34, left: 0, leftMax: 0, right: 0, rightMax: 0 } })
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: DARK ? 'dark' : 'light' },
    { name: 'prefers-reduced-motion', value: REDUCE ? 'reduce' : 'no-preference' },
  ])
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: OUT }).catch(() => {})
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 600)}`)
  })
  await page.goto(`${base}/site/${QUERY ? `?${QUERY}` : ''}`, { waitUntil: 'load', timeout: 60000 })
  await page.waitForFunction('window.__siteView && window.__rig', { timeout: 30000 })
  let n = 0
  let mouseAt = { x: 0, y: 0 }
  const el = async (sel) => {
    const h = await page.$(sel)
    if (!h) throw new Error(`no ${sel}`)
    return h
  }
  for (const step of STEPS) {
    const i = step.indexOf(':')
    const op = i < 0 ? step : step.slice(0, i)
    const v = i < 0 ? '' : step.slice(i + 1).trim()
    const t0 = Date.now()
    if (op === 'wait') await sleep(Number(v))
    else if (op === 'shot') {
      const file = join(OUT, `${String(n++).padStart(2, '0')}-${v || 'shot'}.png`)
      await page.screenshot({ path: file, captureBeyondViewport: false })
      console.log(`shot ${file}`)
    } else if (op === 'click') await (await el(v)).click()
    else if (op === 'tap') await (await el(v)).tap()
    else if (op === 'hover') await (await el(v)).hover()
    else if (op === 'key') await page.keyboard.press(v)
    else if (op === 'eval') console.log(`eval ${v}:`, JSON.stringify(await page.evaluate(v)))
    else if (op === 'until') await page.waitForFunction(v, { timeout: 30000, polling: 50 })
    else if (op === 'size') {
      const [w, h] = v.split('x').map(Number)
      await page.setViewport({ ...page.viewport(), width: w, height: h })
    } else if (op === 'mouse') {
      const [verb, ...rest] = v.split(' ')
      if (verb === 'down') await page.mouse.down()
      else if (verb === 'up') await page.mouse.up()
      else if (verb === 'to') {
        const [x, y] = rest.map(Number)
        await page.mouse.move(x, y, { steps: 6 })
        mouseAt = { x, y }
      } else if (verb === 'by') {
        const [dx, dy] = rest.map(Number)
        for (let k = 1; k <= 16; k++) await page.mouse.move(mouseAt.x + (dx * k) / 16, mouseAt.y + (dy * k) / 16)
        mouseAt = { x: mouseAt.x + dx, y: mouseAt.y + dy }
      } else throw new Error(`unknown mouse step ${v}`)
    } else throw new Error(`unknown step ${step}`)
    const ms = Date.now() - t0
    if (ms > 1500 && op !== 'wait') console.log(`  ${op} took ${ms} ms`)
  }
} catch (e) {
  console.error(`site-shots: ${e.message}`)
  code = 1
} finally {
  clearTimeout(hard)
  if (errors.length) console.log(`page errors:\n  ${errors.join('\n  ')}`)
  await shutdown()
  process.exit(code)
}
