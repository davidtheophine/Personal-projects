// The Reading view (the open sheet): a long letter at its top and scrolled to its end, a short
// one, and the Open & close panel with its scrubber.  node scripts/reading-sheet.mjs [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-reading-sheet'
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
  window.__studioOnly('read')
  window.__studioSetDirection('bond')
  window.__studioDial({ mail: 'hana' })
})
await wait(2500)
const box = await page.evaluate(() => {
  const r = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})
const shot = (name) => page.screenshot({ path: `${out}/${name}.png`, clip: { x: box.x, y: box.y, width: box.w, height: box.h } })
await shot('1-top')
// to the end by wheel, and well past it: it stops there
await page.mouse.move(box.x + box.w / 2, box.y + box.h / 2)
for (let i = 0; i < 40; i++) {
  await page.mouse.wheel({ deltaY: 220 })
  await wait(14)
}
await wait(700)
await shot('2-end')
// a flick up past the end: still stops, the paper attached at the foot
await page.mouse.move(box.x + box.w / 2, box.y + box.h * 0.8)
await page.mouse.down()
await page.mouse.move(box.x + box.w / 2, box.y + box.h * 0.3, { steps: 6 })
await page.mouse.up()
await wait(900)
await shot('3-flicked-past-end')
// a short letter: it fits, and still reaches the foot
await page.evaluate(() => window.__studioDial({ mail: 'jules' }))
await wait(2500)
await shot('4-short')
// the Open & close panel
await page.evaluate(() => window.__studioOnly('motion'))
await wait(2000)
await page.evaluate(() => window.__studioMotionAt(3800))
await wait(900)
await page.screenshot({ path: `${out}/5-motion-panel.png` })
console.log(JSON.stringify({ errors }))
await browser.close()
