// Close-ups of each envelope's pressed or foiled monogram (the Flap view), for judging relief.
//   node scripts/relief-shots.mjs [outDir] [direction,…] [mail]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-relief'
const dirs = (process.argv[3] || 'midnight,copper,kraft,letterpress,parchment,watercolour,silver,gold').split(',')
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
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(6000)
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('press')
})
for (const d of dirs) {
  await page.evaluate((dd, m) => {
    window.__studioSetDirection(dd)
    window.__studioDial({ mail: m })
  }, d, mail)
  await wait(2200)
  await page.screenshot({ path: `${out}/${d}.png` })
}
console.log(JSON.stringify({ errors }))
await browser.close()
