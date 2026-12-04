// The Stamp Lab's field (the Board) driven headless and checked: it draws every stamp round one in
// the middle; a throw, a two-finger slide and the arrow keys all land a stamp dead centre; zoomed
// out, hundreds draw inside the frame budget; every arrangement keeps the stamp in focus; Stamps,
// Envelopes and Mixed each draw, no stamp beside its own envelope; no print is made while it moves;
// the heap stays flat; pressing a stamp opens it (the stage, the panel), its dials change it, S
// saves it, Esc brings it back to its place in focus; and David's own files are untouched.
//   node scripts/field-flow.mjs [outDir]      (the studio must be running: npm run dev;
//   BASE=http://localhost:5191 for another port)
// Part one runs on ?readonly (his real collection, nothing written); part two on ?scratch.
import puppeteer from 'puppeteer-core'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const app = join(dirname(fileURLToPath(import.meta.url)), '../..')
const dir = process.argv[2] || '/tmp/letter-shelf-field-flow'
mkdirSync(dir, { recursive: true })
const HIS = ['src/look/stampLab.json', 'src/look/savedStamps.json', 'src/look/art/picks.json'].map((f) => join(app, f))
const print = (f) => (existsSync(f) ? createHash('sha1').update(readFileSync(f)).digest('hex') : 'none')
const before = HIS.map(print)
const scratch = (f) => {
  try {
    return JSON.parse(readFileSync(join(app, '.cache/lab-scratch', f), 'utf8'))
  } catch {
    return {}
  }
}
const base = process.env.BASE || 'http://localhost:5178'

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const p95 = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : 0
}

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-field-flow-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.stack || e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

const open = async (mode) => {
  await page.goto(`${base}/lab.html?${mode}`, { waitUntil: 'load' })
  await page.waitForSelector('.x-top', { timeout: 120000 })
  await wait(600)
  await page.evaluate(() => window.__lab.setMode('board'))
  await page.waitForFunction(() => window.__field && window.__field.items() > 0, { timeout: 60000, polling: 200 })
  // from the field as it first is (not as he left it: readonly never writes his)
  await page.evaluate(() => {
    window.__lab.resetField()
    window.__lab.setFilter('all')
    window.__lab.setGround('#0B0B0C')
  })
  await wait(300)
  await page.evaluate(() => window.__field.setCamera(0, 0, 1))
  await wait(200)
}
const settled = () => page.waitForFunction(() => !window.__field.moving(), { timeout: 15000, polling: 50 }).catch(() => {})
// (two frames first, so the flag is the field as it is now)
const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
const printed = async () => {
  await frames()
  await page.waitForFunction(() => window.__fieldDone === true && !window.__field.moving(), { timeout: 90000, polling: 200 }).catch(() => {})
}
const area = async () => page.evaluate(() => {
  const r = document.querySelector('.x-plane').getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }
})
// the stamp in focus: how far its centre is from the field's middle (px)
const offCentre = async () => page.evaluate(() => {
  const f = window.__field.focusItem()
  const s = window.__field.seedAt(f.n)
  const r = document.querySelector('.x-plane').getBoundingClientRect()
  return s ? Math.hypot(s.x - r.width / 2, s.y - r.height / 2) : Infinity
})

// --- part one: his collection, read only ---
await open('readonly')
await printed()
const first = await page.evaluate(() => ({ n: window.__field.items(), drawn: window.__field.list().length, focus: window.__field.focusItem() }))
check(first.n >= 20 && first.drawn >= 6, `the field draws his stamps round one in the middle (${first.n} stamps, ${first.drawn} in view)`)
check(first.focus && first.focus.n === 0, 'it opens on the one in the middle')
await page.screenshot({ path: `${dir}/field.png` })

// a throw: it glides, and lands with a stamp dead centre
const A = await area()
await page.mouse.move(A.cx + 200, A.cy + 120)
await page.mouse.down()
for (let i = 1; i <= 10; i++) {
  await page.mouse.move(A.cx + 200 - i * 34, A.cy + 120 - i * 21)
  await wait(8)
}
await page.mouse.up()
await wait(60)
const gliding = await page.evaluate(() => window.__field.moving())
await settled()
const landed = await offCentre()
check(gliding, 'a throw keeps going once let go')
check(landed < 0.5, `it lands with a stamp dead centre (${landed.toFixed(3)} px off)`)
const afterThrow = await page.evaluate(() => window.__field.focusItem())
check(afterThrow.n !== 0, `the throw moved it on (now seed ${afterThrow.n})`)

