// A film of the Stamp Lab's Board: the field, its arrangements, Stamps / Envelopes / Mixed, and a
// stamp opened and edited. Made frame by frame on a clock of the page's own (performance.now, Date,
// timers, requestAnimationFrame and every CSS transition run on it), so every glide, morph and
// fade advances exactly one frame between shots: nothing stutters, nothing is skipped.
//   node scripts/field-video.mjs [out.mp4]     (the studio must be running: npm run dev;
//   BASE= for another port, FPS= (60), on ?readonly: his collection, nothing written)
import puppeteer from 'puppeteer-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'

const base = process.env.BASE || 'http://localhost:5178'
const out = process.argv[2] || '/tmp/stamp-field.mp4'
const FPS = Number(process.env.FPS || 60)
const FRAMES = '/tmp/stamp-field-frames'
rmSync(FRAMES, { recursive: true, force: true })
mkdirSync(FRAMES, { recursive: true })
mkdirSync(dirname(out), { recursive: true })

// the page's clock: real time until the film takes over, then only what advance() gives it
function clock() {
  const real = { setInterval: window.setInterval.bind(window), clearInterval: window.clearInterval.bind(window), now: performance.now.bind(performance), date: Date.now }
  let vt = real.now()
  const dateBase = real.date() - vt
  const timers = []
  let seq = 1
  window.setTimeout = (fn, ms = 0, ...args) => {
    const id = seq++
    timers.push({ id, at: vt + Math.max(0, Number(ms) || 0), fn, args, every: 0 })
    return id
  }
  window.setInterval = (fn, ms = 0, ...args) => {
    const id = seq++
    const every = Math.max(1, Number(ms) || 1)
    timers.push({ id, at: vt + every, fn, args, every })
    return id
  }
  window.clearTimeout = window.clearInterval = (id) => {
    const i = timers.findIndex((t) => t.id === id)
    if (i >= 0) timers.splice(i, 1)
  }
  let rafs = []
  window.requestAnimationFrame = (fn) => {
    const id = seq++
    rafs.push({ id, fn })
    return id
  }
  window.cancelAnimationFrame = (id) => {
    rafs = rafs.filter((r) => r.id !== id)
  }
  performance.now = () => vt
  Date.now = () => dateBase + vt
  const started = new WeakMap()
  const syncAnimations = () => {
    for (const a of document.getAnimations()) {
      if (!started.has(a)) started.set(a, vt - (Number(a.currentTime) || 0))
      try {
        a.pause()
        a.currentTime = Math.max(0, vt - started.get(a))
      } catch {}
    }
  }
  const step = (ms) => {
    const end = vt + ms
    // the timers due by the end of the step that were already waiting (one turn each, as a page
    // has: a chain of setTimeout(0) moves one link a frame)
    const before = seq
    for (;;) {
      timers.sort((a, b) => a.at - b.at || a.id - b.id)
      const t = timers.find((x) => x.at <= end && x.id < before)
      if (!t) break
      vt = Math.max(vt, t.at)
      if (t.every) t.at += t.every
      else timers.splice(timers.indexOf(t), 1)
      try {
        if (typeof t.fn === 'function') t.fn(...t.args)
      } catch (e) {
        console.error(e)
      }
    }
    vt = end
    const batch = rafs
    rafs = []
    for (const r of batch) {
      try {
        r.fn(vt)
      } catch (e) {
        console.error(e)
      }
    }
    syncAnimations()
  }
  const pump = real.setInterval(() => step(1000 / 60), 1000 / 60)
  window.__clock = {
    now: () => vt,
    takeOver: () => real.clearInterval(pump),
    advance(ms) {
      let left = ms
      while (left > 1e-6) {
        const d = Math.min(1000 / 60, left)
        step(d)
        left -= d
      }
    },
  }
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-field-video-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900', '--hide-scrollbars'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 4 / 3 },
})
const page = await browser.newPage()
page.on('pageerror', (e) => console.log('page error:', e.message))
await page.evaluateOnNewDocument(`(${clock.toString()})()`)
await page.goto(`${base}/lab.html?readonly&board`, { waitUntil: 'load' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// (before the film takes over the clock, time runs: poll from here, not with waitForFunction)
const until = async (fn, ms = 90000) => {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    if (await page.evaluate(fn).catch(() => false)) return true
    await sleep(120)
  }
  return false
}
await until(() => !!(window.__lab && window.__field && window.__field.items() > 0))
await page.evaluate(() => {
  window.__lab.resetField()
  window.__lab.setFilter('all')
  window.__lab.setGround('#0B0B0C')
  window.__lab.setField({ panel: false })
})
await sleep(400)

// every view the film shows, printed before it starts (so nothing prints on camera)
const warm = async (field, zooms) => {
  await page.evaluate((f) => window.__lab.setField(f), field)
  await sleep(250)
  for (const z of zooms) {
    await page.evaluate((zz) => window.__field.setCamera(0, 0, zz), z)
    await sleep(150)
    await until(() => window.__fieldDone === true && !window.__field.moving(), 60000)
  }
}
for (const arrangement of ['rings', 'honeycomb', 'grid', 'masonry', 'sunflower']) await warm({ arrangement, show: 'stamps' }, [1, 0.5])
await warm({ arrangement: 'sunflower', show: 'envelopes' }, [1, 0.7])
await warm({ arrangement: 'sunflower', show: 'mixed' }, [1, 0.7])
await warm({ arrangement: 'sunflower', show: 'stamps', panel: false }, [1])
await page.evaluate(() => window.__field.setCamera(0, 0, 1))
await sleep(600)
await page.evaluate(() => window.__clock.takeOver())

// --- the film ---
let n = 0
const settle = () => page.evaluate(() => new Promise((r) => {
  // a couple of turns for React to commit what the frame set off
  const ch = new MessageChannel()
  let k = 0
  ch.port1.onmessage = () => (++k < 3 ? ch.port2.postMessage(0) : r())
  ch.port2.postMessage(0)
}))
const frame = async () => {
  await page.evaluate((dt) => window.__clock.advance(dt), 1000 / FPS)
  await settle()
  await page.screenshot({ path: `${FRAMES}/${String(n++).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 93 })
}
const hold = async (sec) => {
  for (let i = 0; i < Math.round(sec * FPS); i++) await frame()
}
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const lerp = (a, b, t) => a + (b - a) * t
const camera = () => page.evaluate(() => window.__field.camera())
const seed = (k) => page.evaluate((m) => window.__field.seedXY(m), k)
// the camera along a path of points (flat tiles), zoom easing too
const move = async (path, sec, zoomTo = null) => {
  const c0 = await camera()
  const pts = [[c0.x, c0.y], ...path]
  const N = Math.round(sec * FPS)
  for (let i = 1; i <= N; i++) {
    const t = ease(i / N)
    const u = t * (pts.length - 1)
    const k = Math.min(pts.length - 2, Math.floor(u))
    const f = u - k
    const x = lerp(pts[k][0], pts[k + 1][0], f)
    const y = lerp(pts[k][1], pts[k + 1][1], f)
    const z = zoomTo === null ? c0.zoom : lerp(c0.zoom, zoomTo, t)
    await page.evaluate((a, b, c) => window.__field.setCamera(a, b, c), x, y, z)
    await frame()
  }
}
const area = await page.evaluate(() => {
  const r = document.querySelector('.x-plane').getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
})
// a throw by hand: down, a quick drag, let go (it glides and lands on its own)
const flick = async (dx, dy, frames = 9) => {
  const r = await page.evaluate(() => {
    const b = document.querySelector('.x-plane').getBoundingClientRect()
    return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
  })
  const x0 = r.x + 60
  const y0 = r.y + 40
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  for (let i = 1; i <= frames; i++) {
    await page.mouse.move(x0 + (dx * i) / frames, y0 + (dy * i) / frames)
    await frame()
  }
  await page.mouse.up()
}
const setField = (f) => page.evaluate((x) => window.__lab.setField(x), f)

console.log('filming…')
// 1. the sunflower, close: one big in the middle; moving, each turns upright as it grows into it
await hold(1.2)
const s3 = await seed(3)
const s8 = await seed(8)
const s5 = await seed(5)
await move([s3, s8], 3.2)
await hold(0.5)
await move([s5, [0, 0]], 2.6)
await hold(0.4)
// 2. a throw: it glides, and lands with a stamp dead centre
await flick(-330, -200)
await hold(1.6)
await flick(300, 230)
await hold(1.6)
// 3. zoomed out (only so far): the flower, the one in focus still the biggest
await move([[0, 0]], 2.4, 0.5)
await hold(1.2)
await move([[1.2, -0.6]], 2.2)
await hold(0.4)
await move([[0, 0]], 2.2, 1)
await hold(0.6)
// 4. the arrangements, the panel open: each stamp travels to its new place
await setField({ panel: true })
await hold(0.8)
for (const [arrangement, pan] of [
  ['rings', [1.5, 0.4]],
  ['honeycomb', [1, 0.866]],
  ['grid', [2, 1]],
  ['masonry', [1.6, 0.9]],
]) {
  await setField({ arrangement })
  await hold(1.2)
  await move([pan], 1.6)
  await move([[0, 0]], 1.4)
  await hold(0.3)
}
await move([[0, 0]], 1.6, 0.55)
await hold(1)
await move([[0, 0]], 1.4, 1)
await setField({ arrangement: 'sunflower' })
await hold(1.4)
// 5. Envelopes, then Mixed
await setField({ show: 'envelopes' })
await hold(1.2)
await move([[1.1, 0.6], [0, 0]], 3)
await setField({ show: 'mixed' })
await hold(1.2)
await move([[0.9, -0.8], [0, 0]], 3)
await setField({ show: 'stamps' })
await hold(1)
// 6. pressing into one: the stage, its own controls on the right; a print, a crop; back
const target = await page.evaluate(() => {
  const list = window.__field.list()
  const b = document.querySelector('.x-plane').getBoundingClientRect()
  const near = [...list].filter((e) => e.d > 0.5).sort((p, q) => p.d - q.d)[0]
  return { x: b.left + near.x, y: b.top + near.y }
})
await page.mouse.move(target.x, target.y)
await hold(0.3)
await page.mouse.down()
await frame()
await frame()
await page.mouse.up()
await hold(1.6)
const press = (label) =>
  page.evaluate((l) => {
    const b = [...document.querySelectorAll('.x-panel .x-choices button')].find((x) => x.textContent.trim() === l)
    b?.click()
    return !!b
  }, label)
await press('Duotone')
await hold(1.4)
await press('Riso')
await hold(1.4)
// the crop, dragged on the stage
const stage = await page.evaluate(() => {
  const b = document.querySelector('.x-focus-stage').getBoundingClientRect()
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
})
await page.mouse.move(stage.x, stage.y)
await page.mouse.down()
for (let i = 1; i <= 40; i++) {
  await page.mouse.move(stage.x - i * 2.2, stage.y - Math.sin(i / 8) * 18)
  await frame()
}
await page.mouse.up()
await hold(1)
// ⌘Z back through the edits (never past opening it): as it was, it goes home into its place
for (let i = 0; i < 4; i++) {
  await page.keyboard.down('Meta')
  await page.keyboard.press('z')
  await page.keyboard.up('Meta')
  await hold(0.35)
}
await hold(0.6)
await page.keyboard.press('Escape')
await hold(2.4)

await browser.close()
console.log(`${n} frames; encoding…`)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${FRAMES}/%05d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out])
console.log(`→ ${out} (${(n / FPS).toFixed(1)} s)`)
