// Screenshot the studio in headless Chrome on the Mac's GPU, optionally applying a direction
// through DialKit's own store first.
//   node scripts/shot.mjs <out.png> [direction] [waitMs]
import puppeteer from 'puppeteer-core'

const [out = '/tmp/studio.png', direction, wait = '5000'] = process.argv.slice(2)
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-studio-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940'],
  defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await new Promise((r) => setTimeout(r, Number(wait)))
if (direction) {
  // choose the direction in the panel's select, as a person would
  await page.evaluate(async (name) => {
    window.__studioSetDirection?.(name)
  }, direction)
  await new Promise((r) => setTimeout(r, 3500))
}
if (process.env.DIAL) {
  await page.evaluate((v) => window.__studioDial?.(JSON.parse(v)), process.env.DIAL)
  await new Promise((r) => setTimeout(r, 3500))
}
await page.screenshot({ path: out, captureBeyondViewport: false })
console.log(logs.filter((l) => !/Download the React DevTools/.test(l)).slice(-12).join('\n'))
await browser.close()
