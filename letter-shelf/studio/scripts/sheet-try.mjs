// Try the Open & close by hand, headless: tap to open, drag to read, pull down from the top to
// put it away — and a short pull that springs back.  node scripts/sheet-try.mjs [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-try'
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
  window.__studioOnly('motion')
  window.__studioSetDirection('bond')
  window.__studioDial({ mail: 'ines' })
})
await wait(2500)
await page.evaluate(() => [...document.querySelectorAll('.motion-mode button')].find((b) => b.textContent.includes('Try'))?.click())
await wait(500)
const box = await page.evaluate(() => {
  const r = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})
const shot = async (name) => page.screenshot({ path: `${out}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } })
const x = box.x + box.w / 2
// tap the envelope
await page.mouse.click(x, box.y + box.h * 0.5)
await wait(350)
await shot('1-opening')
await wait(1000)
await shot('2-sheet')
// drag up to read
await page.mouse.move(x, box.y + box.h * 0.75)
await page.mouse.down()
await page.mouse.move(x, box.y + box.h * 0.35, { steps: 16 })
await wait(200)
await page.mouse.up()
await wait(300)
await shot('3-scrolled')
// back to the top, then pull down: a short pull springs back
await page.mouse.move(x, box.y + box.h * 0.3)
await page.mouse.down()
await page.mouse.move(x, box.y + box.h * 0.75, { steps: 20 })
await wait(250)
await page.mouse.move(x, box.y + box.h * 0.79, { steps: 4 })
await wait(250)
await shot('4-short-pull')
await page.mouse.up()
await wait(500)
await shot('5-sprung-back')
// a long pull: it goes
const st0 = await page.evaluate(() => 0)
void st0
await page.mouse.move(x, box.y + box.h * 0.2)
await page.mouse.down()
await page.mouse.move(x, box.y + box.h * 0.55, { steps: 24 })
await wait(250)
await shot('6-long-pull')
await page.mouse.up()
await wait(250)
await shot('7-going')
await wait(1200)
await shot('8-shelf')
console.log(JSON.stringify({ errors }))
await browser.close()
