// The phone's shelf at rest, cropped to the card in focus and the ones beside it, for judging
// how legible the printed address is.  node scripts/shelf-text.mjs [outDir] [direction,…] [mail]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-shelf-text'
const dirs = (process.argv[3] || 'laid,archive,bond,kraft').split(',')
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
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(6000)
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('motion')
})
await wait(1000)
for (const d of dirs) {
  await page.evaluate((dd, m) => {
    window.__studioSetDirection(dd)
    window.__studioDial({ mail: m })
    window.__studioMotionAt(0)
  }, d, mail)
  await wait(2600)
  const box = await page.evaluate(() => {
    const r = document.querySelector('.read-pad').getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })
  await page.screenshot({ path: `${out}/${d}.png`, clip: { x: box.x, y: box.y + box.h * 0.28, width: box.w, height: box.h * 0.46 } })
}
await browser.close()
