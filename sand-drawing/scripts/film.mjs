// Dev-only: film the sea in slow motion, frame by frame, from headless Chrome (software WebGL).
// Saves numbered PNGs plus frames.json (the simulated clock of each), for stitching a GIF.
//
//   node scripts/film.mjs <outDir> [laps|wash|pull] [frames=70] [slowmo=0.25]
//   pull: with the sea lapping, drag it down from the band mid-lap and let go (a pull-to-refresh)
import puppeteer from 'puppeteer-core'
import fs from 'node:fs'
import path from 'node:path'

const outDir = process.argv[2]
const mode = process.argv[3] || 'laps'
const count = Number(process.argv[4] || 70)
const slowmo = Number(process.argv[5] || 0.25)
fs.mkdirSync(outDir, { recursive: true })
const url = mode === 'wash'
  ? `http://localhost:8099/?demo=sun&p=idleLaps:0&slowmo=${slowmo}`
  : mode === 'pull'
    ? `http://localhost:8099/?demo=sun&slowmo=${slowmo}`
    : `http://localhost:8099/?slowmo=${slowmo}`
const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/sand-pptr-profile-film',
  protocolTimeout: 240000,
  args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--disable-gpu', '--hide-scrollbars'],
})
const page = await browser.newPage()
await page.setViewport({ width: 402, height: 874, deviceScaleFactor: 1 })
await page.goto(url, { waitUntil: 'load' })
await page.waitForFunction(() => window.__sand && window.__sand.engine.frameCount > 2, { timeout: 120000 })
await new Promise((r) => setTimeout(r, 800))
if (mode === 'wash') await page.keyboard.press('w')
const frames = []
const shoot = async () => {
  const clock = await page.evaluate(() => window.__sand.engine.wave.clock)
  const file = path.join(outDir, `f${String(frames.length).padStart(3, '0')}.png`)
  await page.screenshot({ path: file })
  frames.push({ file, clock })
}
if (mode === 'pull') {
  // wait until a lap is running up, then grab the sea and pull it down, filming throughout
  await page.waitForFunction(() => { const w = window.__sand.engine.wave; return w.surges > 0 && w.vel > 15 }, { timeout: 120000, polling: 50 })
  await page.mouse.move(201, 70)
  await page.mouse.down()
  for (let y = 70; y <= 560; y += 35) {
    await page.mouse.move(201, y)
    await shoot()
  }
  await page.mouse.up()
}
for (let i = frames.length; i < count; i++) {
  await new Promise((r) => setTimeout(r, 120))
  await shoot()
}
fs.writeFileSync(path.join(outDir, 'frames.json'), JSON.stringify(frames))
await browser.close()
console.log('FILMED', frames.length, 'frames over', (frames.at(-1).clock - frames[0].clock).toFixed(2), 's of sea time')
