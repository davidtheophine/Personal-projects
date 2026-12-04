// The shelf playground, driven by a pointer as a person would: at rest, held mid-drag, a flick
// (frames while it settles), and a tap on a shelved envelope.
//   node scripts/shelf-play.mjs [outDir] [direction] [mail]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-shelf-play'
const direction = process.argv[3] || 'laid'
const mail = process.argv[4] || 'hana'
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-studio-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940'],
  defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => m.type() === 'error' && logs.push(`[error] ${m.text()}`))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(6000)
await page.evaluate(
  (d, m) => {
    localStorage.removeItem('letter-shelf:shelf-tune')
    window.__studioView('envelope')
    window.__studioOnly('shelf')
    window.__studioSetDirection(d)
    window.__studioDial({ mail: m })
  },
  direction,
  mail,
)
await wait(4000)
const pad = await page.evaluate(() => {
  const r = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})
const shot = (name, whole = false) =>
  page.screenshot({ path: `${out}/${name}.png`, clip: whole ? { x: pad.x, y: pad.y, width: 1600 - pad.x - 20, height: pad.h } : { x: pad.x, y: pad.y, width: pad.w, height: pad.h } })
await shot('rest', true)

// held mid-drag: half a card up, then resting (no throw)
const cx = pad.x + pad.w / 2
const cy = pad.y + pad.h * 0.5
await page.mouse.move(cx, cy)
await page.mouse.down()
for (let i = 1; i <= 10; i++) {
  await page.mouse.move(cx, cy - (i / 10) * 0.5 * 92 * (pad.w / 402))
  await wait(16)
}
await wait(400)
await shot('drag-half')
await page.mouse.up()
await wait(1200)
await shot('drag-released')

// a flick: fast, then let go at speed
await page.mouse.move(cx, cy)
await page.mouse.down()
for (let i = 1; i <= 6; i++) {
  await page.mouse.move(cx, cy - i * 22)
  await wait(12)
}
await page.mouse.up()
for (const t of [60, 160, 320]) {
  await wait(t === 60 ? 60 : t - (t === 160 ? 60 : 160))
  await shot(`flick-${t}ms`)
}
await wait(1200)
await shot('flick-landed')

// a tap on the second envelope above the middle
const hit = await page.evaluate(() => {
  const fit = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: fit.x + fit.width / 2, y: fit.y + fit.height * 0.13 }
})
await page.mouse.click(hit.x, hit.y)
await wait(1300)
await shot('tapped')
if (logs.length) console.log(logs.slice(-8).join('\n'))
await browser.close()
