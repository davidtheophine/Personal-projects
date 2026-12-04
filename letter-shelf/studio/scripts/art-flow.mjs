// The Stamp Lab driven headless on scratch files (?scratch: .cache/lab-scratch), and checked:
// the Board is an endless field of the works (drag, scroll and pinch round it; a click opens one, and Open in Studio takes it there); links pasted into the
// Artworks tab become works (one that isn't public domain says why); a work's stamp draws in
// colour with its credit; its suggestions are the same work in other looks and crops, none in an
// orange ink; dragging and scrolling crop it; Save keeps it, and the Board's Saved shows it — and
// David's own files (stampLab.json, savedStamps.json, art/picks.json) are untouched.
//   node scripts/art-flow.mjs [outDir]      (the studio must be running: npm run dev)
import puppeteer from 'puppeteer-core'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isOrange } from '../../src/look/posterArtworks.js'

const app = join(dirname(fileURLToPath(import.meta.url)), '../..')
const dir = process.argv[2] || '/tmp/letter-shelf-art-flow'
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
const post = (path, body) => fetch(`${base}${path}?scratch=1`, { method: 'POST', body: JSON.stringify(body) })
await post('/__studio/stamplab', {})
await post('/__studio/stamps/saved', { stamps: [] })

let fails = 0
const check = (ok, what) => {
  if (!ok) fails++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`)
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-art-flow-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto(`${base}/lab.html?scratch`, { waitUntil: 'load' })
await page.waitForSelector('.x-top', { timeout: 120000 })
await wait(1500)
const clickText = (sel, re) => page.evaluate((s, r) => [...document.querySelectorAll(s)].find((b) => new RegExp(r).test(b.textContent.trim()))?.click(), sel, re.source)

// the Board: an endless field of the works, to drag round (the field: Field.jsx, its own checks in
// field-flow.mjs)
await clickText('.x-title .x-segmented button', /^Board$/)
const fieldPrinted = async () => {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  await page.waitForFunction(() => window.__fieldDone === true && !window.__field.moving(), { timeout: 60000, polling: 200 }).catch(() => {})
}
await page.waitForFunction(() => window.__field && window.__field.items() > 0, { timeout: 60000 }).catch(() => {})
await fieldPrinted()
const inView = () => page.evaluate(() => window.__field.list())
const board = await inView()
check(board.length >= 6 && board.every((e) => e.printed), `the Board fills the screen with stamps, one big in the middle (${board.length} drawn)`)
const boardCities = [...new Set(board.map((e) => e.city))]
check(boardCities.length >= 3, `its stamps come from all over (${boardCities.join(', ')})`)
await page.screenshot({ path: `${dir}/board.png` })
const area = await (await page.$('.x-board')).boundingBox()
const camAt = () => page.evaluate(() => JSON.stringify(window.__field.camera()))
const t0 = await camAt()
await page.mouse.move(area.x + area.width * 0.6, area.y + area.height * 0.6)
await page.mouse.down()
await page.mouse.move(area.x + area.width * 0.3, area.y + area.height * 0.35, { steps: 12 })
await page.mouse.up()
await wait(900)
check((await camAt()) !== t0, 'dragging moves round the field')
// a long way off: still stamps, all of them drawn
for (let k = 0; k < 6; k++) {
  await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5)
  await page.mouse.wheel({ deltaX: 900, deltaY: 700 })
  await wait(150)
}
await wait(600)
await fieldPrinted()
const far = await inView()
check(far.length >= 6 && far.every((e) => e.printed), `far off, it's still stamps (${far.filter((e) => e.printed).length} of ${far.length})`)
await page.screenshot({ path: `${dir}/board-far.png` })
// pinch: zoom out
await page.mouse.move(area.x + area.width * 0.5, area.y + area.height * 0.5)
await page.keyboard.down('Control')
await page.mouse.wheel({ deltaY: 60 })
await page.keyboard.up('Control')
await wait(800)
const zoomed = (await inView()).length
check(zoomed > far.length, `pinching out shows more of it (${far.length} → ${zoomed})`)
// a click on a stamp opens it on the field; Open in Studio takes it to the Studio
await page.keyboard.press('Enter')
await page.waitForFunction(() => document.querySelector('.x-focus.open.ready'), { timeout: 20000, polling: 100 }).catch(() => {})
check(!!(await page.$('.x-focus.open .x-focus-stage canvas')), 'Enter opens the stamp in focus, on the field')
await clickText('.x-focus-foot button', /Open in Studio/)
await wait(1200)
const opened = await page.evaluate(() => ({ studio: !!document.querySelector('.x-main .x-stage'), name: document.querySelector('.x-main-foot strong')?.textContent }))
check(opened.studio && !!opened.name, `Open in Studio takes it there: ${opened.name}`)
const sender = await page.evaluate(() => document.querySelector('.x-preview-as select')?.value)
check(!!sender, `… previewed as its own sender (${sender})`)

// links in: one that's fine, one that isn't public domain
await clickText('.x-side-tabs button', /Artworks/)
await wait(500)
await page.type('.x-paste textarea', 'https://www.metmuseum.org/art/collection/search/56940\nhttps://www.metmuseum.org/art/collection/search/490005')
await clickText('.x-paste button', /Add/)
await page.waitForSelector('.x-paste-results li', { timeout: 120000 }).catch(() => {})
const results = await page.evaluate(() => [...document.querySelectorAll('.x-paste-results li')].map((li) => ({ ok: li.classList.contains('ok'), text: li.textContent })))
check(results.length === 2 && results.filter((r) => r.ok).length === 1, `pasted two links: ${results.map((r) => r.text).join(' | ')}`)
check(results.some((r) => !r.ok && /public domain/.test(r.text)), 'the one that isn’t public domain says so')
await wait(1500)

// it in the middle, as a stamp
await page.evaluate(() => [...document.querySelectorAll('.x-side .x-item')].find((e) => /Flowering Plum Tree/.test(e.textContent))?.click())
await wait(500)
await clickText('.x-main-bar .x-segmented button', /^Stamp$/)
await wait(3500)
const foot = await page.evaluate(() => ({ name: document.querySelector('.x-main-foot strong')?.textContent, credit: document.querySelector('.x-credit')?.textContent, motif: document.querySelector('.x-panel .x-section h3')?.textContent }))
check(/Flowering Plum Tree/.test(foot.name || '') && /Hiroshige.*public domain/.test(foot.credit || ''), `its name and credit: ${foot.name} — ${foot.credit}`)
check(/Flowering Plum Tree/.test(foot.motif || ''), `the picture section is the work: ${foot.motif}`)
const stage = await page.$('.x-stage')
await stage.screenshot({ path: `${dir}/stage.png` })
const ckDir = join(app, 'node_modules/canvaskit-wasm/bin/full')
const require = createRequire(import.meta.url)
const CK = await require(join(ckDir, 'canvaskit.js'))({ locateFile: (f) => join(ckDir, f) })
const shot = CK.MakeImageFromEncoded(new Uint8Array(readFileSync(`${dir}/stage.png`)))
const px = shot.readPixels(0, 0, { width: shot.width(), height: shot.height(), colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB })
let lit = 0
let n = 0
for (let i = 0; i < px.length; i += 4 * 7) {
  n++
  if (px[i] + px[i + 1] + px[i + 2] > 120) lit++
}
check(lit / n > 0.15, `the stage draws it (lit ${(lit / n).toFixed(2)})`)

// its suggestions: the same work, in other looks and crops, never in an orange ink
await wait(800)
let lab = scratch('stampLab.json')
const cur = lab.current || {}
const sugg = (lab.suggestions || []).map((g) => g.design)
check(sugg.length === 8 && sugg.every((d) => d.motif === 'artwork' && d.art === cur.art), `8 suggestions, all of the same work (${sugg.length}, ${cur.art})`)
const looks = new Set(sugg.map((d) => `${d.params?.process}|${d.params?.frame}|${d.outline || 'rect'}`))
const crops = new Set(sugg.map((d) => JSON.stringify([d.params?.cx, d.params?.cy, d.params?.zoom])))
check(looks.size >= 5 && crops.size >= 2, `in ${looks.size} looks and ${crops.size} crops`)
const fromCities = new Set(sugg.map((d) => d.from))
const says = new Set(sugg.map((d) => d.text || 'sender'))
check(fromCities.size >= 5 && says.size >= 2, `from ${fromCities.size} senders, saying ${[...says].join(' / ')}`)
const oranges = sugg.flatMap((d) => ['a', 'b', 'type'].map((k) => d.palette && d.palette[k]).filter((h) => h && isOrange(h)))
check(!oranges.length, `no orange inks among them${oranges.length ? `: ${oranges.join(', ')}` : ''}`)
await page.screenshot({ path: `${dir}/studio.png` })

// the crop: pinch zooms about the pointer; two fingers slide it (no zoom); a drag moves it 1:1 on
// both axes with the whole work showing faintly round the stamp; the navigator moves and sizes it
const box = await stage.boundingBox()
const params = () => scratch('stampLab.json').current?.params || {}
const z0 = cur.params?.zoom || 1
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.keyboard.down('Control')
for (let k = 0; k < 4; k++) await page.mouse.wheel({ deltaY: -30 })
await page.keyboard.up('Control')
await wait(800)
const pz = params()
check(pz.zoom > z0 + 0.2, `pinching zooms in (${z0} → ${pz.zoom})`)
await page.mouse.wheel({ deltaY: 60 })
await wait(800)
const ps = params()
check(ps.zoom === pz.zoom && ps.cy !== pz.cy, `two fingers slide the picture, not zoom it (down ${pz.cy} → ${ps.cy}, zoom ${ps.zoom})`)
await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
await page.mouse.down()
await page.mouse.move(box.x + box.width / 2 + 50, box.y + box.height / 2 + 45, { steps: 6 })
const ghost = await page.evaluate(() => document.querySelector('.x-stage canvas')?.dataset.ghost)
await page.screenshot({ path: `${dir}/dragging.png` })
await page.mouse.up()
await wait(800)
const pd = params()
check(pd.cx < ps.cx && pd.cy < ps.cy, `a drag moves the picture with the hand, on both axes (${ps.cx},${ps.cy} → ${pd.cx},${pd.cy})`)
check(ghost === '1', 'while it moves, the whole work shows round the stamp')
// the navigator: drag its window to the right
const win = await (await page.$('.x-nav-win')).boundingBox()
await page.mouse.move(win.x + win.width / 2, win.y + win.height / 2)
await page.mouse.down()
await page.mouse.move(win.x + win.width / 2 + 25, win.y + win.height / 2, { steps: 5 })
await page.mouse.up()
await wait(800)
const pn = params()
check(pn.cx > pd.cx, `the navigator's window moves the crop (${pd.cx} → ${pn.cx})`)
const corner = await (await page.$('.x-nav-h.br')).boundingBox()
await page.mouse.move(corner.x + 4, corner.y + 4)
await page.mouse.down()
await page.mouse.move(corner.x - 30, corner.y - 30, { steps: 5 })
await page.mouse.up()
await wait(800)
const pc = params()
check(pc.zoom > pn.zoom, `a corner of the window sizes it: smaller is closer (${pn.zoom} → ${pc.zoom})`)

// save it: the work goes with it, and the Board's Saved shows it
await page.keyboard.press('s')
await wait(900)
const saved = scratch('savedStamps.json').stamps || []
check(saved.length === 1 && saved[0].design.motif === 'artwork' && saved[0].design.art === cur.art, `Save keeps the work: ${saved[0]?.name}`)
await clickText('.x-title .x-segmented button', /^Board$/)
await wait(600)
await clickText('.x-title .x-segmented button', /^Saved/)
await page.waitForFunction(() => window.__field && window.__field.items() === 1, { timeout: 20000 }).catch(() => {})
await fieldPrinted()
// (one saved stamp, all round: every one the same)
const savedBoard = (await inView()).map((e) => e.name)
check(savedBoard.length >= 10 && new Set(savedBoard).size === 1, `the Board's Saved is that stamp, all round (${savedBoard.length} drawn)`)

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`)
const after = HIS.map(print)
check(after.every((h, i) => h === before[i]), 'David’s own files untouched')
await browser.close()
console.log(fails ? `${fails} failed` : 'all ok', '→', dir)
process.exit(fails ? 1 : 0)
