// The phone's shelf for judging the envelopes as objects: the whole phone at rest, a close crop of
// the card in focus and the shelf above it, and the envelope part-way through turning over (its
// edges at an angle).   node scripts/look-shots.mjs [outDir] [direction,…] [mail] [turnMs,…]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-look'
const dirs = (process.argv[3] || 'laid,bond').split(',')
const mail = process.argv[4] || 'hana'
const turns = (process.argv[5] || '160,260').split(',').map(Number)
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
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('motion')
})
await wait(1000)
const pad = () =>
  page.evaluate(() => {
    const r = document.querySelector('.read-pad').getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
for (const d of dirs) {
  await page.evaluate(
    (dd, m) => {
      window.__studioSetDirection(dd)
      window.__studioDial({ mail: m })
      window.__studioMotionAt(0)
    },
    d,
    mail,
  )
  await wait(Number(process.env.WAIT || 2800))
  const b = await pad()
  await page.screenshot({ path: `${out}/${d}-phone.png`, clip: { x: b.x, y: b.y, width: b.w, height: b.h } })
  await page.screenshot({ path: `${out}/${d}-close.png`, clip: { x: b.x, y: b.y + b.h * 0.3, width: b.w * 0.62, height: b.h * 0.3 } })
  for (const t of turns) {
    await page.evaluate((tt) => window.__studioMotionAt(tt), t)
    await wait(1400)
    await page.screenshot({ path: `${out}/${d}-turn${t}.png`, clip: { x: b.x, y: b.y + b.h * 0.22, width: b.w, height: b.h * 0.5 } })
  }
}
if (logs.length) console.log(logs.slice(-10).join('\n'))
await browser.close()
