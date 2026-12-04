// Stress the studio: 36 picks and view switches, back to back; prints the Skia heap and how long
// each change takes to settle, and checks every library thumbnail loaded.
//   node scripts/stress.mjs
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', userDataDir: '/tmp/letter-shelf-studio-profile', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'], defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 } })
const page = await browser.newPage()
const logs = []
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`) })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await page.waitForFunction(() => window.__studioPerf && window.__studioPerf.frames.length > 0, { timeout: 60000 })
await page.evaluate(() => { window.__studioView('envelope'); window.__studioSetDirection('bond') })
const heap = () => page.evaluate(() => Math.round((window.__studioCK?.HEAPU8?.buffer?.byteLength || 0) / 1e6))
const dirs = ['kraft', 'midnight', 'archive', 'blushVellum', 'glassineGold', 'copper', 'parcelPost', 'laid', 'washi', 'linen', 'airmail', 'silver']
const parts = ['envelope', 'stamp', 'letter']
const views = ['All', 'Front', 'Back', 'Flap', 'Opening', 'Letter', 'Shelf', 'All']
const row = []
for (let i = 0; i < 36; i++) {
  await page.evaluate((p, k) => window.__studioPick(p, k), parts[i % 3], dirs[i % dirs.length])
  if (i % 4 === 3) await page.evaluate((l) => [...document.querySelectorAll('.head-desk .seg button')].find((b) => b.textContent.trim() === l)?.click(), views[(i / 4) % views.length | 0])
  // wait for it to settle: nothing left to draw
  const t0 = Date.now()
  await wait(60)
  await page.waitForFunction(() => {
    const f = window.__studioPerf.frames
    return f.length && performance.now() - f[f.length - 1][0] > 150
  }, { timeout: 20000 })
  row.push(`${Date.now() - t0}`)
  if (i % 6 === 5) console.log(`after ${i + 1} picks: heap ${await heap()} MB, settle ms ${row.splice(0).join(' ')}`)
}
const tiles = await page.evaluate(() => ({ tiles: document.querySelectorAll('.library .thumb').length, loaded: document.querySelectorAll('.library .thumb img').length }))
console.log('library thumbnails', JSON.stringify(tiles))
console.log(logs.slice(-6).join('\n'))
await browser.close()
