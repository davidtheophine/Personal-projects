// Screenshots of the labs on the Mac's GPU, for Claude to look at. Starts its own Vite server on a
// spare port, drives headless Chrome (ANGLE Metal), on scratch files only, then closes everything.
// Every wait is bounded; nothing is left running.
//
//   node scripts/shot.mjs [--page rig|looks|wall|gallery|writer] [--steps "template:Tuned; play:voice; wait:6000; shot:tuned"]
//   (set:{json} changes the rig's design, as a control would; wall:{json} sets the Wall; until:<js>
//   waits for an expression to be true, say until:window.__rig.bow?.move)
//                         [--out /tmp/cymatics-shots] [--size 1440x900] [--mic: a fake microphone]
//                         [--mic-file <abs .wav>: the fake microphone sings that file, looped]
//                         [--max 480: seconds before it gives up]
//                         [--keep-scratch: the Writer's scratch rolls stay from the last run]
//
// Steps (semicolon-separated):
//   template:<label>   click a template in the sidebar       play:<mic|voice|chord|drums|sweep|tone>
//   view:<label>       click a view (Schematic + Sand, Sand…) click:<text>   any button by its text
//   wait:<ms>          shot:<name>  (a full screenshot)      eval:<js>      run in the page, print it
//   seek:<seconds>     the clip's playhead                   key:<key>      press a key
//   file:<abs path>    a sound file, as File… would open it
//   wall:<json>        the Wall's settings (--page wall), e.g. wall:{"tiles":"print","rule":"turn"}
//   preset:<label>     click a preset at the top of the controls (Lace, Mandala…, Custom)
//   goto:<page>        another page of the app, still on scratch (goto:gallery.html): photographs
//                      taken in the rig stay in the scratch Gallery for the rest of the run
//   downloads:<dir>    downloads (the Gallery's Download PNG) go into this folder
//   hover:<sel>|<text> rest the pointer on the element with that text (hover:.x-presets button|Lace)
//   drag:<sel>|<n>|<dx> press on the n-th element matching sel, move dx CSS px sideways, let go
//                      (drag:.dk-cut|1|-40 moves Split at's second cut; dx 0 is a click)
//   mouse:to <js>      move the real pointer to the [x, y] the expression gives (mouse:to window.__writer.point('key'))
//   mouse:by <dx> <dy> move it that far, in 16 steps      mouse:down · mouse:up   press or let go
//   wheel:<dx> <dy>    a wheel turn where the pointer is
// play:mic clicks Mic (or Start mic) and needs --mic (or --mic-file). The test signals aren't in the dock any more
// (it has Mic and File only): play:voice plays one from code, as the checks always may.
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync } from 'node:fs'
import { createServer as netServer } from 'node:net'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : def
}
const PAGE = arg('page', 'rig')
const MIC_FILE = arg('mic-file', '')
const OUT = resolve(arg('out', '/tmp/cymatics-shots'))
const [W, H] = arg('size', '1440x900').split('x').map(Number)
const STEPS = arg('steps', 'wait:2500; shot:rig-start; play:voice; wait:6000; shot:rig-voice')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean)
mkdirSync(OUT, { recursive: true })
// a fresh scratch lab every run (the scratch files are Claude's; David's data/ is never touched)
rmSync(join(root, '.lab', PAGE === 'looks' ? 'looks' : 'patterns', 'scratch'), { recursive: true, force: true })
if (PAGE === 'writer' && !process.argv.includes('--keep-scratch')) rmSync(join(root, '.lab', 'writer', 'scratch'), { recursive: true, force: true })

const AVOID = new Set([5190, 5178, 8081])
const free = (port) =>
  new Promise((ok) => {
    const s = netServer()
    s.once('error', () => ok(false))
    s.once('listening', () => s.close(() => ok(true)))
    s.listen(port, '127.0.0.1')
  })
