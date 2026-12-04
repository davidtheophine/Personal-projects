// Drive the studio's library like a person: pick an envelope, a stamp and a letter, save the
// set, and screenshot the library (top, then scrolled to the stamps and letters).
//   node scripts/library-test.mjs <outPrefix>
import puppeteer from 'puppeteer-core'

const out = process.argv[2] || '/tmp/library'
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/letter-shelf-studio-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=1600,940'],
  defaultViewport: { width: 1600, height: 940, deviceScaleFactor: 2 },
})
const page = await browser.newPage()
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await wait(9000)
const click = async (selector, text) => {
  const ok = await page.evaluate(
    (sel, t) => {
      const el = [...document.querySelectorAll(sel)].find((e) => !t || e.textContent.trim().includes(t))
      if (el) el.click()
      return !!el
    },
    selector,
    text,
  )
  if (!ok) logs.push(`[test] nothing to click: ${selector} ${text ?? ''}`)
  await wait(900)
}
// a whole set first, then swap two of its parts from others
await page.evaluate(() => window.__studioSetDirection('archive'))
await wait(1500)
await click('.grid-envelope .tile-face', 'Midnight')
await click('.grid-stamp .tile-face[title*="Glassine"]')
await wait(1500)
await click('.library .save', 'Save set')
await page.evaluate(() => {
  const i = document.querySelector('.naming input')
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
  set.call(i, 'Night archive')
  i.dispatchEvent(new Event('input', { bubbles: true }))
})
await wait(300)
await click('.naming .save', 'Save')
await wait(3500)
await page.screenshot({ path: `${out}-top.png` })
await page.evaluate(() => document.querySelector('.library').scrollTo(0, 1500))
await wait(2500)
await page.screenshot({ path: `${out}-stamps.png` })
await page.evaluate(() => document.querySelector('.library').scrollTo(0, 99999))
await wait(2500)
await page.screenshot({ path: `${out}-letters.png` })
const saved = await (await fetch('http://localhost:5178/__studio/saved')).json()
console.log('saved sets on disk:', saved.map((s) => `${s.name} (${Object.values(s.source || {}).join(', ')})`).join('; '))
console.log(logs.filter((l) => !/DevTools|vite/.test(l)).slice(-10).join('\n'))
await browser.close()
