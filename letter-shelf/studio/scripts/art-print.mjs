// Art stamps printed through the paper shader on the GPU (studio/art.html), screenshotted: a
// sheet of designs as the Stamp Lab's stage prints them.
//   node scripts/art-print.mjs out.png sheet.json
//   sheet.json: { k, dpr, ground, rows: [[{ design, mail, label }, …], …] }  (see src/artSheet.js)
import puppeteer from 'puppeteer-core'
import { copyFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [out, sheet] = process.argv.slice(2)
const app = join(dirname(fileURLToPath(import.meta.url)), '../..')
copyFileSync(sheet, join(app, '.cache/art-sheet.json'))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-artprint-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1400,1000'],
  defaultViewport: { width: 1400, height: 1000, deviceScaleFactor: 1 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`))
await page.goto('http://localhost:5178/art.html', { waitUntil: 'load' })
const size = await page.waitForFunction(() => window.__artDone, { timeout: 180000, polling: 250 }).then((h) => h.jsonValue()).catch(() => null)
if (!size) {
  console.log('not drawn', logs.join('\n'))
  await browser.close()
  process.exit(1)
}
const spec = JSON.parse((await import('node:fs')).readFileSync(sheet, 'utf8'))
await page.setViewport({ width: Math.ceil(size.w), height: Math.ceil(size.h), deviceScaleFactor: spec.dpr || 2 })
await new Promise((r) => setTimeout(r, 400))
const el = await page.$('#c')
await el.screenshot({ path: out })
if (logs.length) console.log(logs.slice(-8).join('\n'))
console.log('wrote', out, size)
await browser.close()
