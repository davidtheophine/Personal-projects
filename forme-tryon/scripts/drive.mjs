// Drive the try-on page with real input (stub engine: nothing is uploaded) and
// print what the page did at each step.
//   node scripts/drive.mjs [outDir] [width] [height]
import puppeteer from 'puppeteer-core'
const out = process.argv[2] || '/tmp'
const W = Number(process.argv[3] || 1280), H = Number(process.argv[4] || 832)
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/forme-tryon-pptr', args: ['--no-first-run', '--hide-scrollbars'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  await page.goto('http://localhost:5190/?engine=stub', { waitUntil: 'load' })
  await page.waitForFunction('window.__ready === true', { timeout: 60000 })
  await sleep(800)
  const read = () => page.evaluate(() => ({
    picks: Object.fromEntries([...document.querySelectorAll('.row')].map((r) => [r.dataset.row, r.querySelector('.row-pick').textContent])),
    total: document.querySelector('.total-value').textContent,
    status: document.querySelector('.status').classList.contains('on') ? document.querySelector('.status').textContent : '',
    thumbs: document.querySelectorAll('.thumbs img').length,
    person: document.querySelector('.person .base').src.slice(0, 30),
  }))
  const rowPoint = (id) => page.evaluate((id) => {
    const r = document.querySelector(`.row[data-row="${id}"] .track`).getBoundingClientRect()
    return { x: r.left + r.width * 0.8, y: r.top + r.height / 2 }
  }, id)
  console.log('start  ', JSON.stringify(await read()))
  for (const [id, dy, label] of [['tops', 120, 'next top'], ['bottoms', -120, 'previous bottoms'], ['shoes', 120, 'next shoes'], ['hats', -120, 'previous hat']]) {
    const p = await rowPoint(id)
    await page.mouse.move(p.x, p.y)
    await page.mouse.wheel({ deltaY: dy })
    await sleep(1100) // settle + stub "generation" under way
    const during = await read()
    await sleep(1700) // generation done + wipe
    if (id === 'tops') await page.screenshot({ path: `${out}/drive-after-top.png` })
    console.log(`${label.padEnd(17)}`, JSON.stringify({ during: during.status, ...(await read()) }))
  }
  await page.click('.shop-btn')
  await sleep(500)
  await page.screenshot({ path: `${out}/drive-shop-sheet.png` })
  const lines = await page.$$eval('.lines li', (ls) => ls.map((l) => l.innerText.replace(/\s+/g, ' ').trim()))
  console.log('sheet  ', lines.join(' || '))
  console.log(errors.length ? 'PAGE_ERRORS: ' + errors.join(' | ') : 'no page errors')
} finally { await browser.close() }