async function sparePort() {
  for (let p = 5421; p < 5460; p++) if (!AVOID.has(p) && (await free(p))) return p
  throw new Error('no spare port in 5421–5459')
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
const MAX_S = Number(arg('max', 480)) // --max <seconds>: the whole run's limit
const hard = setTimeout(async () => {
  console.error(`shot: timed out after ${MAX_S} s`)
  await shutdown()
  process.exit(2)
}, MAX_S * 1000)

const errors = []
let code = 0
try {
  const port = await sparePort()
  server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port, strictPort: true, host: '127.0.0.1', open: false } })
  await server.listen()
  // a fresh profile every run: the lab keeps its panels' layout in localStorage
  rmSync('/tmp/cymatics-shot-profile', { recursive: true, force: true })
  browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: '/tmp/cymatics-shot-profile',
    // --mic: Chrome's fake microphone (a steady beep), granted without a prompt; --mic-file <abs .wav>
    // sings that file into it instead, on a loop (16-bit PCM)
    args: [
      '--use-angle=metal',
      '--enable-gpu',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
      `--window-size=${W},${H}`,
      ...(process.argv.includes('--mic') || MIC_FILE ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] : []),
      ...(MIC_FILE ? [`--use-file-for-fake-audio-capture=${MIC_FILE}`, '--disable-features=AudioServiceSandbox'] : []),
    ],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text().slice(0, 600)}`)
  })
  const url = `http://127.0.0.1:${port}/${PAGE === 'rig' ? 'rig.html' : PAGE === 'looks' ? 'index.html' : `${PAGE}.html`}?scratch=1`
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  const readyFor = (name) => (name.startsWith('wall') ? 'window.__wallView && window.__wall' : name.startsWith('gallery') ? 'window.__gallery' : name.startsWith('writer') ? 'window.__writerView && window.__writer' : 'window.__lab && window.__lab.doc')
  await page.waitForFunction(readyFor(PAGE), { timeout: 30000 })
  const clickText = async (sel, text) => {
    const ok = await page.evaluate(
      (sel, text) => {
        const el = [...document.querySelectorAll(sel)].find((e) => e.textContent.trim() === text || e.textContent.trim().startsWith(text))
        if (!el) return false
        el.scrollIntoView({ block: 'center' })
        el.click()
        return true
      },
      sel,
      text,
    )
    if (!ok) throw new Error(`no ${sel} with text “${text}”`)
  }
  let mouseAt = { x: 0, y: 0 }
  for (const step of STEPS) {
    const i = step.indexOf(':')
    const op = step.slice(0, i)
    const v = step.slice(i + 1).trim()
    const t0 = Date.now()
    if (op === 'wait') await sleep(Number(v))
    else if (op === 'template') {
      await clickText('.x-side-tabs button', 'Templates')
      await clickText('.x-side .x-item', v)
    }
    else if (op === 'view') await clickText('.x-viewbar button', v)
    else if (op === 'preset') await clickText('.x-presets button', v)
    else if (op === 'hover') {
      const [sel, text] = v.split('|')
      const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)].find((e) => e.textContent.trim().startsWith(text)), sel, text)
      if (!h.asElement()) throw new Error(`no ${sel} with text “${text}”`)
      await h.asElement().hover()
    }
    else if (op === 'drag') {
      const [sel, n, dx] = v.split('|')
      const box = await page.evaluate((sel, n) => {
        const el = document.querySelectorAll(sel)[Number(n)]
        if (!el) return null
        el.scrollIntoView({ block: 'center' })
        const r = el.getBoundingClientRect()
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
      }, sel, n)
      if (!box) throw new Error(`no ${sel} #${n}`)
      await page.mouse.move(box.x, box.y)
      await page.mouse.down()
      for (let k = 1; k <= 12; k++) await page.mouse.move(box.x + (Number(dx) * k) / 12, box.y)
      await page.mouse.up()
    }
    else if (op === 'goto') {
      await page.goto(`http://127.0.0.1:${port}/${v}?scratch=1`, { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction(readyFor(v), { timeout: 30000 })
    } else if (op === 'downloads') {
      mkdirSync(v, { recursive: true })
      const cdp = await browser.target().createCDPSession()
      await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: resolve(v) })
    }
    else if (op === 'mouse') {
      const [verb, ...rest] = v.split(' ')
      if (verb === 'down') await page.mouse.down()
      else if (verb === 'up') await page.mouse.up()
      else if (verb === 'to') {
        const p = await page.evaluate(rest.join(' '))
        if (!Array.isArray(p)) throw new Error(`mouse:to got ${JSON.stringify(p)}`)
        await page.mouse.move(p[0], p[1], { steps: 6 })
        mouseAt = { x: p[0], y: p[1] }
      } else if (verb === 'by') {
        const [dx, dy] = rest.map(Number)
        for (let k = 1; k <= 16; k++) await page.mouse.move(mouseAt.x + (dx * k) / 16, mouseAt.y + (dy * k) / 16)
        mouseAt = { x: mouseAt.x + dx, y: mouseAt.y + dy }
      } else throw new Error(`unknown mouse step ${v}`)
    } else if (op === 'wheel') {
      const [deltaX, deltaY] = v.split(' ').map(Number)
      await page.mouse.wheel({ deltaX, deltaY })
    }
    else if (op === 'click') await clickText('button', v)
    else if (op === 'play') {
      if (v === 'mic') {
        // a real click, as the AudioContext and the mic want a gesture
        const handle = await page.evaluateHandle(() => [...document.querySelectorAll('.rig-sources button, .live-mic button')].find((e) => ['Mic', 'Start mic'].includes(e.textContent.trim())))
        if (!handle.asElement()) throw new Error('no Mic button')
        await handle.asElement().click()
      } else {
        // a test signal, from code (Chrome runs with --autoplay-policy=no-user-gesture-required)
        const ok = await page.evaluate((name) => (window.__rig ? (window.__rig.play('signal', name), true) : false), v)
        if (!ok) throw new Error('no session to play on')
      }
    } else if (op === 'file') {
      const input = await page.$('input[type=file]')
      if (!input) throw new Error('no file input')
      await input.uploadFile(v)
    } else if (op === 'seek') await page.evaluate((t) => window.__rig.seek(t), Number(v))
    else if (op === 'key') await page.keyboard.press(v)
    else if (op === 'wall') await page.evaluate((patch) => window.__wall.set(JSON.parse(patch)), v)
    else if (op === 'set') await page.evaluate((patch) => window.__lab.set(JSON.parse(patch)), v)
    else if (op === 'until') await page.waitForFunction(v, { timeout: 30000, polling: 50 })
    else if (op === 'eval') console.log(`eval ${v}:`, JSON.stringify(await page.evaluate(v)))
    else if (op === 'shot') {
      const file = join(OUT, `${v}.png`)
      await page.screenshot({ path: file, captureBeyondViewport: false })
      console.log(`shot ${file}`)
    } else throw new Error(`unknown step ${step}`)
    if (op !== 'wait' && Date.now() - t0 > 2000) console.log(`  (${step} took ${Date.now() - t0} ms)`)
  }
  const state = await page.evaluate(() => {
    const r = window.__rig
    return r ? { playing: r.playing, source: r.source, loaded: r.loaded ? { modes: r.loaded.plates[0].modes.length, res: r.loaded.res.length } : null, stats: r.stats, plates: r.plateLive, error: r.error, gpu: null } : null
  })
  console.log('rig:', JSON.stringify(state))
} catch (e) {
  console.error('shot failed:', e.message)
  code = 1
} finally {
  if (errors.length) console.log(`page errors (${errors.length}):\n  ${[...new Set(errors)].slice(0, 20).join('\n  ')}`)
  clearTimeout(hard)
  await shutdown()
  process.exit(code)
}
