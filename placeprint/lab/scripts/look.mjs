// Screenshots of the lab itself, headless on the Mac's GPU, on scratch files (?scratch: his saved
// and state files are never touched). Starts its own dev server and closes it.
//   node scripts/look.mjs [--out /tmp/pp-lab] [steps…]
// Steps: "template:contour" "view:sheet" "ground:Light" "zoom:4" "more" "suggestion:2" "wait:3000" "key:h"
//        "hover:<selector>" "click:<selector>" "drag:<selector>[@fx,fy]|dx[|dy]"
//        "type:Lisbon" (search the Place box and take the first result) "fill:Name=Some words"
//        "shot:name"
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
let out = '/tmp/pp-lab'
const steps = []
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out') out = args[++i]
  else steps.push(args[i])
}
mkdirSync(out, { recursive: true })
rmSync(join(root, '.lab', 'scratch'), { recursive: true, force: true }) // a fresh scratch lab each time

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 5900 + Math.floor(Math.random() * 90), strictPort: false, open: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/pp-shots-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,1000'],
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1600, height: 1000, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}${process.env.STACK ? `\n${e.stack}` : ''}`))
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(`${m.type()}: ${m.text()}`))
  await page.goto(`${base}?scratch`, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('.x-shell', { timeout: 30000 })
  await sleep(3500)
  let n = 0
  const shot = async (name) => {
    const file = join(out, `${String(n++).padStart(2, '0')}-${name}.png`)
    await page.screenshot({ path: file })
    console.log(`shot ${file}`)
  }
  if (!steps.length) steps.push('shot:start')
  for (const s of steps) {
    const [k, ...rest] = s.split(':')
    const v = rest.join(':')
    if (k === 'shot') await shot(v || 'shot')
    else if (k === 'wait') await sleep(Number(v))
    else if (k === 'template') {
      await page.evaluate((name) => {
        const items = [...document.querySelectorAll('.x-side .x-item')]
        const it = items.find((x) => (x.querySelector('.x-item-name')?.textContent || '').trim().toLowerCase().startsWith(name))
        it && it.click()
      }, v)
      await sleep(2500)
    } else if (k === 'view' || k === 'ground') {
      await page.evaluate((label) => {
        const b = [...document.querySelectorAll('.x-viewbar button')].find((x) => x.textContent.trim().toLowerCase() === label.toLowerCase())
        b && b.click()
      }, v)
      await sleep(2500)
    } else if (k === 'more') {
      await page.keyboard.press('v')
      await sleep(2500)
    } else if (k === 'suggestion') {
      await page.evaluate((i) => document.querySelectorAll('.x-suggest-row button')[Number(i)]?.click(), v)
      await sleep(2000)
    } else if (k === 'zoom') {
      const box = await page.evaluate(() => {
        const r = document.querySelector('.pp-canvas').getBoundingClientRect()
        return { x: r.left + r.width * 0.35, y: r.top + r.height * 0.3 }
      })
      await page.mouse.move(box.x, box.y)
      for (let i = 0; i < Math.round(Math.log(Number(v)) / 0.22); i++) {
        await page.mouse.wheel({ deltaY: -100 })
        await sleep(30)
      }
      await sleep(1200)
    } else if (k === 'type') {
      await page.click('.pp-search input')
      await page.keyboard.type(v)
      await page.waitForSelector('.pp-found button', { timeout: 15000 })
      await sleep(400)
      await page.click('.pp-found button')
      await page.waitForFunction(() => !document.querySelector('.pp-status'), { timeout: 60000 }).catch(() => {})
      await sleep(3500)
    } else if (k === 'fill') {
      // fill:<label>=<text>, into the text field with that label (an empty text clears it)
      const [label0, ...t] = v.split('=')
      const fast = label0.startsWith('!') // "fill:!Name=…" types with no pause between keys
      const label = fast ? label0.slice(1) : label0
      const sel = await page.evaluate((lab) => {
        const f = [...document.querySelectorAll('.x-float.right .dk-text')].find((x) => x.querySelector('.dk-label')?.textContent.trim().toLowerCase() === lab.toLowerCase())
        if (!f) return null
        f.querySelector('textarea').setAttribute('data-look', '1')
        return '[data-look="1"]'
      }, label)
      if (sel) {
        await page.click(sel)
        await page.$eval(sel, (el) => el.select())
        await page.keyboard.press('Backspace')
        await page.keyboard.type(t.join('='), { delay: fast ? 0 : 15 })
        await page.evaluate(() => document.querySelector('[data-look="1"]')?.removeAttribute('data-look'))
        await page.keyboard.press('Tab')
      }
      await sleep(2500)
    } else if (k === 'hover' || k === 'click') {
      // hover:<css selector> (its card shows after a moment) · click:<css selector>
      const el = await page.$(v)
      if (el) {
        await el.evaluate((x) => x.scrollIntoView({ block: 'center' }))
        await sleep(300)
        if (k === 'hover') await el.hover()
        else await el.click()
      } else console.log(`no ${v}`)
      await sleep(k === 'hover' ? 1100 : 700)
    } else if (k === 'drag') {
      // drag:<css selector>|dx[|dy]: press in its middle (or at x,y within it: "sel@0.3,0.5"), move
      // by dx, dy in small steps, let go
      const [selAt, dx = '0', dy = '0'] = v.split('|')
      const [sel, where] = selAt.split('@')
      const el = await page.$(sel)
      if (el) {
        await el.evaluate((x) => x.scrollIntoView({ block: 'center' }))
        await sleep(300)
        const b = await el.boundingBox()
        const [fx, fy] = where ? where.split(',').map(Number) : [0.5, 0.5]
        const x0 = b.x + b.width * fx
        const y0 = b.y + b.height * fy
        await page.mouse.move(x0, y0)
        await page.mouse.down()
        const n = 12
        for (let i = 1; i <= n; i++) {
          await page.mouse.move(x0 + (Number(dx) * i) / n, y0 + (Number(dy) * i) / n)
          await sleep(16)
        }
        await page.mouse.up()
      } else console.log(`no ${sel}`)
      await sleep(700)
    } else if (k === 'key') {
      await page.keyboard.press(v.length === 1 ? `Key${v.toUpperCase()}` : v)
      await sleep(900)
    } else if (k === 'eval') {
      console.log(await page.evaluate(v))
    }
  }
} finally {
  await browser.close()
  await server.close()
}
if (errors.length) console.log(`errors:\n  ${[...new Set(errors)].slice(0, 20).join('\n  ')}`)
