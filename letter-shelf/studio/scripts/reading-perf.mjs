// Frame times while a long letter is flicked in the reading view (each desk, each fold).
//   node scripts/reading-perf.mjs
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-studio-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940'],
  defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(6000)
for (const [desk, mode] of [['letter', 'foot'], ['letter', 'both'], ['envelope', 'foot']]) {
  await page.evaluate((d, m) => { window.__studioView(d); window.__studioOnly('read'); window.__studioDial({ mail: 'ines' }); window.__studioRead(0, m) }, desk, mode)
  await wait(2500)
  const pad = await page.$('.read-pad')
  const box = await pad.boundingBox()
  const x = box.x + box.width / 2
  const t0 = await page.evaluate(() => performance.now())
  await page.mouse.move(x, box.y + box.height * 0.75)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) { await page.mouse.move(x, box.y + box.height * 0.75 - i * 22); await wait(14) }
  await page.mouse.up()
  await wait(2200)
  const r = await page.evaluate((t0) => {
    const f = window.__studioPerf.frames.filter(([t]) => t > t0)
    const ms = f.map(([, d]) => d).sort((a, b) => a - b)
    const gaps = f.slice(1).map(([t], i) => t - f[i][0]).sort((a, b) => a - b)
    const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))]
    return { frames: f.length, drawMedian: q(ms, 0.5)?.toFixed(1), draw95: q(ms, 0.95)?.toFixed(1), gapMedian: q(gaps, 0.5)?.toFixed(1), gap95: q(gaps, 0.95)?.toFixed(1) }
  }, t0)
  console.log(desk, mode, JSON.stringify(r))
}
await browser.close()