// two fingers slide it; it settles on a stamp once they stop
await page.mouse.move(A.cx, A.cy)
for (let k = 0; k < 5; k++) {
  await page.mouse.wheel({ deltaX: 37, deltaY: 23 })
  await wait(16)
}
await wait(500)
await settled()
check((await offCentre()) < 0.5, 'a two-finger slide settles on a stamp')

// the arrow keys step to the next stamp that way
const k0 = await page.evaluate(() => window.__field.focusItem().n)
await page.keyboard.press('ArrowRight')
await settled()
const k1 = await page.evaluate(() => window.__field.focusItem().n)
check(k1 !== k0 && (await offCentre()) < 0.5, `→ steps to the next stamp along (${k0} → ${k1})`)
await page.keyboard.press('Home')
await settled()
check((await page.evaluate(() => window.__field.focusItem().n)) === 0, 'Home goes back to the middle')

// zoomed out as far as it goes (not far: his ask), the one in focus still far the biggest, nothing
// upside down, and inside the frame budget
await page.evaluate(() => window.__field.clearFrames())
for (let i = 0; i < 30; i++) {
  await page.mouse.move(A.cx, A.cy)
  await page.mouse.wheel({ deltaY: 40 })
  await page.keyboard.down('Control')
  await page.mouse.wheel({ deltaY: 60 })
  await page.keyboard.up('Control')
  await wait(10)
}
await wait(400)
await settled()
await printed()
const far = await page.evaluate(() => {
  const list = window.__field.list()
  const f = list.find((e) => e.d < 1e-6) || list[list.length - 1]
  const others = list.filter((e) => e !== f).sort((a, b) => a.d - b.d)
  // (by area, so a wide stamp beside a tall one compares fairly)
  const big = (e) => Math.sqrt(e.w * e.h)
  // (against the middle of its six nearest: one odd format beside it doesn't decide it)
  const six = others.slice(0, 6).map(big).sort((a, b) => a - b)
  const median = (six[2] + six[3]) / 2
  return { drawn: list.length, zoom: window.__field.camera().zoom, ratio: big(f) / median, maxTurn: Math.max(...list.map((e) => Math.abs(e.rot || 0))) }
})
check(Math.abs(far.zoom - 0.5) < 0.02, `⌘-scroll zooms out only so far (stops at ${far.zoom.toFixed(2)}×)`)
check(far.drawn >= 30, `zoomed out, more of them show (${far.drawn})`)
check(far.ratio >= 2.2, `zoomed out, the one in focus is still far the biggest (${far.ratio.toFixed(1)}× its neighbours)`)
check(far.maxTurn <= Math.PI / 2 + 1e-9, `nothing is upside down (the most turned: ${((far.maxTurn * 180) / Math.PI).toFixed(0)}°)`)
await page.screenshot({ path: `${dir}/zoomed-out.png` })
await page.evaluate(() => window.__field.clearFrames())
await page.mouse.move(A.cx + 150, A.cy)
await page.mouse.down()
for (let i = 0; i < 40; i++) {
  await page.mouse.move(A.cx + 150 - i * 8, A.cy + Math.sin(i / 5) * 40)
  await wait(16)
}
await page.mouse.up()
await settled()
const farFrames = await page.evaluate(() => window.__field.frames())
check(p95(farFrames) <= 12, `panning ${far.drawn} stamps: p95 ${p95(farFrames).toFixed(2)} ms a frame (≤ 12)`)
await page.evaluate(() => window.__field.setCamera(0, 0, 1))
await settled()
await page.evaluate(() => window.__field.clearFrames())
await page.mouse.move(A.cx + 150, A.cy)
await page.mouse.down()
for (let i = 0; i < 40; i++) {
  await page.mouse.move(A.cx + 150 - i * 8, A.cy + Math.sin(i / 5) * 40)
  await wait(16)
}
await page.mouse.up()
await settled()
const nearFrames = await page.evaluate(() => window.__field.frames())
check(p95(nearFrames) <= 4, `panning at 1×: p95 ${p95(nearFrames).toFixed(2)} ms a frame (≤ 4)`)

