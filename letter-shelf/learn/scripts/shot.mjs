// Screenshots of the explainer in headless Chrome on the Mac's GPU (puppeteer-core, the studio's
// copy), with the page's console errors printed. For checking, not for the page itself.
//   node learn/scripts/shot.mjs <out.png> [--url U] [--w 1440] [--h 900] [--dpr 2] [--sel CSS]
//        [--scroll CSS] [--wait ms] [--full] [--eval JS] [--steps JSON] [--reduce]
// --steps is a list of { move: [x, y] } | { down } | { up } | { wait: ms } | { click: CSS } |
// { eval: JS } | { shot: name } (x, y in CSS px inside --sel's box), for driving a figure.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '../../studio/package.json'))
const puppeteer = require('puppeteer-core')

const args = process.argv.slice(2)
const out = args[0]
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`)
  return i < 0 ? d : args[i + 1]
}
const flag = (k) => args.includes(`--${k}`)
const url = opt('url', 'http://localhost:5191/')
const W = Number(opt('w', 1440))
const H = Number(opt('h', 900))
const dpr = Number(opt('dpr', 2))
const sel = opt('sel', null)
const wait = Number(opt('wait', 4000))

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/learn-pptr-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars'],
})
const errors = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: H, deviceScaleFactor: dpr, isMobile: W < 600, hasTouch: W < 600 })
  if (flag('reduce')) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`))
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  if (flag('full')) {
    // walk down the page so lazy images load and the figures near each screen start
    const h = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < h; y += Math.round(H * 0.8)) {
      await page.evaluate((yy) => window.scrollTo(0, yy), y)
      await new Promise((r) => setTimeout(r, 350))
    }
    await page.evaluate(() => window.scrollTo(0, 0))
    await new Promise((r) => setTimeout(r, 800))
  }
  const scrollTo = opt('scroll', sel)
  if (scrollTo) {
    await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), scrollTo)
  }
  await new Promise((r) => setTimeout(r, wait))
  if (opt('eval', null)) console.log('eval:', await page.evaluate(opt('eval')))
  const box = async () => {
    if (!sel) return null
    return page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect()
      return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, vx: r.left, vy: r.top }
    }, sel)
  }
  // --each CSS: one shot per matching element (scrolled to, then clipped to its box)
  if (opt('each', null)) {
    const n = await page.evaluate((s) => document.querySelectorAll(s).length, opt('each'))
    for (let i = 0; i < n; i++) {
      await page.evaluate((s, i) => document.querySelectorAll(s)[i].scrollIntoView({ block: 'start' }), opt('each'), i)
      await new Promise((r) => setTimeout(r, Number(opt('settle', 1500))))
      const b = await page.evaluate((s, i) => {
        const r = document.querySelectorAll(s)[i].getBoundingClientRect()
        return { x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height }
      }, opt('each'), i)
      await page.screenshot({ path: out.replace(/\.png$/, `-${String(i).padStart(2, '0')}.png`), clip: { x: Math.max(0, b.x - 40), y: b.y, width: Math.min(W, b.width + 80), height: b.height }, captureBeyondViewport: true })
    }
    console.log('each', n)
  }
  const steps = JSON.parse(opt('steps', '[]'))
  let n = 0
  for (const s of steps) {
    const b = await box()
    if (s.move) await page.mouse.move(b.vx + s.move[0], b.vy + s.move[1], { steps: s.n || 8 })
    if (s.down) await page.mouse.down()
    if (s.up) await page.mouse.up()
    if (s.wait) await new Promise((r) => setTimeout(r, s.wait))
    if (s.click) await page.click(s.click)
    if (s.eval) console.log('eval:', await page.evaluate(s.eval))
    if (s.shot) {
      const bb = await box()
      await page.screenshot({ path: out.replace(/\.png$/, `-${s.shot}.png`), clip: bb ? { x: bb.x, y: bb.y, width: bb.width, height: bb.height } : undefined, captureBeyondViewport: false })
      n++
    }
  }
  if (!opt('each', null) && (!steps.some((s) => s.shot) || flag('final'))) {
    const b = await box()
    await page.screenshot({ path: out, fullPage: flag('full'), clip: b && !flag('full') ? { x: b.x, y: b.y, width: b.width, height: b.height } : undefined, captureBeyondViewport: flag('full') })
  }
  console.log('shot', out, n ? `(+${n} steps)` : '')
} finally {
  await browser.close()
  if (errors.length) console.log('page errors:\n' + errors.join('\n'))
}
