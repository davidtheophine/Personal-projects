// Dev-only visual check: drives the system Chrome via puppeteer-core to grab a still of the
// running lab. Captures after a real-time wait (R3F's loop never goes idle, so Chrome's
// --virtual-time-budget never fires) and reports any page/console errors.
//
//   node scripts/shot.mjs [url] [outPath] [waitMs]
//
// The viewport is the iPhone 16 Pro's 402x874 points at 2x, so a still here frames the
// bottle the same way the phone will.
import puppeteer from 'puppeteer-core'

const url = process.argv[2] || 'http://localhost:5173/'
const out = process.argv[3] || '/tmp/beer.png'
const wait = Number(process.argv[4] || 3000)

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  // A dedicated profile: sharing the user's running Chrome profile makes headless
  // captures silently produce no file.
  userDataDir: '/tmp/beer-pptr-profile',
  args: [
    // this Chrome build refuses software WebGL without the unsafe flag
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
  await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 2 })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console.error: ' + m.text())
  })
  await page.goto(url, { waitUntil: 'load', timeout: 30000 })
  await new Promise((r) => setTimeout(r, wait))
  await page.screenshot({ path: out })
  console.log('SHOT_OK ' + out)
  if (errors.length) console.log('PAGE_ERRORS:\n' + errors.slice(0, 20).join('\n'))
  else console.log('no page errors')
} finally {
  await browser.close()
}
