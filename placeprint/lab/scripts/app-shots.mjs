// Screenshots of the release version (/app/), headless on the Mac's GPU. Starts its own dev server
// and closes it. The browser is told it's in Lisbon (a test place, so no real location is used).
//   node scripts/app-shots.mjs [--out /tmp/pp-app] [--deny] [--phone] [--reduce] [--size 1100x700] [--base http://…/] [steps…]
// Steps: "wait:3000" "shot:name" "click:<selector>" "type:Tokyo" "eval:<js>" "hover:<selector>" "download"
//   and for the levels: "tap:<selector>" (a click, no wait after), "key:Escape", "at:0.3,0.5" (a click
//   at that share of the stage), "move:0.3,0.5", "drag:0.5,0.5,0.8,0.5[,steps]" (within the stage),
//   "frames:name,6,120" (six shots 120 ms apart, for a transition), "slow:4" (the page's clock a
//   quarter speed, so frames catch a transition step by step)
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
let out = '/tmp/pp-app'
let deny = false
let phone = false
let reduce = false
let size = [1440, 900]
let at = '' // (--base: a page already served, say the hosted build, instead of a dev server)
const steps = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i]
  else if (args[i] === '--deny') deny = true
  else if (args[i] === '--phone') phone = true
  else if (args[i] === '--reduce') reduce = true
  else if (args[i] === '--size') size = args[++i].split('x').map(Number)
  else if (args[i] === '--base') at = args[++i]
  else steps.push(args[i])
}
mkdirSync(out, { recursive: true })
const server = at ? null : await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 6200 + Math.floor(Math.random() * 90), strictPort: false, open: false } })
if (server) await server.listen()
const base = server ? server.resolvedUrls.local[0] : at.replace(/\/?$/, '/')
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/pp-shots-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
try {
  const ctx = browser.defaultBrowserContext()
  if (!deny) await ctx.overridePermissions(base, ['geolocation'])
  else await ctx.clearPermissionOverrides()
  const page = await browser.newPage()
  await page.setViewport(phone ? { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true } : { width: size[0], height: size[1], deviceScaleFactor: 2 })
  if (!deny) await page.setGeolocation({ latitude: 38.7223, longitude: -9.1393 })
  if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  const cdp = await page.createCDPSession()
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: out })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`))
  await page.goto(`${base}app/`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.pl', { timeout: 30000 })
  await sleep(2500)
  let n = 0
  for (const s of steps) {
    const [k, ...rest] = s.split(':')
    const v = rest.join(':')
    if (k === 'wait') await sleep(Number(v))
    else if (k === 'shot') {
      const file = join(out, `${String(n++).padStart(2, '0')}-${v || 'shot'}.png`)
      await page.screenshot({ path: file, fullPage: phone })
      console.log(`shot ${file}`)
    } else if (k === 'click') {
      const el = await page.$(v)
      if (el) await el.click()
      else console.log(`no ${v}`)
      await sleep(700)
    } else if (k === 'hover') {
      const el = await page.$(v)
      if (el) await el.hover()
      else console.log(`no ${v}`)
    } else if (k === 'type') {
      await page.click('.pl-search input')
      await page.keyboard.type(v)
      await page.waitForSelector('.pl-found button', { timeout: 15000 })
      await sleep(300)
      await page.click('.pl-found button')
      await sleep(4000)
    } else if (k === 'tap') {
      const el = await page.$(v)
      if (el) await el.click()
      else console.log(`no ${v}`)
    } else if (k === 'key') await page.keyboard.press(v)
    else if (k === 'at' || k === 'move' || k === 'drag') {
      const r = await page.$eval('.pl-stage', (el) => {
        const b = el.getBoundingClientRect()
        return { x: b.left, y: b.top, w: b.width, h: b.height }
      })
      const n = v.split(',').map(Number)
      const P = (fx, fy) => [r.x + fx * r.w, r.y + fy * r.h]
      if (k === 'at') await page.mouse.click(...P(n[0], n[1]))
      else if (k === 'move') await page.mouse.move(...P(n[0], n[1]), { steps: 4 })
      else {
        await page.mouse.move(...P(n[0], n[1]))
        await page.mouse.down()
        await page.mouse.move(...P(n[2], n[3]), { steps: n[4] || 12 })
        await page.mouse.up()
      }
    } else if (k === 'frames') {
      const [name, count, every] = v.split(',')
      for (let i = 0; i < Number(count); i++) {
        const file = join(out, `${String(n++).padStart(2, '0')}-${name}-${i}.png`)
        await page.screenshot({ path: file })
        console.log(`shot ${file}`)
        await sleep(Number(every))
      }
    } else if (k === 'slow') {
      // the page's clock (performance.now and animation frames) run slower by this much, so "frames:"
      // catches a transition step by step ("slow:1" puts it back)
      await page.evaluate((f) => {
        const P = performance
        const real = window.__realNow || (window.__realNow = P.now.bind(P))
        const raf = window.__realRaf || (window.__realRaf = window.requestAnimationFrame.bind(window))
        const t0 = real()
        const v0 = window.__virt ? window.__virt(t0) : t0
        const virt = (t) => v0 + (t - t0) / f
        window.__virt = virt
        P.now = () => virt(real())
        window.requestAnimationFrame = (cb) => raf((t) => cb(virt(t)))
      }, Number(v) || 1)
    } else if (k === 'eval') console.log(await page.evaluate(v))
    else if (k === 'download') {
      const before = new Set(readdirSync(out))
      await page.click('.pl-download')
      let file = null
      for (let i = 0; i < 60 && !file; i++) {
        await sleep(500)
        file = readdirSync(out).find((f) => !before.has(f) && f.endsWith('.png'))
      }
      console.log(file ? `downloaded ${join(out, file)} (${Math.round(statSync(join(out, file)).size / 1024)} KB)` : 'no download')
    }
  }
} finally {
  await browser.close()
  if (server) await server.close()
}
if (errors.length) console.log(`errors:\n  ${[...new Set(errors)].slice(0, 20).join('\n  ')}`)
