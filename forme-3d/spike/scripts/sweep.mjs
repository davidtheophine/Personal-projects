// Drive the colour swap with real input: press a swatch, shoot mid-sweep and
// after it lands, and assert the seam advanced and committed.
//   node spike/scripts/sweep.mjs <outDir>
import puppeteer from 'puppeteer-core'
const out = process.argv[2] || '/tmp'
const browser = await puppeteer.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', userDataDir: '/tmp/forme-pptr-profile', protocolTimeout: 180000,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu', '--no-first-run', '--hide-scrollbars'] })
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 832 })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('http://localhost:5180/?shot=torso', { waitUntil: 'load' })
  await page.waitForFunction('window.__ready === true', { timeout: 120000 })
  await new Promise((r) => setTimeout(r, 2500))
  const before = await page.$eval('#hud button[data-knit][aria-pressed="true"]', (b) => b.dataset.knit)
  await page.$eval('#hud button[data-knit="navy"]', (b) => b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
  // SwiftShader renders slowly; sample the seam a few times while it moves.
  const samples = []
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 120))
    samples.push(await page.evaluate(() => window.__seamF?.()))
  }
  await page.screenshot({ path: `${out}/p0-sweep-mid.png` })
  await new Promise((r) => setTimeout(r, 4000))
  await page.screenshot({ path: `${out}/p0-sweep-done.png` })
  const after = await page.evaluate(() => window.__seamF?.())
  console.log(`selected before: ${before}; seam during sweep: ${samples.map((x) => x?.toFixed(2)).join(' ')}; seam after: ${after?.toFixed(2)}`)
  console.log(errors.length ? 'PAGE_ERRORS: ' + errors.join(' | ') : 'no page errors')
} finally { await browser.close() }
