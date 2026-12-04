// Drive the studio like a person: one-click Save (and unsave), mix parts and save again, then
// the Saved page: send to Claude, delete. Writes test sets: clear src/look/saved.json after.
//   node scripts/saved-test.mjs <outPrefix>
import puppeteer from 'puppeteer-core'

const out = process.argv[2] || '/tmp/saved'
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
const save = async () => {
  await page.evaluate(() => document.querySelector('.save-toggle').click())
  await wait(900)
  return page.evaluate(() => ({ label: document.querySelector('.save-toggle').textContent.trim(), name: document.querySelector('.head-title h1').textContent }))
}
const tile = async (kind, name) => {
  await page.evaluate((k, n) => [...document.querySelectorAll(`.grid-${k} .tile-face`)].find((t) => t.title.endsWith(n))?.click(), kind, name)
  await wait(900)
}
await page.evaluate(() => window.__studioSetDirection('midnight'))
await wait(1500)
console.log('before:', await page.evaluate(() => document.querySelector('.save-toggle').textContent.trim()))
console.log('saved :', await save())
console.log('again (unsave):', await save())
console.log('saved :', await save())
await page.screenshot({ path: `${out}-saved-btn.png` })
// a mix: the Archive letter and the gold stamp in the Midnight envelope
await tile('letter', 'Archive')
await tile('stamp', 'Glassine & gold')
console.log('mixed :', await save())
// tuned: nudge a slider, then save
await page.evaluate(() => window.__studioDial({ letterPaper: { age: 0.8 } }))
await wait(900)
console.log('tuned :', await save())
await page.evaluate(() => (window.location.hash = 'saved'))
await wait(4500)
await page.screenshot({ path: `${out}-page.png` })
const saved = await (await fetch('http://localhost:5178/__studio/saved')).json()
console.log('on disk:', saved.map((x) => x.name).join(' | '))
console.log(logs.filter((l) => !/DevTools|vite|404/.test(l)).slice(-6).join('\n'))
await browser.close()
