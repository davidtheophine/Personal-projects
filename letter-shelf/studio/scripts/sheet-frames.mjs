// Frames of the Open & close loop (the sheet), held at moments, cropped to the phone, and laid
// out as contact sheets.  node scripts/sheet-frames.mjs [outDir] [direction]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

const out = process.argv[2] || '/tmp/letter-shelf-sheet'
const direction = process.argv[3] || 'bond'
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
await page.evaluate((d) => {
  window.__studioView('envelope')
  window.__studioOnly('motion')
  window.__studioSetDirection(d)
  window.__studioDial({ mail: 'ines' })
}, direction)
await wait(3000)
const box = await page.evaluate(() => {
  const r = document.querySelector('.read-pad').getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})
const moments = (process.env.MOMENTS || '0,150,250,330,420,500,600,700,800,930,1330,2230,3530,3630,3730,3830,3930,3990,4080,4180,4280,4370,5100').split(',').map(Number)
const files = []
for (const ms of moments) {
  await page.evaluate((t) => window.__studioMotionAt(t), ms)
  await wait(ms === moments[0] ? 1500 : 450)
  const f = `${out}/f${String(ms).padStart(5, '0')}.png`
  await page.screenshot({ path: f, clip: { x: box.x, y: box.y, width: box.w, height: box.h } })
  files.push(f)
}
console.log(JSON.stringify({ frames: files.length, errors: errors.slice(-5) }))
await browser.close()