// Does any stamp on screen reach another? Each is a turned rectangle: two of them touch when no
// axis of either separates them (the separating-axis test). The depth is given as a share of the
// smaller one's short side, so a hairline from rounding doesn't count as an overlap.
const overlapIn = (page) =>
  page.evaluate(() => {
    const corners = (e) => {
      const c = Math.cos(e.rot || 0)
      const s = Math.sin(e.rot || 0)
      const hw = e.w / 2
      const hh = e.h / 2
      return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [e.x + x * c - y * s, e.y + x * s + y * c])
    }
    const axes = (e) => {
      const c = Math.cos(e.rot || 0)
      const s = Math.sin(e.rot || 0)
      return [[c, s], [-s, c]]
    }
    const depth = (a, b) => {
      const ca = corners(a)
      const cb = corners(b)
      let min = Infinity
      for (const ax of [...axes(a), ...axes(b)]) {
        const pa = ca.map(([x, y]) => x * ax[0] + y * ax[1])
        const pb = cb.map(([x, y]) => x * ax[0] + y * ax[1])
        const o = Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb))
        if (o <= 0) return 0
        if (o < min) min = o
      }
      return min
    }
    const list = window.__field.list().filter((e) => e.w > 6)
    let worst = 0
    let n = 0
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const d = depth(list[i], list[j])
        if (d <= 1) continue
        n++
        worst = Math.max(worst, d / Math.min(list[i].w, list[i].h, list[j].w, list[j].h))
      }
    return { n, worst: +worst.toFixed(3), of: list.length }
  })

// every arrangement keeps the stamp in focus (keys 1–5), and none puts a stamp beside a copy of
// itself or another print of its work
await page.keyboard.press('Home')
await settled()
for (const [key, kind] of [['2', 'rings'], ['3', 'honeycomb'], ['4', 'spiral'], ['5', 'grid'], ['6', 'masonry'], ['1', 'sunflower']]) {
  const was = await page.evaluate(() => window.__field.focusItem().id)
  await page.keyboard.press(key)
  await wait(80)
  await settled()
  const now = await page.evaluate(() => ({ arr: window.__field.arrangement(), id: window.__field.focusItem().id }))
  const pairs = await page.evaluate(() => window.__field.neighbours(3000))
  const works = await page.evaluate(() => Object.fromEntries(window.__field.list().map((e) => [e.id, e.work])))
  const same = pairs.filter(([a, b]) => a === b).length
  check(now.arr === kind && now.id === was, `${kind}: the stamp in focus stays in focus`)
  check(same === 0, `${kind}: no stamp beside a copy of itself (${pairs.length} neighbours)`)
  const turned = await page.evaluate(() => Math.max(...window.__field.list().map((e) => Math.abs(e.rot || 0))))
  check(turned <= Math.PI / 2 + 1e-9, `${kind}: nothing upside down`)
  // nothing touches the next, at the closest zoom, at rest and far out (his ask, 2026-12-04)
  let over = { n: 0, worst: 0, of: 0 }
  let seen = 0
  for (const z of [1, 0.62, 1.8]) {
    await page.evaluate((zz) => window.__field.setCamera(0, 0, zz), z)
    await wait(160)
    await settled()
    const o = await overlapIn(page)
    seen += o.of
    if (o.worst > over.worst) over = o
  }
  check(over.n === 0, `${kind}: no stamp reaches another (${seen} tested over three zooms${over.n ? `, ${over.n} touching, worst ${(over.worst * 100).toFixed(0)}%` : ''})`)
  await page.evaluate(() => window.__field.setCamera(0, 0, 1))
  await wait(120)
  await settled()
  await page.screenshot({ path: `${dir}/arrange-${kind}.png` })
  void works
}

// Stamps, Envelopes, Mixed
for (const show of ['envelopes', 'mixed', 'stamps']) {
  await page.evaluate((s) => window.__lab.setField({ show: s }), show)
  await wait(150)
  await settled()
  await printed()
  const v = await page.evaluate(() => ({ list: window.__field.list(), n: window.__field.items() }))
  const kinds = new Set(v.list.map((e) => e.kind))
  const want = show === 'mixed' ? ['stamp', 'envelope'] : [show === 'envelopes' ? 'envelope' : 'stamp']
  check(want.every((k) => kinds.has(k)) && kinds.size === want.length && v.list.every((e) => e.printed), `${show}: draws ${[...kinds].join(' and ')} (${v.list.length} in view, all printed)`)
  if (show === 'mixed') {
    const pairs = await page.evaluate(() => window.__field.neighbours(3000))
    const own = pairs.filter(([a, b]) => a.replace(/\|e$/, '') === b.replace(/\|e$/, '')).length
    check(own === 0, `mixed: no stamp beside its own envelope (${pairs.length} neighbours)`)
  }
  await page.screenshot({ path: `${dir}/show-${show}.png` })
}

