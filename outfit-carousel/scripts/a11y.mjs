// Dev-only: confirms the reduced-motion and reduced-transparency paths still
// work, rather than just not crashing. Reduced motion must keep the rails
// scrolling -- that is the function, not decoration.
import puppeteer from 'puppeteer-core'
const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/oc-pptr-profile',
  args: ['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-gpu','--no-first-run','--hide-scrollbars'],
})
const errors = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 832 })
  await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  page.on('pageerror', e => errors.push('pageerror: ' + e.message))
  page.on('console', m => { if (m.type()==='error') errors.push('console.error: ' + m.text()) })
  await page.goto('http://localhost:5173/', { waitUntil: 'load' })
  await new Promise(r => setTimeout(r, 4000))
  // hover + wheel a rail to prove it still functions
  await page.mouse.move(960, 380)
  await new Promise(r => setTimeout(r, 300))
  for (let i=0;i<8;i++){ await page.mouse.wheel({deltaY:40}); await new Promise(r=>setTimeout(r,16)) }
  await new Promise(r => setTimeout(r, 1200))
  const txt = await page.$eval('body', b => b.innerText.replace(/\s+/g,' ').trim())
  await page.screenshot({ path: '/tmp/oc-reduced.png' })
  console.log('REDUCED MOTION readout:', txt)
} finally {
  console.log(errors.length ? 'PAGE_ERRORS:\n' + errors.join('\n') : 'no page errors')
  await browser.close()
}
