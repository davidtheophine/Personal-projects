// Screenshots of the stamp sheet (studio/stamps.html), drawn on the GPU in headless Chrome.
//   node scripts/stamp-shots.mjs [outFile] [query]   e.g. … /tmp/s.png "view=stamps&dpr=3"
import puppeteer from 'puppeteer-core'

const out = process.argv[2] || '/tmp/letter-shelf-stamps.png'
const query = process.argv[3] || ''
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-stamps-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1400,1000'],
  defaultViewport: { width: 1400, height: 1000, deviceScaleFactor: 1 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => m.type() === 'error' && logs.push(`[error] ${m.text()}`))
await page.goto(`http://localhost:5178/stamps.html?${query}`, { waitUntil: 'load' })
const size = await page.waitForFunction(() => window.__stampsDone, { timeout: 120000, polling: 250 }).then((h) => h.jsonValue()).catch(() => null)
if (!size) {
  console.log('not drawn', logs.join('\n'))
  await browser.close()
  process.exit(1)
}
// the canvas is drawn at its dpr: screenshot it at that, pixel for pixel
const dpr = Number(new URLSearchParams(query).get('dpr') || 2)
await page.setViewport({ width: Math.ceil(size.w), height: Math.ceil(size.h), deviceScaleFactor: dpr })
await new Promise((r) => setTimeout(r, 300))
const el = await page.$('#c')
await el.screenshot({ path: out })
if (logs.length) console.log(logs.slice(-8).join('\n'))
console.log('wrote', out, size)
await browser.close()