// envelopes: zoomed out less far still
await page.evaluate(() => window.__lab.setField({ show: 'envelopes' }))
await wait(200)
await settled()
for (let i = 0; i < 20; i++) {
  await page.mouse.move(A.cx, A.cy)
  await page.keyboard.down('Control')
  await page.mouse.wheel({ deltaY: 80 })
  await page.keyboard.up('Control')
  await wait(10)
}
await wait(400)
await settled()
const envZoom = await page.evaluate(() => window.__field.camera().zoom)
check(Math.abs(envZoom - 0.62) < 0.02, `envelopes zoom out less far (stop at ${envZoom.toFixed(2)}×)`)
await page.evaluate(() => window.__field.setCamera(0, 0, 1))
await page.evaluate(() => window.__lab.setField({ show: 'stamps' }))
await wait(200)
await settled()

// no print is made while it moves (a new envelope look: every envelope needs printing again)
await page.evaluate(() => window.__lab.setField({ show: 'envelopes', envelopes: 'parcelPost' }))
await wait(30)
const p0 = await page.evaluate(() => window.__field.prints().printed)
await page.mouse.move(A.cx + 100, A.cy)
await page.mouse.down()
for (let i = 0; i < 25; i++) {
  await page.mouse.move(A.cx + 100 - i * 6, A.cy + i * 2)
  await wait(16)
}
const p1 = await page.evaluate(() => window.__field.prints().printed)
await page.mouse.up()
await settled()
await printed()
const p2 = await page.evaluate(() => window.__field.prints().printed)
check(p1 - p0 <= 1 && p2 > p1, `no prints while dragging (${p1 - p0} during, ${p2 - p1} once it rested)`)

// the heap stays flat: every envelope printed in two more looks
const heaps = []
for (const look of ['skyVellum', 'archive', 'smokeGlassine']) {
  await page.evaluate((l) => window.__lab.setField({ envelopes: l }), look)
  await wait(100)
  await printed()
  await wait(300)
  heaps.push(await page.evaluate(() => window.__field.heapMB()))
}
check(heaps[2] < 900 && heaps[2] - heaps[1] < 80, `the heap stays flat as envelopes print (${heaps.map((h) => Math.round(h)).join(' → ')} MB)`)
await page.evaluate(() => window.__lab.setField({ show: 'stamps', envelopes: 'mixed' }))
await wait(150)
await settled()

// a trip to the Studio keeps the camera
await page.keyboard.press('ArrowDown')
await settled()
const cam0 = await page.evaluate(() => window.__field.camera())
await page.evaluate(() => window.__lab.setMode('studio'))
await wait(400)
await page.evaluate(() => window.__lab.setMode('board'))
await page.waitForFunction(() => window.__field && window.__field.items() > 0, { timeout: 30000 })
await wait(300)
const cam1 = await page.evaluate(() => window.__field.camera())
check(Math.hypot(cam1.x - cam0.x, cam1.y - cam0.y) < 1e-6 && Math.abs(cam1.zoom - cam0.zoom) < 1e-6, 'coming back from the Studio, the field is where it was')

