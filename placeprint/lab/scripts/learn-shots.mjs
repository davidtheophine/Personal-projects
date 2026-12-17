// Screenshots of the explainer (learn/), headless on the Mac's GPU: the hero and every section, once
// every live figure has drawn. Starts its own dev server and closes it (nothing is left running).
//   node scripts/learn-shots.mjs [--out /tmp/pp-learn] [--width 1440] [--interact]
// --interact also uses a few controls (a place, the zoom, a switch) and checks each figure draws again.
// Prints any error on the page, and which figures drew.
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : def
}
const out = arg('out', '/tmp/pp-learn')
const width = Number(arg('width', 1440))
mkdirSync(out, { recursive: true })
const FIGS = ['hero', 'fig-fields', 'fig-strands']

const server = await createServer({ root, configFile: join(root, 'vite.config.js'), logLevel: 'error', server: { port: 6100 + Math.floor(Math.random() * 300), strictPort: false, open: false } })
await server.listen()
const base = server.resolvedUrls.local[0]
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: process.env.PROFILE || '/tmp/pp-shots-profile', // PROFILE=… when another shots script holds this one
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', `--window-size=${width},900`],
})
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const errors = []
let failed = false
try {
  const page = await browser.newPage()
  await page.setViewport({ width, height: 900, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
  await page.goto(`${base}learn/`, { waitUntil: 'networkidle0', timeout: 60000 })
  // scroll down a screen at a time, so every figure comes near and starts
  const H = await page.evaluate(() => document.body.scrollHeight)
  for (let y = 0; y < H; y += 700) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y)
    await sleep(250)
  }
  const t0 = Date.now()
  let drawn = []
  while (Date.now() - t0 < 90000) {
    drawn = await page.evaluate(() => Object.keys((window.__learn && window.__learn.drawn) || {}))
    if (FIGS.every((f) => drawn.includes(f))) break
    await sleep(500)
  }
  await sleep(1500) // the thumbnails and the words' ink
  const missing = FIGS.filter((f) => !drawn.includes(f))
  console.log(`drew ${drawn.length} of ${FIGS.length}${missing.length ? ` · missing ${missing.join(', ')}` : ''}`)
  if (missing.length) failed = true
  const learnErrors = await page.evaluate(() => (window.__learn && window.__learn.errors) || [])
  for (const e of learnErrors) errors.push(`learn: ${e}`)
  // the hero, then each section on its own
  const parts = await page.evaluate(() => {
    const els = [document.querySelector('h1'), ...document.querySelectorAll('main > section, main > footer')]
    return els.map((el, i) => ({ i, title: el.dataset ? el.dataset.title || (el.tagName === 'H1' ? 'hero' : 'footer') : 'x' }))
  })
  for (const p of parts) {
    const box = await page.evaluate((i) => {
      const els = [document.querySelector('h1'), ...document.querySelectorAll('main > section, main > footer')]
      const el = els[i]
      if (i === 0) {
        const meta = document.querySelector('.meta')
        const a = el.getBoundingClientRect()
        const b = meta.getBoundingClientRect()
        return { x: 0, y: a.top + scrollY - 20, w: innerWidth, h: b.bottom - a.top + 40 }
      }
      const r = el.getBoundingClientRect()
      return { x: 0, y: r.top + scrollY - 20, w: innerWidth, h: r.height + 40 }
    }, p.i)
    await page.evaluate((y) => window.scrollTo(0, Math.max(0, y - 100)), box.y)
    await sleep(400)
    const file = join(out, `${String(p.i).padStart(2, '0')}-${p.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`)
    await page.screenshot({ path: file, clip: { x: 0, y: box.y, width: box.w, height: Math.min(box.h, 8000) }, captureBeyondViewport: true })
    console.log(`shot ${file}`)
  }
  // --interact: use a few controls and shoot the figures they change (each must draw again)
  if (process.argv.includes('--interact')) {
    const act = async (name, fig, fn) => {
      const before = await page.evaluate((f) => window.__learn.drawn[f] || 0, fig)
      await page.evaluate(fn)
      const t1 = Date.now()
      let after = before
      while (Date.now() - t1 < 30000 && after === before) {
        await sleep(300)
        after = await page.evaluate((f) => window.__learn.drawn[f] || 0, fig)
      }
      await sleep(900)
      const el = await page.$(`#${fig}`)
      await el.scrollIntoView()
      await sleep(400)
      await el.screenshot({ path: join(out, `act-${name}.png`) })
      console.log(`${after !== before ? 'ok  ' : 'FAIL'} ${name}: ${fig} ${after !== before ? 'drew again' : 'did not redraw'}`)
      if (after === before) failed = true
    }
    const click = (sel, text) => `(() => { const b = [...document.querySelectorAll('${sel}')].find((x) => x.textContent.trim() === ${JSON.stringify(text)}); b.click() })()`
    const slide = (fig, label, value) => `(() => { const c = [...document.querySelectorAll('#${fig} .ctl')].find((x) => x.querySelector('.lab span').textContent.trim() === ${JSON.stringify(label)}); const i = c.querySelector('input'); i.value = ${value}; i.dispatchEvent(new Event('input', { bubbles: true })) })()`
    await act('strands-everest', 'fig-strands', click('#fig-strands .seg[data-place] button', 'Everest'))
    await act('strands-zoom16', 'fig-strands', slide('fig-strands', 'Zoom', 4))
    await act('strands-sharp', 'fig-strands', slide('fig-strands', 'Sharpness', 1))
    await act('strands-warmth', 'fig-strands', click('#fig-strands .seg[data-key="colour"] button', 'The warmth'))
    await act('strands-all', 'fig-strands', click('#fig-strands .seg[data-key="colour"] button', 'All of it'))
    await act('fields-lines', 'fig-fields', click('#fig-fields .seg[data-mode] button', 'Stream lines'))
    await act('fields-bent', 'fig-fields', click('#fig-fields .seg[data-mode] button', 'Bent by the hills'))
    await act('fields-points', 'fig-fields', click('#fig-fields .seg[data-mode] button', 'The points'))
  }
} catch (e) {
  failed = true
  errors.push(String(e && e.stack ? e.stack : e))
} finally {
  await browser.close()
  await server.close()
}
for (const e of errors) console.log(`ERROR ${e}`)
if (errors.length || failed) process.exitCode = 1
