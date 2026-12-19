// Headless still of the spike, plus any page/console errors.
//   node spike/scripts/shot.mjs <url> <out.png> [waitMs] [width] [height]
// Uses the system Chrome with SwiftShader (see memory: verifying-webgl-visuals-headless).
import puppeteer from 'puppeteer-core'

const [url = 'http://localhost:5190/?engine=stub', out = '/tmp/forme-tryon.png'] = process.argv.slice(2)
const wait = Number(process.argv[4] || 9000)
const width = Number(process.argv[5] || 1280)
const height = Number(process.argv[6] || 832)

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/forme-pptr-profile',
  protocolTimeout: 180000,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu',
         '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--hide-scrollbars'],
})
try {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1 })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`console.${m.type()}: ${m.text()}`) })
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  // Wait for the scene to report it has drawn with everything loaded.
  await page.waitForFunction('window.__ready === true', { timeout: 120000 }).catch(() => errors.push('timeout: window.__ready never set'))
  await new Promise((r) => setTimeout(r, wait))
  await page.screenshot({ path: out })
  console.log('SHOT_OK ' + out)
  console.log(errors.length ? 'PAGE_ERRORS:\n' + errors.slice(0, 20).join('\n') : 'no page errors')
} finally {
  await browser.close()
}
