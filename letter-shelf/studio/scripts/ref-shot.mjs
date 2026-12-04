// A reference page, headless on the GPU: a screenshot, and one zoomed in on its middle.
//   node scripts/ref-shot.mjs <url> <out-prefix>
import puppeteer from 'puppeteer-core'
const [url, out] = process.argv.slice(2)
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-ref-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1440,900'],
  defaultViewport: { width: 1440, height: 900, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {})
await new Promise((r) => setTimeout(r, 6000))
await page.screenshot({ path: `${out}-1.png` })
const text = await page.evaluate(() => document.body.innerText.slice(0, 1500))
console.log(text)
// zoom in: scroll the wheel with ctrl (pinch) at the centre, a few times
await page.mouse.move(720, 450)
for (let i = 0; i < 4; i++) {
  await page.mouse.wheel({ deltaY: -240 })
  await new Promise((r) => setTimeout(r, 400))
}
await new Promise((r) => setTimeout(r, 2500))
await page.screenshot({ path: `${out}-2.png` })
await browser.close()
