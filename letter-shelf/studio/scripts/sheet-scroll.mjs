// The sheet scrolled by hand: open a long letter, scroll part way, then all the way to its end.
//   node scripts/sheet-scroll.mjs [outDir] [mail]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-scroll'
const mail = process.argv[3] || 'hana'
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
await page.evaluate((m) => {
  window.__studioView('envelope')
  window.__studioOnly('motion')
  window.__studioSetDirection('bond')
  window.__studioDial({ mail: m })
}, mail)
await wait(2500)
await page.evaluate(() => [...document.querySelectorAll('.motion-mode button')].find((b) => b.textContent.includes('Try'))?.click())
await wait(500)
const box = await page.evaluate(() => {
  const r = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})
const shot = (name) => page.screenshot({ path: `${out}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } })
const x = box.x + box.w / 2
await page.mouse.click(x, box.y + box.h * 0.5)
await wait(1600)
await shot('1-open')
// a slow drag up: the page goes up as a whole
await page.mouse.move(x, box.y + box.h * 0.7)
await page.mouse.down()
await page.mouse.move(x, box.y + box.h * 0.45, { steps: 14 })
await wait(150)
await shot('2-dragging')
await page.mouse.up()
await wait(400)
// all the way to the end, by wheel
await page.mouse.move(x, box.y + box.h * 0.5)
for (let i = 0; i < 30; i++) {
  await page.mouse.wheel({ deltaY: 200 })
  await wait(16)
}
await wait(600)
await shot('3-end')
console.log(JSON.stringify({ errors }))
await browser.close()
