// The Stamp Lab headless on the GPU: the Board, or the Studio with a work in it, screenshotted.
//   node scripts/art-shot.mjs out.png [query] [board | studio] [view] [nth work]
//   (query: scratch by default, readonly for David's own; view: Stamp, On the envelope, Sheet)
import puppeteer from 'puppeteer-core'

const [out, q = 'scratch', where = 'studio', view = '', nth = '0'] = process.argv.slice(2)
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-art-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const clickText = (sel, text) => page.evaluate((s, t) => [...document.querySelectorAll(s)].find((b) => b.textContent.trim() === t)?.click(), sel, text)
await page.goto(`http://localhost:5178/lab.html?${q}`, { waitUntil: 'load' })
await page.waitForSelector('.x-top', { timeout: 120000 })
await wait(1500)
await clickText('.x-title .x-segmented button', where === 'board' ? 'Board' : 'Studio')
await wait(1200)
if (where === 'board') {
  await page.waitForSelector('.x-board-item img', { timeout: 60000 }).catch(() => logs.push('no board stamps'))
  await wait(9000)
} else {
  await page.evaluate((i) => [...document.querySelectorAll('.x-side .x-item')][Number(i)]?.click(), nth)
  await wait(800)
  if (view) await clickText('.x-main-bar .x-segmented button', view)
  await wait(5000)
}
await page.screenshot({ path: out })
const ui = await page.evaluate(() => ({
  board: document.querySelectorAll('.x-board-item').length,
  boardImgs: document.querySelectorAll('.x-board-item img').length,
  items: document.querySelectorAll('.x-side .x-item').length,
  name: document.querySelector('.x-main-foot strong')?.textContent,
  sugg: document.querySelectorAll('.x-suggest-row button').length,
}))
console.log(JSON.stringify(ui))
if (logs.length) console.log(logs.slice(-12).join('\n'))
await browser.close()
