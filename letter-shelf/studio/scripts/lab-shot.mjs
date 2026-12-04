// A screenshot of the Stamp Lab (studio/lab.html) in headless Chrome, on the GPU. By default it
// looks at David's lab read-only (?readonly: it writes nothing); pass "scratch" to use scratch files.
//   node scripts/lab-shot.mjs [outFile] [width] [height] [query]
import puppeteer from 'puppeteer-core'

const out = process.argv[2] || '/tmp/letter-shelf-lab.png'
const W = Number(process.argv[3] || 1440)
const H = Number(process.argv[4] || 900)
const q = process.argv[5] || 'readonly'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-lab-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${W},${H}`],
  defaultViewport: { width: W, height: H, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`))
await page.goto(`http://localhost:5178/lab.html?${q}`, { waitUntil: 'load' })
await page.waitForSelector('.x-stage', { timeout: 120000 }).catch(() => logs.push('no stage'))
await page.waitForSelector('.x-item img, .x-empty', { timeout: 60000 }).catch(() => logs.push('no sidebar'))
await new Promise((r) => setTimeout(r, 3000))
await page.screenshot({ path: out })
if (logs.length) console.log(logs.slice(-12).join('\n'))
console.log('wrote', out)
await browser.close()
