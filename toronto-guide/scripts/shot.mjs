// Dev-only visual check: drives the system Chrome via puppeteer-core (software
// WebGL) to capture the pamphlet at each fold stage and report page/console
// errors. Uses window.__setFold(P) — exposed by the fold controller — to jump
// to each state deterministically, then waits for the framing to settle.
//
//   node scripts/shot.mjs [url] [outDir]
import puppeteer from 'puppeteer-core'

const url = process.argv[2] || 'http://localhost:5173/'
const outDir = process.argv[3] || '/tmp'

// name -> fold progress P (see src/guideConfig.js)
const STATES = [
  ['closed', 0],
  ['rectangle', 1],
  ['unfolding', 1.5],
  ['cafes', 2],
  ['opening', 2.5],
  ['front-flat', 3],
  ['flipping', 3.5],
  ['flip', 4],
  ['back-fold', 5.5],
]

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/tg-pptr-profile',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--hide-scrollbars',
  ],
})
try {
  const page = await browser.newPage()
  await page.setCacheEnabled(false)
  await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console.error: ' + m.text())
  })
  await page.goto(url + (url.includes('?') ? '&' : '?') + 'bare', { waitUntil: 'load', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 6000)) // R3F loop + env PMREM + textures

  const hasHook = await page.evaluate(() => typeof window.__setFold === 'function')
  if (!hasHook) console.log('WARN: window.__setFold not found — is the app built with the fold controller?')

  for (const [name, p] of STATES) {
    await page.evaluate((v) => window.__setFold && window.__setFold(v), p)
    await new Promise((r) => setTimeout(r, 1500)) // let framing damp settle
    const out = `${outDir}/tg-${name}.png`
    await page.screenshot({ path: out })
    console.log('SHOT_OK ' + out)
  }

  if (errors.length) console.log('PAGE_ERRORS:\n' + errors.slice(0, 30).join('\n'))
  else console.log('no page errors')
} finally {
  await browser.close()
}
