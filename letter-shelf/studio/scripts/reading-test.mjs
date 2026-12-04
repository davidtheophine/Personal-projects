// The reading view, the change note and the colourways, in headless Chrome on the Mac's GPU.
//   node scripts/reading-test.mjs [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-reading'
mkdirSync(out, { recursive: true })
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
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const settle = async (ms = 600) => {
  await wait(ms)
  // until the studio has nothing left to draw
  for (let i = 0; i < 40; i++) {
    const busy = await page.evaluate(() => document.querySelector('.change-note')?.dataset.drawing === 'true')
    if (!busy) break
    await wait(150)
  }
}
const shot = async (name) => {
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log('shot', name)
}
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
// the reading view's own defaults
await page.evaluate(() => {
  localStorage.removeItem('letter-shelf-studio:read-radius')
  localStorage.removeItem('letter-shelf-studio:read-mode')
})
await page.reload({ waitUntil: 'load' })
await wait(6000)
await page.evaluate(() => window.__studioSetDirection('bond'))
await page.evaluate(() => window.__studioView('envelope'))
await page.evaluate(() => window.__studioOnly('all'))
await settle(3000)
// open Envelope › Paper, as a person would
await page.evaluate(() => {
  const t = [...document.querySelectorAll('.dialkit-folder-title')].find((e) => e.textContent.trim() === 'Paper')
  t?.closest('.dialkit-folder-header')?.click()
})
await wait(700)
await shot('01-studio')

// the long letter, read on the phone: the letters desk
await page.evaluate(() => {
  window.__studioView('letter')
  window.__studioOnly('read')
  window.__studioDial({ mail: 'ines' })
})
await settle(2500)
for (const [mode, u] of [['foot', 0], ['foot', 700], ['both', 700], ['plain', 700]]) {
  await page.evaluate((m, x) => window.__studioRead(x, m), mode, u)
  await settle(900)
  await shot(`02-read-${mode}-${u}`)
}
// a drag and a flick on the phone
const pad = await page.$('.read-pad')
const box = await pad.boundingBox()
const x = box.x + box.width / 2
await page.evaluate(() => window.__studioRead(0, 'foot'))
await page.mouse.move(x, box.y + box.height * 0.7)
await page.mouse.down()
for (let i = 1; i <= 8; i++) {
  await page.mouse.move(x, box.y + box.height * 0.7 - i * 30)
  await wait(12)
}
await page.mouse.up()
await wait(1800)
const after = await page.evaluate(() => window.__studioPerf && document.querySelector('.read-pad') ? 1 : 0)
await shot('03-after-flick')
// overscroll at the top: pulled down, then let go
await page.evaluate(() => window.__studioRead(0, 'foot'))
await page.mouse.move(x, box.y + 300)
await page.mouse.down()
await page.mouse.move(x, box.y + 380, { steps: 6 })
await wait(400)
await shot('04-stretched')
await page.mouse.up()
await wait(900)
await shot('05-back')

// the envelopes desk: the envelope waits at the foot
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('read')
  window.__studioRead(420, 'foot')
})
await settle(2500)
await shot('06-read-envelope')

// a dial for a part that's not on this desk: the desk moves, the note says so
await page.evaluate(() => {
  window.__studioView('letter')
  window.__studioOnly('all')
})
await settle(1500)
await page.evaluate(() => window.__studioUserDial({ envelopePaper: { color: '#C8775A' } }))
await wait(250)
await shot('07-note-moved')
await settle(2600)
// a dial that needs another one
await page.evaluate(() => window.__studioUserDial({ envelopeMaking: { liner: '#2E6B4A' } }))
await wait(300)
await shot('08-note-needs')
const state = await page.evaluate(() => ({ note: document.querySelector('.change-note')?.innerText, tabs: [...document.querySelectorAll('.head-desk [aria-selected="true"]')].map((b) => b.textContent) }))
console.log(JSON.stringify(state))
console.log(logs.filter((l) => !/Download the React DevTools/.test(l)).slice(-15).join('\n'))
void after
await browser.close()
