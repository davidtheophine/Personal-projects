// Put parts on in their colourways from the library, as a person would: a set, then an
// envelope in another colour, then a letter paper in another. Screenshots each, and prints the
// set's name as the header shows it.
//   node scripts/colourways-test.mjs [outDir]
import puppeteer from 'puppeteer-core'
import { mkdirSync } from 'node:fs'

const out = process.argv[2] || '/tmp/letter-shelf-colourways'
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
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto('http://localhost:5178/', { waitUntil: 'load' })
await wait(7000)
await page.evaluate(() => {
  window.__studioView('envelope')
  window.__studioOnly('all')
  window.__studioSetDirection('kraft')
})
await wait(2500)
// the n-th colourway of the tile named `name` in `kind`'s grid
const way = (kind, name, n) =>
  page.evaluate(
    (k, nm, i) => {
      const tile = [...document.querySelectorAll(`.grid-${k} .tile`)].find((t) => t.querySelector('.tile-face')?.title.endsWith(nm))
      const dot = tile?.querySelectorAll('.way')[i]
      dot?.click()
      return dot ? dot.title : null
    },
    kind,
    name,
    n,
  )
const title = () => page.evaluate(() => document.querySelector('.head-title h1')?.textContent)
console.log('start:', await title())
console.log('clicked', await way('envelope', 'Kraft parcel', 3))
await wait(2500)
console.log('then:', await title())
await page.screenshot({ path: `${out}/1-envelope-way.png` })
console.log('clicked', await way('letter', 'Cotton laid', 4))
await wait(2500)
console.log('then:', await title())
await page.screenshot({ path: `${out}/2-letter-way.png` })
console.log('clicked', await way('envelope', 'Kraft parcel', 0))
await wait(1500)
console.log('back:', await title())
console.log(logs.join('\n'))
await browser.close()
