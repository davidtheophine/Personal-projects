// Drives every figure on the page in headless Chrome (the Mac's GPU) and checks that each control
// changes what's drawn, that nothing errors, and that the media plays. Prints a labelled trace.
//   node learn/scripts/check.mjs [url] [--w 1440] [--reduce]
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '../../studio/package.json'))
const puppeteer = require('puppeteer-core')
const args = process.argv.slice(2)
const url = args.find((a) => a.startsWith('http')) || 'http://localhost:5191/'
const W = Number(args[args.indexOf('--w') + 1]) || 1440
const reduce = args.includes('--reduce')

const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  userDataDir: '/tmp/learn-pptr-profile',
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
})
const errors = []
const results = []
const pass = (name, ok, note = '') => {
  results.push([ok, name, note])
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? '  · ' + note : ''}`)
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
try {
  const page = await browser.newPage()
  await page.setViewport({ width: W, height: 1100, deviceScaleFactor: 1, isMobile: W < 600, hasTouch: W < 600 })
  if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('requestfailed', (r) => errors.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`))
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()}: ${r.url()}`))
  await page.goto(url, { waitUntil: 'load', timeout: 60000 })
  // (the kit scrolls smoothly; a test needs the page where it asked for it)
  await page.evaluate(() => (document.documentElement.style.scrollBehavior = 'auto'))

  // (figures this page doesn't have are skipped: index.html is the short case study)
  const has = (sel) => page.evaluate((s) => !!document.querySelector(s), sel)
  const to = async (sel) => {
    if (!(await has(sel))) return false
    await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'center' }), sel)
    await sleep(400)
  }
  const shot = async (sel) => {
    const el = await page.$(sel)
    return el.screenshot({ type: 'png' })
  }
  const differs = async (name, sel, act, wait = 900) => {
    if (!(await has(sel))) return
    const a = await shot(sel)
    await act()
    await sleep(wait)
    const b = await shot(sel)
    pass(name, !a.equals(b))
  }
  const click = (sel) => page.evaluate((s) => document.querySelector(s)?.click(), sel)
  const range = (sel, v) => page.evaluate((s, v) => {
    const i = document.querySelector(s)
    if (!i) return
    i.value = v
    i.dispatchEvent(new Event('input', { bubbles: true }))
  }, sel, v)
  const live = async (fig) => {
    if (!(await has(fig))) return false
    for (let i = 0; i < 60; i++) {
      if (await page.evaluate((f) => !!document.querySelector(`${f} .view.is-live`) || !!document.querySelector(`${f} .view[data-error]`), fig)) break
      await sleep(250)
    }
    const err = await page.evaluate((f) => document.querySelector(`${f} .view`)?.dataset.error || '', fig)
    const ok = await page.evaluate((f) => !!document.querySelector(`${f} .view.is-live`), fig)
    pass(`${fig} draws live`, ok, err)
    return ok
  }
  const drag = async (sel, from, to2, hold = 0, steps = 12) => {
    const b = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } }, sel)
    await page.mouse.move(b.x + from[0] * b.w, b.y + from[1] * b.h)
    await page.mouse.down()
    if (hold) await sleep(hold)
    await page.mouse.move(b.x + to2[0] * b.w, b.y + to2[1] * b.h, { steps })
    await page.mouse.up()
  }
  const text = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent || '', sel)

  // the hero
  await to('#hero')
  await click('#hero [data-play]')
  await sleep(1500)
  const t = await page.evaluate(() => document.querySelector('#hero video').currentTime)
  pass('hero plays the open', t > 0.3, `${t.toFixed(2)} s in`)
  await click('#hero [data-play]')

  // the fold
  await to('#lab-fold')
  await differs('fold: Fold slider', '#lab-fold svg', () => range('#lab-fold [data-k=fold] input', 0.9))
  await differs('fold: Top to bottom', '#lab-fold svg', () => click('#lab-fold [data-k=order] button[value=naive]'))
  await differs('fold: 3 panels', '#lab-fold svg', () => click('#lab-fold [data-k=panels] button[value="3"]'))
  if (await has('#lab-fold [data-k=colour] button[value=order]')) await differs('fold: Paint order colours', '#lab-fold svg', () => click('#lab-fold [data-k=colour] button[value=order]'))
  await differs('fold: Speed bows the paper', '#lab-fold svg', () => range('#lab-fold [data-k=flex] input', 1).then(() => range('#lab-fold [data-k=fold] input', 0.5)))

  // the paper
  await to('#lab-paper')
  if (await live('#lab-paper')) {
    await differs('paper: Fibres chip', '#lab-paper .view', () => click('#lab-paper [data-layer=fibres]'))
    await differs('paper: Kraft stock', '#lab-paper .view', () => click('#lab-paper [data-k=stock] button[value=kraft]'), 1200)
    await differs('paper: Loupe 4×', '#lab-paper .view', () => range('#lab-paper [data-k=zoom] input', 4), 1200)
    await differs('paper: drag the light', '#lab-paper .view', () => drag('#lab-paper .view canvas', [0.8, 0.8], [0.95, 0.95]))
    await differs('paper: drag the line', '#lab-paper .view', () => drag('#lab-paper .view canvas', [0.38, 0.5], [0.7, 0.5]))
    if (await has('#lab-paper .codewrap pre')) {
    await page.evaluate(() => document.querySelector('#lab-paper [data-layer=tooth]').dispatchEvent(new Event('pointerenter')))
    const lit = await page.evaluate(() => document.querySelectorAll('#lab-paper .ln.hl').length)
    pass('paper: hovering a chip lights its shader lines', lit > 0, `${lit} lines`)
    }
  }

  // the envelope's views and the flap
  if (await to('section[data-title="The envelope"] .asset.views')) {
    await click('.seg[data-seg=env] button[value=back]')
    await sleep(300)
    pass('envelope: Back view shows', await page.evaluate(() => !document.querySelector('[data-pane="env:back"]').hidden && document.querySelector('[data-pane="env:front"]').hidden))
  }
  await to('#lab-flap')
  await differs('flap: Lift', '#lab-flap svg', () => range('#lab-flap [data-k=lift] input', 0.85))
  await differs('flap: Give', '#lab-flap svg', () => range('#lab-flap [data-k=give] input', -0.8))
  await differs('flap: hide the hinge', '#lab-flap svg', () => click('#lab-flap [data-k=rigid] button[value=off]'))

  // the letters
  await to('section[data-title="The letter"] .asset.letters')
  await click('.seg[data-seg=letter] button[value=receipt]')
  await sleep(300)
  pass('letter: Receipt shows', await page.evaluate(() => getComputedStyle(document.querySelector('img[data-pane="letter:receipt"]')).display !== 'none' && getComputedStyle(document.querySelector('img[data-pane="letter:stationery"]')).display === 'none'))

  // the stamps
  await to('#lab-print')
  if (await live('#lab-print')) {
    await differs('print: Offset', '#lab-print .view', () => click('#lab-print [data-k=process] button[value="1"]'), 1500)
    await differs('print: to the loupe', '#lab-print .view', () => range('#lab-print [data-k=zoom] input', 1), 1500)
    await differs('print: Two Sisters', '#lab-print .view', () => click('#lab-print [data-k=stamp] button[value=marco]'), 2500)
    await range('#lab-print [data-k=zoom] input', 0.3)
    await sleep(1500)
    await differs('print: Black ground', '#lab-print .view', () => click('#lab-print [data-k=ground] button[value=black]'), 1200)
    if (await has('#lab-print [data-k=frame] button[value=clean]')) await differs('print: Clean frame', '#lab-print .view', () => click('#lab-print [data-k=frame] button[value=clean]'), 1500)
  }
  const credits = await page.evaluate(() => document.querySelectorAll('[data-credits] > div').length)
  pass('stamps: credits listed', credits === 27, `${credits} works`)

  // the interactions
  if (await to('video[data-auto]')) {
    await sleep(1200)
    const playing = await page.evaluate(() => [...document.querySelectorAll('video[data-auto]')].filter((v) => !v.paused).length)
    pass(reduce ? 'loops wait for a tap (Reduce Motion)' : 'loops play on screen', reduce ? playing === 0 : playing >= 1, `${playing} playing`)
  }
  await to('#lab-timeline')
  const before = await text('#lab-timeline [data-readout]')
  await range('#lab-timeline [data-k=t] input', 2.5)
  await sleep(800)
  const vt = await page.evaluate(() => document.querySelector('#lab-timeline video').currentTime)
  const after = await text('#lab-timeline [data-readout]')
  pass('timeline: scrubbing seeks the recording', Math.abs(vt - 2.5) < 0.2 && after !== before, `${vt.toFixed(2)} s · ${after}`)

  // categories
  await to('#lab-stack')
  await differs('stack: into the stack', '#lab-stack svg', () => range('#lab-stack [data-k=zoom] input', 1))
  await differs('stack: turn', '#lab-stack svg', () => range('#lab-stack [data-k=turn] input', 1.6))
  await differs('stack: curl', '#lab-stack svg', () => range('#lab-stack [data-k=curl] input', 0.9))

  // the dial
  await to('#lab-dial')
  if (await live('#lab-dial')) {
    const r0 = await text('#lab-dial [data-readout]')
    await drag('#lab-dial .view canvas', [0.5, 0.86], [0.7, 0.86])
    await sleep(1400)
    const r1 = await text('#lab-dial [data-readout]')
    pass('dial: a drag moves to the next category', r1 !== r0, `${r0} → ${r1}`)
    await drag('#lab-dial .view canvas', [0.5, 0.86], [0.38, 0.86], 600, 30)
    await sleep(1200)
    const r2 = await text('#lab-dial [data-readout]')
    pass('dial: hold and slide scrubs envelopes', r2 !== r1, `→ ${r2}`)
    await differs('dial: Corner shape', '#lab-dial .view', () => click('#lab-dial [data-k=shape] button[value="1"]'))
    await differs('dial: Light ground', '#lab-dial .view', () => click('#lab-dial [data-k=ground] button[value=light]'))
  }

  const static_ = await page.evaluate(() => [...document.querySelectorAll('pre[data-excerpt]')].map((p) => p.querySelectorAll('.ln').length))
  pass('code blocks keep their lines', static_.every((n) => n > 3), static_.join(', ') + ' lines')
} finally {
  await browser.close()
}
// (a video's range requests are cancelled as it seeks: that's Chrome, not an error)
const bad = errors.filter((e) => !/favicon/.test(e) && !/\.mp4 net::ERR_ABORTED/.test(e))
pass('no errors in the console', bad.length === 0, bad.slice(0, 6).join(' | '))
const failed = results.filter(([ok]) => !ok).length
console.log(`\n${results.length - failed}/${results.length} passed`)
process.exit(failed ? 1 : 0)