// --- part two: scratch files, for opening, editing and saving ---
await fetch(`${base}/__studio/stamplab?scratch=1`, { method: 'POST', body: '{}' })
await fetch(`${base}/__studio/stamps/saved?scratch=1`, { method: 'POST', body: JSON.stringify({ stamps: [] }) })
await open('scratch')
await printed()
await page.keyboard.press('Home')
await settled()
const pick = await page.evaluate(() => {
  const list = window.__field.list()
  const r = document.querySelector('.x-plane').getBoundingClientRect()
  const e = [...list].sort((a, b) => Math.hypot(a.x - r.width / 2, a.y - r.height / 2) - Math.hypot(b.x - r.width / 2, b.y - r.height / 2))[2]
  return { x: r.left + e.x, y: r.top + e.y, id: e.id, n: e.n }
})
await page.mouse.click(pick.x, pick.y)
await page.waitForFunction(() => document.querySelector('.x-focus.open.ready'), { timeout: 20000, polling: 100 }).catch(() => {})
const opened = await page.evaluate(() => ({ focus: window.__lab.focus() && window.__lab.focus().id, sections: [...document.querySelectorAll('.x-panel .x-section h3')].map((h) => h.textContent), stage: !!document.querySelector('.x-focus-stage canvas') }))
check(opened.focus === pick.id && opened.stage && opened.sections.includes('Print') && opened.sections.includes('Words'), `pressing a stamp opens it: the stage, and its controls on the right (${opened.sections.length} sections)`)
await wait(400)
await page.screenshot({ path: `${dir}/open.png` })
// a dial changes the close-up
const stageBox = await (await page.$('.x-focus-stage')).boundingBox()
const shot = async () => createHash('sha1').update(await page.screenshot({ clip: stageBox })).digest('hex')
// (a print it isn't printed in already)
const proc0 = await page.evaluate(() => window.__lab.current().params?.process)
const [label, want] = proc0 === 4 ? ['Engraved', 5] : ['Duotone', 4]
const s0 = await shot()
const clicked = await page.evaluate((l) => {
  const b = [...document.querySelectorAll('.x-panel .x-choices button')].find((x) => x.textContent.trim() === l)
  b?.click()
  return !!b
}, label)
await page.waitForFunction((w) => window.__lab.current().params?.process === w, { timeout: 5000, polling: 50 }, want).catch(() => {})
// the stage redraws a frame or two later
let s1 = s0
for (let i = 0; i < 20 && s1 === s0; i++) {
  await wait(150)
  s1 = await shot()
}
const proc1 = await page.evaluate(() => window.__lab.current().params?.process)
check(clicked && s0 !== s1 && proc1 === want, `its controls change it on the stage (Print › ${label}: ${proc0} → ${proc1}${s0 === s1 ? ', the stage unchanged' : ''})`)
// S saves it (to the scratch file)
const saved0 = await page.evaluate(() => window.__lab.saved())
await page.keyboard.press('s')
await wait(700)
const saved1 = await page.evaluate(() => window.__lab.saved())
const file = scratch('savedStamps.json')
check(saved1 === saved0 + 1 && (file.stamps || []).length === saved1, `S saves it (${saved1} saved, in the scratch file too)`)
// ⌘Z steps back through its edits, never past its opening
await page.keyboard.down('Meta')
for (let i = 0; i < 6; i++) await page.keyboard.press('z')
await page.keyboard.up('Meta')
await wait(200)
check((await page.evaluate(() => window.__lab.focus() && window.__lab.focus().id)) === pick.id && (await page.evaluate(() => window.__lab.current().art)) === (await page.evaluate(() => window.__lab.focus().item.design.art)), '⌘Z undoes its edits but never past opening it')
// Esc: back to its place, in focus
await page.keyboard.press('Escape')
await page.waitForFunction(() => !window.__lab.focus(), { timeout: 20000, polling: 100 }).catch(() => {})
await settled()
const back = await page.evaluate(() => window.__field.focusItem())
check(back.id === pick.id && (await offCentre()) < 0.5, 'Esc brings it back to its place, in focus')
// an envelope opens on its envelope
await page.evaluate(() => window.__lab.setField({ show: 'envelopes' }))
await wait(150)
await settled()
await printed()
await page.keyboard.press('Enter')
await page.waitForFunction(() => document.querySelector('.x-focus.open.ready'), { timeout: 20000, polling: 100 }).catch(() => {})
const envView = await page.evaluate(() => [...document.querySelectorAll('.x-focus-foot .x-segmented button')].find((b) => b.classList.contains('on'))?.textContent)
check(/envelope/i.test(envView || ''), `an envelope opens on its envelope ("${envView}")`)
await page.screenshot({ path: `${dir}/open-envelope.png` })
await page.keyboard.press('Escape')
await page.waitForFunction(() => !window.__lab.focus(), { timeout: 20000, polling: 100 }).catch(() => {})

check(!errors.length, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
await browser.close()
const after = HIS.map(print)
check(after.every((h, i) => h === before[i]), 'David’s stampLab.json, savedStamps.json and picks.json are untouched')
console.log(fails ? `\n${fails} failed` : '\nall passed')
process.exit(fails ? 1 : 0)
