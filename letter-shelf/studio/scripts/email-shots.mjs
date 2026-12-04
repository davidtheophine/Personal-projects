// The emails as they're read on the phone: the open sheet (the Reading view), at its top, for a
// few mails in each letter paper.   node scripts/email-shots.mjs [outDir] [direction,…] [mail,…]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-emails'
const dirs = (process.argv[3] || 'parcelPost,washi').split(',')
const mails = (process.argv[4] || 'kettle,amara,theo').split(',')
mkdirSync(out, { recursive: true })
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-studio-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940'],
  defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(6000)
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('read')
})
await wait(800)
for (const d of dirs) {
  for (const m of mails) {
    await page.evaluate(
      (dd, mm) => {
        window.__studioSetDirection(dd)
        window.__studioDial({ mail: mm })
        window.__studioRead(0)
      },
      d,
      m,
    )
    await wait(2600)
    const b = await page.evaluate(() => {
      const r = document.querySelector('.read-pad').getBoundingClientRect()
      return { x: r.x, y: r.y, w: r.width, h: r.height }
    })
    await page.screenshot({ path: `${out}/${d}-${m}.png`, clip: { x: b.x, y: b.y, width: b.w, height: b.h } })
  }
}
if (errors.length) console.log(errors.slice(-6).join('\n'))
await browser.close()
