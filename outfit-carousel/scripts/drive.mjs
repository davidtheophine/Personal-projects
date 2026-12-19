// Dev-only interaction check. Drives real pointer + wheel input at the page and
// reports what the app did, so behaviour is verified rather than assumed.
//
//   node scripts/drive.mjs [url] [outDir]
import puppeteer from 'puppeteer-core'

const url = process.argv[2] || 'http://localhost:5173/'
const outDir = process.argv[3] || '/tmp'

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/oc-pptr-profile',
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
         '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
})
const errors = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 832, deviceScaleFactor: 1 })
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()) })
  await page.goto(url, { waitUntil: 'load', timeout: 30000 })
  await new Promise((r) => setTimeout(r, 5000))

  const readout = () => page.$eval('body', (b) => {
    const t = b.innerText.replace(/\s+/g, ' ').trim()
    return t
  })

  const cx = 640, cy = 380
  const steps = []

  // 1. resting state
  steps.push(['rest', await readout()])
  await page.screenshot({ path: `${outDir}/drive-1-rest.png` })

  // 2. hover the horizontal (tops) rail, well outside the stage
  await page.mouse.move(cx + 330, cy)
  await new Promise((r) => setTimeout(r, 400))
  steps.push(['hover tops', await readout()])
  await page.screenshot({ path: `${outDir}/drive-2-hover-tops.png` })

  // 3. wheel it -- should change the worn top and the total
  for (let i = 0; i < 12; i++) {
    await page.mouse.wheel({ deltaY: 40 })
    await new Promise((r) => setTimeout(r, 16))
  }
  await new Promise((r) => setTimeout(r, 1200))
  steps.push(['after wheel tops', await readout()])
  await page.screenshot({ path: `${outDir}/drive-3-wheel-tops.png` })

  // 4. hover the 45deg headwear rail and wheel it
  await page.mouse.move(cx + 250, cy - 250)
  await new Promise((r) => setTimeout(r, 400))
  steps.push(['hover head', await readout()])
  for (let i = 0; i < 10; i++) {
    await page.mouse.wheel({ deltaY: -40 })
    await new Promise((r) => setTimeout(r, 16))
  }
  await new Promise((r) => setTimeout(r, 1200))
  steps.push(['after wheel head', await readout()])
  await page.screenshot({ path: `${outDir}/drive-4-wheel-head.png` })

  // 5. drag-fling the vertical (bottoms) rail
  await page.mouse.move(cx, cy - 300)
  await new Promise((r) => setTimeout(r, 300))
  await page.mouse.down()
  for (let i = 0; i < 10; i++) {
    await page.mouse.move(cx, cy - 300 + i * 22)
    await new Promise((r) => setTimeout(r, 12))
  }
  await page.mouse.up()
  await new Promise((r) => setTimeout(r, 1400))
  steps.push(['after fling bottoms', await readout()])
  await page.screenshot({ path: `${outDir}/drive-5-fling-bottoms.png` })

  for (const [label, text] of steps) console.log(`\n### ${label}\n${text}`)
} finally {
  if (errors.length) console.log('\nPAGE_ERRORS:\n' + errors.slice(0, 20).join('\n'))
  else console.log('\nno page errors')
  await browser.close()
}
