// Dev-only visual check: drives the system Chrome (software WebGL2 via SwiftShader) against the
// Expo web build, takes a phone-sized screenshot, and fails on GL errors or a blank frame.
//
//   node scripts/shot.mjs --url "http://localhost:8099/?demo=sun" --out /tmp/sand.png
//     [--dpr 2] [--wait 9000] [--draw] [--wave] [--seq "1,2,3"]
//
// --draw    trace a scribble with the mouse (exercises the real gesture path)
// --wave    press W after drawing to send a wash
// --pull Y  drag the sea down from the band to y=Y (pt) and let go (with --hold: keep holding
//           it through the --seq shots, at x = --px)
// --stick   tap the stick to pick it up, then write with it (the shot is taken mid-stroke)
// --putdown after --stick: lift the finger and press Put down
// --drag    drag the stick lying on the sand by one end
// --save    press Save (on the web that downloads the frame) and report the image it made
// --seq     extra screenshots at these seconds after the first (out-1.png, out-2.png, ...)
import puppeteer from 'puppeteer-core'

const args = process.argv.slice(2)
const opt = (name, dflt) => {
  const i = args.indexOf('--' + name)
  if (i < 0) return dflt
  const v = args[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const url = opt('url', 'http://localhost:8099/')
const out = opt('out', '/tmp/sand.png')
const dpr = Number(opt('dpr', 2))
const wait = Number(opt('wait', 9000))
const draw = !!opt('draw', false)
const wave = !!opt('wave', false)
const pull = opt('pull', false) // pull the sea down from the band to this y (pt), then let go
const hold = !!opt('hold', false)
const px = Number(opt('px', 201))
const stick = !!opt('stick', false)
const putdown = !!opt('putdown', false)
const drag = !!opt('drag', false)
const save = !!opt('save', false)
const seq = String(opt('seq', '')).split(',').filter(Boolean).map(Number)
const width = Number(opt('w', 402))
const height = Number(opt('h', 874))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.launch({
  headless: true,
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  userDataDir: '/tmp/sand-pptr-profile',
  protocolTimeout: 240000,
  args: [
    '--enable-unsafe-swiftshader',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-networking',
    '--hide-scrollbars',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
})
let failed = false
try {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: dpr, isMobile: false, hasTouch: false })
  const errors = []
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message))
  page.on('console', (m) => {
    const t = m.text()
    if (m.type() === 'error') errors.push('console.error: ' + t)
    if (t.startsWith('[probe]')) console.log(t)
  })
  await page.goto(url, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => window.__sand && window.__sand.engine && window.__sand.engine.frameCount > 2, {
    timeout: 120000,
    polling: 500,
  })
  if (draw) {
    // a loose spiral and a few strokes across the middle of the beach
    const cx = width / 2
    const cy = height * 0.6
    await page.mouse.move(cx, cy)
    await page.mouse.down()
    for (let i = 0; i <= 90; i++) {
      const a = i * 0.16
      const r = 8 + i * 1.25
      await page.mouse.move(cx + Math.cos(a) * r, cy + Math.sin(a) * r, { steps: 2 })
      await sleep(12)
    }
    await page.mouse.up()
    await sleep(400)
    await page.mouse.move(40, height * 0.32)
    await page.mouse.down()
    for (let i = 0; i <= 40; i++) {
      await page.mouse.move(40 + i * 8, height * 0.32 + Math.sin(i * 0.35) * 18, { steps: 2 })
      await sleep(12)
    }
    await page.mouse.up()
    await sleep(600)
  }
  if (wave) {
    await page.keyboard.press('w')
  }
  let holding = false
  if (stick) {
    // tap it where it lies, wait for it to lift into the hand, then write a wavy line with it
    const c = await page.evaluate(() => window.__sand.engine.stick.center)
    await page.mouse.move(c.x, c.y)
    await page.mouse.down()
    await sleep(60)
    await page.mouse.up()
    await sleep(900)
    const x0 = width * 0.3
    const y0 = height * 0.36
    await page.mouse.move(x0, y0)
    await page.mouse.down()
    for (let i = 0; i <= 60; i++) {
      await page.mouse.move(x0 + i * 3.2, y0 + Math.sin(i * 0.2) * 26 + i * 1.2, { steps: 2 })
      await sleep(14)
    }
    holding = true // keep the finger down: the shot shows the stick in the hand, mid-stroke
    if (putdown) {
      await page.mouse.up()
      holding = false
      await sleep(500)
      await page.click('[aria-label="Put the stick down"]')
      await sleep(900)
    }
  }
  if (drag) {
    // grab it near one end and pull it down and across: it should swing round behind the finger
    const a = await page.evaluate(() => {
      const ax = window.__sand.engine.stick.axis
      return { x: ax.tip.x + (ax.end.x - ax.tip.x) * 0.1, y: ax.tip.y + (ax.end.y - ax.tip.y) * 0.1 }
    })
    await page.mouse.move(a.x, a.y)
    await page.mouse.down()
    for (let i = 1; i <= 30; i++) {
      await page.mouse.move(a.x + i * 3, a.y - i * 5, { steps: 2 })
      await sleep(16)
    }
    await page.mouse.up()
    await sleep(400)
  }
  if (pull) {
    const toY = Number(pull)
    const x0 = hold ? px : width * 0.5
    await page.mouse.move(x0, 70)
    await page.mouse.down()
    for (let y = 70; y <= toY; y += 12) {
      await page.mouse.move(x0 + Math.sin(y / 40) * 6, y)
      await sleep(30)
    }
    await sleep(500)
    if (hold) holding = true
    else await page.mouse.up()
  }
  await sleep(wait)
  const report = await page.evaluate(async () => {
    const e = window.__sand.engine
    const cap = await e.capture()
    const d = cap.overview.data
    let sum = 0
    let sum2 = 0
    const n = d.length / 4
    for (let i = 0; i < d.length; i += 4) {
      const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
      sum += l
      sum2 += l * l
    }
    const mean = sum / n
    return {
      errors: e.errors,
      probe: e.probeInfo,
      frames: e.frameCount,
      phase: e.wave.phase,
      luma: { mean: +mean.toFixed(1), std: +Math.sqrt(Math.max(0, sum2 / n - mean * mean)).toFixed(1) },
    }
  })
  await page.screenshot({ path: out })
  console.log('SHOT ' + out)
  if (save) {
    await page.click('[aria-label="Save to Photos"]')
    await page.waitForFunction(() => window.__sandLastSave, { timeout: 60000, polling: 200 })
    const saved = await page.evaluate(async () => {
      const s = window.__sandLastSave
      const buf = new Uint8Array(await (await fetch(s.url)).arrayBuffer())
      let bin = ''
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
      return { w: s.w, h: s.h, bytes: s.bytes, b64: btoa(bin) }
    })
    const savedPath = out.replace(/\.png$/, '-saved.jpg')
    const { writeFileSync } = await import('node:fs')
    writeFileSync(savedPath, Buffer.from(saved.b64, 'base64'))
    console.log('SAVED ' + savedPath + ' ' + JSON.stringify({ w: saved.w, h: saved.h, bytes: saved.bytes }))
  }
  for (let i = 0; i < seq.length; i++) {
    const dtms = (seq[i] - (i ? seq[i - 1] : 0)) * 1000
    await sleep(dtms)
    const o = out.replace(/\.png$/, `-${i + 1}.png`)
    await page.screenshot({ path: o })
    console.log('SHOT ' + o)
  }
  if (holding) await page.mouse.up()
  console.log('REPORT ' + JSON.stringify(report))
  if (report.errors.length) {
    failed = true
    console.log('GL ERRORS:\n' + report.errors.join('\n'))
  }
  if (report.luma.mean < 8 || report.luma.std < 2) {
    failed = true
    console.log('FRAME LOOKS BLANK (mean/std luma too low)')
  }
  if (errors.length) {
    failed = true
    console.log('PAGE ERRORS:\n' + errors.slice(0, 20).join('\n'))
  }
} finally {
  await browser.close()
}
process.exit(failed ? 1 : 0)
