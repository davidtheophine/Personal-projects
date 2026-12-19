// Check the "Turn on try-on" flow: a simulated quota error (stub engine, no
// uploads) must open the token sheet; a token must turn try-on on and retry.
import puppeteer from 'puppeteer-core'
const out = process.argv[2] || '/tmp'
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', userDataDir: '/tmp/forme-tryon-pptr-token', args: ['--no-first-run'] })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 832 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://localhost:5190/?engine=stub&fail=quota', { waitUntil: 'load' })
  await page.evaluate(() => localStorage.removeItem('forme.hfToken'))
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction('window.__ready === true')
  await sleep(1500)
  const r = await page.evaluate(() => { const t = document.querySelector('.row[data-row="tops"] .track').getBoundingClientRect(); return { x: t.left + t.width * 0.8, y: t.top + t.height / 2 } })
  await page.mouse.move(r.x, r.y)
  await page.mouse.wheel({ deltaY: 120 })
  await sleep(1500)
  const state = () => page.evaluate(() => ({ sheetOpen: document.querySelector('.hf-sheet').classList.contains('open'), status: document.querySelector('.status').textContent, button: document.querySelector('.tryon-btn').textContent }))
  console.log('after quota error:', JSON.stringify(await state()))
  await page.screenshot({ path: `${out}/token-sheet.png` })
  await page.type('.hf-input', 'hf_' + 'x'.repeat(34))
  await page.click('.hf-sheet .save')
  await sleep(2600)
  console.log('after token:      ', JSON.stringify(await state()), '| person changed:', await page.evaluate(() => !!document.querySelector('.person .base').src))
  await page.evaluate(() => localStorage.removeItem('forme.hfToken'))
  console.log(errors.length ? 'PAGE_ERRORS: ' + errors.join(' | ') : 'no page errors')
} finally { await browser.close() }
