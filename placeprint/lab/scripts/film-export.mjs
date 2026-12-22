// The launch film, exported frame by frame. film/?export is the bare stage (window.__film): each frame is
// seeked, shot as a PNG of #film-stage (1920 × 1080 css px at 2×: 3840 × 2160) and piped into one ffmpeg,
// which writes the master and the 1080 cut from the same pictures (BT.709 throughout); then the files are
// checked. Its own dev server on 6290 with its own Vite cache (an export's server already on 6290 is
// reused; 5196 is David's and never touched), and one Chrome profile it keeps: the page caches its map
// tiles per origin, so later runs start quicker.
//   node scripts/film-export.mjs                  the film, in film/out/: placeprint-16x9-2160.mp4 (the master,
//                                                 3840 × 2160), placeprint-16x9.mp4 (1920 × 1080),
//                                                 placeprint-16x9-poster.png (frame 0, for a <video poster>, so
//                                                 nothing jumps as it starts), placeprint-16x9-cover.png (a frame
//                                                 for a post's thumbnail), contact.png (every 10th frame), seam.png
//                                                 (the loop's last 10 frames over its first 10), and the checks
//   node scripts/film-export.mjs --frames 0-59    a range, for a quick test: film/out/placeprint-16x9-test.mp4 alone
//   node scripts/film-export.mjs --pngs DIR       also keep the PNGs, DIR/frame-0000.png …
//   node scripts/film-export.mjs --at 0,2500      stills only: film/out/still-0.png, still-2500.png
//   node scripts/film-export.mjs --format 9x16    the film in another format (film/format.js: 9x16 for Reels,
//                                                 4x3; 16x9 without it): its files named for it,
//                                                 placeprint-9x16-2160.mp4 (2160 × 3840) and so on; with any
//                                                 of the others
//   node scripts/film-export.mjs --sound          the sound only (film/?export&sound: no pictures made), each
//                                                 track's: the first's (Loom) film/out/placeprint-16x9.wav
//                                                 (the mix, 24-bit), its stems and the mix without its hall in
//                                                 film/out/sound/, a spectrum (sound/spectrum.png) and a sheet
//                                                 of each stem's loudness every half second; the others' the
//                                                 same, named for them (placeprint-16x9-weather.wav, sound/weather/);
//                                                 then muxed: the first into the MP4s already there, each other
//                                                 into a copy of them named for it (placeprint-16x9-weather.mp4,
//                                                 placeprint-16x9-2160-weather.mp4)
// A full export writes the sound too, and muxes it in (AAC, 256 kb/s, 48 kHz): film/sounds/ must be made
// (node scripts/film-sounds.mjs). The sound's checks: its loudness and true peak (ffmpeg's ebur128, not
// the page's own meter), that it loops without a click, and each MP4's audio stream.
// Exits non-zero if the export fails or a file isn't what it should be (frames, duration, rate, size, pixel
// format, profile, colour tags); the seam, blank or stuck frames and the colour round trip only warn. The
// seam is checked as the stage says it is (data-seam): "cut" is a cut the film makes there on purpose, so
// it's reported, not warned of; otherwise the film moves across it and it should step like its neighbours.
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FORMATS } from '../film/format.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'film', 'out')
const FFMPEG = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg'
const FFPROBE = process.env.FFPROBE || '/opt/homebrew/bin/ffprobe'
const PORT = 6290
const BASE = `http://localhost:${PORT}/` // (always this origin, so the page's tile cache carries over)
// the format (--format, read here first: the sizes and names below are its)
const FORMAT = (() => {
  const i = process.argv.indexOf('--format')
  const k = i < 0 ? '16x9' : process.argv[i + 1]
  if (!FORMATS[k]) die(`--format wants ${Object.keys(FORMATS).join(', ')}, not ${k}`)
  return FORMATS[k]
})()
const VIEW = { width: FORMAT.w, height: FORMAT.h, deviceScaleFactor: 2 }
const FPS = 60
// (an expression, passed as a string: a function here would be truthy at once)
const READY = '(window.__film && (window.__film.ready || window.__film.error)) || window.__error'
const READY_MS = 10 * 60_000 // (the first run downloads terrain)
// s: where something always moves (film/script.js): the places (the slow push in through the cuts, to
// HOME 4.5), the story (from the ground's first rise to the eye's landing, LAND 7.5 on its own clock),
// the levels' open, turn, looks and close (its last frames settle under a pixel: POSTER is 15.4) and the
// last print's light running on (from rest, so its first frames move under a pixel); between them the
// print rests
const MOVING = [[0, 4.48], [4.55, 11.98], [12.27, 15.35], [15.7, 16.48], [17.02, 17.88]] // (the last: the print sinking away under the line)
const COVER = FORMAT.cover // s: the cover (format.js): at 16:9 the coloured ground whole (all its strands laid), still risen, before it presses flat (at 11.43)
// what the frame checks measure, and the contact sheet's tiles (384 × 216 at 16:9; as tall again, upright)
const THUMB = FORMAT.w >= FORMAT.h ? { w: Math.round((216 * FORMAT.w) / FORMAT.h), h: 216 } : { w: Math.round((384 * FORMAT.w) / FORMAT.h), h: 384 }
const GROUND = 0.2126 * 0x14 + 0.7152 * 0x14 + 0.0722 * 0x16 // the stage's ground, #141416, as luma
const NAME = `placeprint-${FORMAT.key}`
const FILES = {
  master: `${NAME}-2160.mp4`,
  cut: `${NAME}.mp4`,
  test: `${NAME}-test.mp4`,
  poster: `${NAME}-poster.png`,
  cover: `${NAME}-cover.png`,
  contact: FORMAT.key === '16x9' ? 'contact.png' : `contact-${FORMAT.key}.png`,
  seam: FORMAT.key === '16x9' ? 'seam.png' : `seam-${FORMAT.key}.png`,
}
const HELP = 'node scripts/film-export.mjs [--format 16x9|4x3|9x16] [--frames a-b] [--pngs DIR] [--at ms,ms] [--sound]'
const SOUND = { dir: 'sound', loud: -15, ceiling: -1 }
// a track's files: the first's are the film's own, the others' named for them (i: its place in the list)
const soundFiles = (track, i) => ({
  mix: i === 0 ? `${NAME}.wav` : `${NAME}-${track}.wav`,
  dir: i === 0 ? SOUND.dir : join(SOUND.dir, track),
  mp4: [FILES.master, FILES.cut].map((f) => (i === 0 ? f : f.replace(/\.mp4$/, `-${track}.mp4`))),
})
// the sheets' frame numbers, under each tile (this ffmpeg has no drawtext): a 3 × 5 pixel font
const DIGITS = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111']
const LABEL = { h: 26, scale: 3, colour: [142, 142, 148] }

// --- the options ---
const opts = {}
{
  const argv = process.argv.slice(2)
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--help' || argv[i] === '-h') {
      console.log(HELP)
      process.exit(0)
    }
    const k = argv[i].startsWith('--') ? argv[i].slice(2) : ''
    if (k === 'sound') {
      opts.sound = true
      continue
    }
    if (!['frames', 'pngs', 'at', 'format'].includes(k) || argv[i + 1] == null) die(`what's ${argv[i]}?\n${HELP}`)
    opts[k] = argv[++i]
  }
}
let range = null
if (opts.frames != null) {
  const m = /^(\d+)(?:-(\d+))?$/.exec(opts.frames)
  if (!m || Number(m[2] ?? m[1]) < Number(m[1])) die(`--frames wants a-b (as 0-59), not ${opts.frames}`)
  range = [Number(m[1]), Number(m[2] ?? m[1])]
}
const stills = opts.at == null ? null : opts.at.split(',').map((s) => s.trim()).filter(Boolean)
if (stills && (!stills.length || stills.some((s) => !/^\d+(\.\d+)?$/.test(s)))) die(`--at wants times in ms (as 0,2500), not ${opts.at}`)
if (stills && (range || opts.pngs)) die('--at only writes stills: leave out --frames and --pngs')
if (opts.sound && (range || opts.pngs || stills)) die('--sound only makes the sound: leave out --frames, --pngs and --at')
const pngDir = opts.pngs ? resolve(opts.pngs) : null

// --- the export ---
const t0 = Date.now()
const errors = []
const errs = () => (errors.length ? `\n  ${errors.slice(0, 6).join('\n  ')}` : '')
let server = null
let browser = null
let enc = null
let outs = []
let code = 0
try {
  if (await serving()) console.log(`(reusing the dev server already on ${PORT})`)
  else {
    server = await createServer({
      root,
      configFile: join(root, 'vite.config.js'),
      cacheDir: join(root, 'node_modules', '.vite-film-export'),
      logLevel: 'error',
      server: { port: PORT, strictPort: true, open: false, hmr: false },
    })
    await server.listen()
  }
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: '/tmp/pp-film-export-profile',
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  })
  const page = await browser.newPage()
  await page.setViewport(VIEW)
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console error: ${m.text()}`))
  await page.goto(`${BASE}film/?export${opts.sound ? '&sound' : ''}${FORMAT.key === '16x9' ? '' : `&format=${FORMAT.key}`}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  if (opts.sound) {
    // --- the sound only ---
    await page.waitForFunction('window.__film && window.__film.sound', { timeout: 60_000 })
    const made = await soundOut(page)
    await browser.close()
    browser = null
    console.log('\nchecks')
    for (const t of made) if (!(await soundChecks(t))) code = 1
    if (!(await muxAll(made))) code = 1
    throw null // (done: on to the end)
  }

  // ready: polled, each look a short call (one long wait would run into the protocol's timeout), and
  // what the stage says it's making printed as it changes
  const tw = Date.now()
  let said = ''
  const look = (what) => page.evaluate(what).catch((e) => {
    if (/context was destroyed|Cannot find context/i.test(e.message)) return null // (it navigated: look again)
    throw e
  })
  for (let n = 0; ; n++) {
    if (await look(READY)) break
    if (Date.now() - tw > READY_MS) throw new Error(`the film wasn't ready after ${READY_MS / 60_000} min (it said: ${said || 'nothing'})${errs()}`)
    if (n % 4 === 0) {
      const s = await look(() => (document.querySelector('.film-wait') || {}).textContent || '')
      if (s && s !== said) console.log(`  ${(said = s)}`)
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  const failure = await page.evaluate(() => window.__error || (window.__film && window.__film.error) || null)
  if (failure) throw new Error(`the film page failed: ${failure}${errs()}`)
  const tReady = (Date.now() - tw) / 1000
  console.log(`ready in ${tReady.toFixed(1)} s`)

  // the stage: where it is, and the loop's length
  const stage = await page.evaluate(() => {
    const el = document.getElementById('film-stage')
    if (!el) return null
    const r = el.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height, loopMs: Number(el.dataset.loopMs), seam: el.dataset.seam || '', dpr: window.devicePixelRatio }
  })
  if (!stage) throw new Error('the page has no #film-stage')
  if (!(stage.loopMs > 0)) throw new Error(`#film-stage has no data-loop-ms (it reads ${stage.loopMs})`)
  const near = (p, q) => Math.abs(p - q) < 0.5
  const box = `${stage.width}×${stage.height} at ${stage.x},${stage.y}`
  if (stage.x < 0 || stage.y < 0 || stage.x + stage.width > VIEW.width + 0.5 || stage.y + stage.height > VIEW.height + 0.5)
    throw new Error(`#film-stage (${box}) isn't inside the ${VIEW.width}×${VIEW.height} viewport`)
  const whole = near(stage.x, 0) && near(stage.y, 0) && near(stage.width, VIEW.width) && near(stage.height, VIEW.height)
  if (!whole) console.log(`warn: #film-stage is ${box}, not ${VIEW.width}×${VIEW.height} at the top left: shooting its box`)
  const clip = whole ? null : { x: stage.x, y: stage.y, width: stage.width, height: stage.height }
  const shoot = async (fast = true) => {
    const u8 = await page.screenshot({ type: 'png', optimizeForSpeed: fast, captureBeyondViewport: false, ...(clip ? { clip } : {}) })
    return Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength)
  }
  const seek = (ms) => page.evaluate((ms) => window.__film.seek(ms), ms)
  const N = Math.round((stage.loopMs * FPS) / 1000)
  if (Math.abs(N - (stage.loopMs * FPS) / 1000) > 1e-6) console.log(`warn: the loop (${stage.loopMs} ms) isn't a whole number of frames; ${N} it is`)

  if (stills) {
    // --- stills ---
    mkdirSync(OUT, { recursive: true })
    for (const s of stills) {
      if (!(Number(s) < stage.loopMs)) throw new Error(`--at ${s} is past the loop (${stage.loopMs} ms)`)
      await seek(Number(s))
      const file = join(OUT, FORMAT.key === '16x9' ? `still-${s}.png` : `still-${FORMAT.key}-${s}.png`)
      writeFileSync(file, await shoot(false))
      console.log(rel(file))
    }
  } else {
    // --- frames, into ffmpeg ---
    const [a, b] = range || [0, N - 1] // (never frame N: it's frame 0 again)
    if (b > N - 1) throw new Error(`--frames goes to ${b}, but the loop's frames are 0–${N - 1}`)
    const full = !range
    const count = b - a + 1
    mkdirSync(OUT, { recursive: true })
    if (pngDir) mkdirSync(pngDir, { recursive: true })
    const W = Math.round((clip ? clip.width : VIEW.width) * VIEW.deviceScaleFactor)
    const H = Math.round((clip ? clip.height : VIEW.height) * VIEW.deviceScaleFactor)
    outs = (full ? [{ name: FILES.master, crf: 14 }, { name: FILES.cut, crf: 16, size: [W / 2, H / 2] }] : [{ name: FILES.test, crf: 14 }]).map((o) => ({
      ...o,
      w: o.size ? o.size[0] : W,
      h: o.size ? o.size[1] : H,
      file: join(OUT, o.name),
      part: join(OUT, `${o.name}.part`), // (renamed once ffmpeg is done, so a failed run leaves the last good file)
    }))
    const luma = new Float64Array(count)
    const thumbs = new Map()
    const keep = (i) => full && (i % 10 === 0 || i < 10 || i >= N - 10)
    enc = encoder(outs, (k, px) => {
      let s = 0
      for (let j = 0; j < px.length; j += 3) s += 0.2126 * px[j] + 0.7152 * px[j + 1] + 0.0722 * px[j + 2]
      luma[k] = s / (px.length / 3)
      if (keep(a + k)) thumbs.set(a + k, px)
    })
    console.log(`frames ${a}–${b} of 0–${N - 1}, ${W}×${H} → ${outs.map((o) => rel(o.file)).join(', ')}`)

    await seek((a * 1000) / FPS) // (the page drew t = 0 at ready; once more before the first shot)
    const poster = full ? await shoot(false) : null
    const coverAt = Math.round(COVER * FPS)
    let cover = null
    const hashes = []
    const edges = new Map() // (the PNGs either side of the seam, for its check)
    let first = null
    const tf = Date.now()
    for (let i = a; i <= b; i++) {
      await seek((i * 1000) / FPS)
      const png = await shoot()
      if (i === a) {
        const [pw, ph] = pngSize(png)
        if (pw !== W || ph !== H) throw new Error(`the stage shot is ${pw}×${ph}, not ${W}×${H} (devicePixelRatio ${stage.dpr})`)
        first = png
      }
      if (full && (i < 10 || i >= N - 10)) edges.set(i, png)
      if (full && i === coverAt) cover = png
      hashes.push(createHash('sha1').update(png).digest('hex'))
      await enc.feed(png)
      if (pngDir) writeFileSync(join(pngDir, `frame-${String(i).padStart(4, '0')}.png`), png)
      const done = i - a + 1
      if (done % 30 === 0 || done === count) {
        const fps = done / ((Date.now() - tf) / 1000)
        console.log(`  frame ${String(i).padStart(3)} (${done}/${count}) · ${fps.toFixed(2)} fps · ETA ${clock((count - done) / fps)}`)
      }
    }
    const tFrames = (Date.now() - tf) / 1000
    const tt = Date.now()
    const got = await enc.end()
    const tTail = (Date.now() - tt) / 1000
    if (got !== count) throw new Error(`ffmpeg gave back ${got} small frames for the checks, not ${count}`)
    for (const o of outs) renameSync(o.part, o.file)
    if (poster) writeFileSync(join(OUT, FILES.poster), poster)
    if (cover) writeFileSync(join(OUT, FILES.cover), cover)
    const made = full ? await soundOut(page) : null
    await browser.close()
    browser = null
    if (made && !(await muxAll(made))) code = 1

    // --- the checks ---
    const tc = Date.now()
    console.log('\nchecks')
    const line = (state, words) => console.log(`  ${state.padEnd(4)} ${words}`)
    for (const o of outs) {
      const r = await probe(o.file, { frames: count, w: o.w, h: o.h, audio: !!made })
      line(r.bad.length ? 'FAIL' : 'ok', r.line + (r.bad.length ? `\n       ${r.bad.join('; ')}` : ''))
      if (r.bad.length) code = 1
    }
    if (full) {
      // the seam: if the film moves across it, N − 1 → 0 should be a step like its neighbours' (N − 10 …
      // N − 1, 0 … 9, frame to frame), not nothing and not a jump; if the stage says it cuts there
      // (data-seam="cut"), the jump is the cut, and only its size is reported
      const seq = [...Array(10)].map((_, k) => N - 10 + k).concat([...Array(10)].map((_, k) => k))
      const steps = []
      let prev = await rgb(edges.get(seq[0]))
      for (let k = 1; k < seq.length; k++) {
        const cur = await rgb(edges.get(seq[k]))
        steps.push(diff(prev, cur))
        prev = cur
      }
      const avg = (d) => (d.mean[0] + d.mean[1] + d.mean[2]) / 3
      const seam = steps[9]
      const s = avg(seam)
      const before = steps.slice(0, 9).map(avg)
      const after = steps.slice(10).map(avg)
      const near = [...before, ...after].sort((p, q) => p - q)
      const median = (near[(near.length - 1) >> 1] + near[near.length >> 1]) / 2
      const top = near[near.length - 1]
      const cut = stage.seam === 'cut'
      const outlier = !cut && s > 1.5 * top + 0.01
      const span = (xs) => `${Math.min(...xs).toFixed(3)}–${Math.max(...xs).toFixed(3)}`
      const same = edges.get(N - 1).equals(edges.get(0)) ? ', the same PNG' : ''
      line(
        outlier ? 'warn' : 'ok',
        `seam ${N - 1} → 0: mean |Δ| ${s.toFixed(3)} (R ${seam.mean[0].toFixed(3)} G ${seam.mean[1].toFixed(3)} B ${seam.mean[2].toFixed(3)}), max ${Math.max(...seam.max)}${same}` +
          `\n       frame to frame beside it: ${N - 10}–${N - 1} ${span(before)}, 0–9 ${span(after)} (median ${median.toFixed(3)})` +
          `\n       ${cut ? `a cut, as the stage says (data-seam="cut"): ${top > 0 ? `${(s / top).toFixed(1)}× the biggest step beside it` : 'all still beside it'}` : outlier ? `an outlier: ${(s / top).toFixed(2)}× the biggest step beside it` : `in line with them: ${median > 0 ? `${(s / median).toFixed(2)}× the median` : 'all still'}`}`,
      )
    }
    const dark = []
    for (let k = 0; k < count; k++) if (luma[k] < GROUND) dark.push(a + k)
    let lo = 0
    let hi = 0
    for (let k = 0; k < count; k++) {
      if (luma[k] < luma[lo]) lo = k
      if (luma[k] > luma[hi]) hi = k
    }
    line(dark.length ? 'warn' : 'ok', `blank frames: ${dark.length ? `${dark.length} darker than the ground: ${spans(dark)}` : 'none'} (mean luma ${luma[lo].toFixed(1)} at ${a + lo} … ${luma[hi].toFixed(1)} at ${a + hi}; the ground ${GROUND.toFixed(1)})`)
    const stuck = []
    for (const [s0, s1] of MOVING) {
      const [m0, m1] = [s0, s1].map((s) => Math.ceil(s * FPS - 1e-9))
      for (let i = Math.max(a + 1, m0); i <= Math.min(b, m1 - 1); i++) if (hashes[i - a] === hashes[i - a - 1]) stuck.push(i)
    }
    const where = MOVING.map(([s0, s1]) => `${s0}–${s1}`).join(', ')
    line(stuck.length ? 'warn' : 'ok', `stuck frames in ${where} s: ${stuck.length ? `${stuck.length} the same as the one before: ${spans(stuck)}` : 'none'}`)
    {
      const o = outs[0]
      const back = await run(FFMPEG, ['-v', 'error', '-i', o.file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'])
      const d = diff(await rgb(first), back)
      const sg = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`
      line(d.bias.some((v) => Math.abs(v) > 1) ? 'warn' : 'ok', `colour round trip (${o.name} frame ${a}, decoded by its tags, against its PNG): mean Δ R ${sg(d.bias[0])} G ${sg(d.bias[1])} B ${sg(d.bias[2])}, mean |Δ| ${((d.mean[0] + d.mean[1] + d.mean[2]) / 3).toFixed(2)}`)
    }
    if (made) for (const t of made) if (!(await soundChecks(t))) code = 1
    if (full) {
      const tiles = []
      for (let i = 0; i < N; i += 10) tiles.push(i)
      await sheet(join(OUT, FILES.contact), tiles, 10, thumbs)
      const seamTiles = [...Array(10)].map((_, k) => N - 10 + k).concat([...Array(10)].map((_, k) => k))
      await sheet(join(OUT, FILES.seam), seamTiles, 10, thumbs)
      line('ok', `wrote ${rel(join(OUT, FILES.contact))} (every 10th frame) and ${rel(join(OUT, FILES.seam))} (${N - 10}–${N - 1} over 0–9)`)
    }
    const tChecks = (Date.now() - tc) / 1000
    console.log(`\nwrote ${[...outs.map((o) => o.file), ...(poster ? [join(OUT, FILES.poster)] : []), ...(cover ? [join(OUT, FILES.cover)] : [])].map(rel).join(', ')}${pngDir ? ` and the PNGs in ${rel(pngDir)}` : ''}`)
    console.log(`time: ready ${tReady.toFixed(1)} s · ${count} frames ${clock(tFrames)} (${(count / tFrames).toFixed(2)} fps) · ffmpeg's tail ${tTail.toFixed(1)} s · checks ${tChecks.toFixed(1)} s`)
  }
} catch (e) {
  if (e !== null) {
    console.error(`\nfilm-export: ${e && e.message ? e.message : e}`)
    code = 1
  }
} finally {
  if (enc) enc.stop()
  for (const o of outs) rmSync(o.part, { force: true })
  if (browser) await browser.close().catch(() => {})
  if (server) await server.close().catch(() => {})
  if (errors.length) console.log(`\nthe page's errors (${errors.length}):\n  ${errors.slice(0, 8).join('\n  ')}`)
  console.log(`total ${clock((Date.now() - t0) / 1000)}`)
}
process.exit(code)

// --- helpers ---

function die(words) {
  console.error(`film-export: ${words}`)
  process.exit(2)
}
function rel(f) {
  const r = relative(process.cwd(), f)
  return r && !r.startsWith('..') ? r : f
}
function clock(s) {
  const r = Math.round(s)
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`
}
/** frame numbers as runs: 30–45, 60 */
function spans(xs) {
  const out = []
  for (let k = 0; k < xs.length; k++) {
    let e = k
    while (e + 1 < xs.length && xs[e + 1] === xs[e] + 1) e++
    out.push(e > k ? `${xs[k]}–${xs[e]}` : `${xs[k]}`)
    k = e
  }
  return out.length > 10 ? `${out.slice(0, 10).join(', ')}, …` : out.join(', ')
}
function pngSize(b) {
  return b.length > 24 && b.toString('latin1', 12, 16) === 'IHDR' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : [0, 0]
}

/** is an export's dev server already on the port? (false: nothing there; throws if something else is) */
async function serving() {
  let r
  try {
    r = await fetch(`${BASE}film/`, { signal: AbortSignal.timeout(3000) })
  } catch {
    return false
  }
  const text = await r.text().catch(() => '')
  if (r.ok && text.includes('film.jsx')) return true
  throw new Error(`port ${PORT} answers, but not with the lab's film page (HTTP ${r.status}); stop what's on it`)
}

/** run a command to the end: its stdout, or a throw with its stderr */
function run(cmd, args, input) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    let err = ''
    p.stdout.on('data', (d) => out.push(d))
    p.stderr.on('data', (d) => (err += d))
    p.on('error', rej)
    p.on('close', (c) => (c === 0 ? res(Buffer.concat(out)) : rej(new Error(`${basename(cmd)} exited with ${c}: ${err.trim()}`))))
    p.stdin.on('error', () => {})
    p.stdin.end(input)
  })
}
/** a PNG's pixels, rgb24 */
function rgb(png) {
  return run(FFMPEG, ['-v', 'error', '-f', 'image2pipe', '-c:v', 'png', '-i', 'pipe:0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1'], png)
}
/** per channel: the mean |y − x|, the mean y − x, the largest |y − x| */
function diff(x, y) {
  if (x.length !== y.length) throw new Error(`can't compare ${x.length} bytes with ${y.length}`)
  const abs = [0, 0, 0]
  const sum = [0, 0, 0]
  const max = [0, 0, 0]
  for (let j = 0; j < x.length; j += 3)
    for (let c = 0; c < 3; c++) {
      const d = y[j + c] - x[j + c]
      const m = d < 0 ? -d : d
      sum[c] += d
      abs[c] += m
      if (m > max[c]) max[c] = m
    }
  const n = x.length / 3
  return { mean: abs.map((v) => v / n), bias: sum.map((v) => v / n), max }
}

/**
 * One ffmpeg for the whole film: PNGs in on stdin (image2pipe), split to each output (BT.709: the RGB →
 * YUV matrix and the tags agree; setparams, because ffmpeg 9 tags primaries and transfer from the frames,
 * not from -color_primaries / -color_trc), and a 384 × 216 rgb24 copy of every frame (THUMB) out on fd 3 for the
 * checks and the contact sheet. feed() waits for the pipe to drain; end() for ffmpeg to finish.
 */
function encoder(outs, onThumb) {
  const yuv = (size) =>
    `scale=${size ? `${size[0]}:${size[1]}:` : ''}flags=lanczos+accurate_rnd+full_chroma_int:out_color_matrix=bt709:out_range=tv,` +
    'format=yuv420p,setparams=colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv'
  const graph = [
    `[0:v]split=${outs.length + 1}${outs.map((_, k) => `[in${k}]`).join('')}[inT]`,
    ...outs.map((o, k) => `[in${k}]${yuv(o.size)}[v${k}]`),
    `[inT]scale=${THUMB.w}:${THUMB.h}:flags=area,format=rgb24[t]`,
  ].join(';')
  const args = ['-hide_banner', '-nostats', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', 'pipe:0', '-filter_complex', graph]
  for (const [k, o] of outs.entries())
    args.push(
      ...['-map', `[v${k}]`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(o.crf), '-profile:v', 'high', '-tune', 'film', '-pix_fmt', 'yuv420p'],
      ...['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-fps_mode', 'cfr', '-r', String(FPS)],
      ...['-movflags', '+faststart', '-f', 'mp4', o.part],
    )
  args.push('-map', '[t]', '-f', 'rawvideo', 'pipe:3')
  const p = spawn(FFMPEG, args, { stdio: ['pipe', 'ignore', 'pipe', 'pipe'] })
  let stderr = ''
  let spawnError = null
  p.stderr.on('data', (d) => (stderr = (stderr + d).slice(-20000)))
  p.stdin.on('error', () => {}) // (an early exit shows in its code and its words)
  const exited = new Promise((res) => {
    p.on('close', (c, signal) => res({ c, signal }))
    p.on('error', (e) => res({ c: null, signal: null, e: (spawnError = e) }))
  })
  const failed = exited.then(({ c, signal }) => {
    throw spawnError || new Error(`ffmpeg ${signal ? `was stopped (${signal})` : `exited with ${c}`}${stderr.trim() ? `: ${stderr.trim()}` : ''}`)
  })
  failed.catch(() => {})
  // the small copies, a frame at a time as they come out
  const size = THUMB.w * THUMB.h * 3
  let buf = Buffer.alloc(size)
  let fill = 0
  let n = 0
  p.stdio[3].on('data', (chunk) => {
    for (let off = 0; off < chunk.length; ) {
      const k = Math.min(size - fill, chunk.length - off)
      chunk.copy(buf, fill, off, off + k)
      fill += k
      off += k
      if (fill === size) {
        onThumb(n++, buf)
        buf = Buffer.alloc(size)
        fill = 0
      }
    }
  })
  let drain = null
  return {
    async feed(png) {
      if (drain) await drain
      if (p.exitCode !== null || p.signalCode !== null || spawnError) await failed
      drain = p.stdin.write(png) ? null : Promise.race([once(p.stdin, 'drain').catch(() => failed), failed])
    },
    async end() {
      if (drain) await drain
      p.stdin.end()
      const { c } = await exited
      if (c !== 0) await failed
      return n
    },
    stop() {
      if (p.exitCode === null && p.signalCode === null) p.kill('SIGKILL')
    },
  }
}

/** ffprobe a film: what it is, and what's wrong with it */
async function probe(file, want) {
  const entries = 'stream=profile,level,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames,duration,color_space,color_primaries,color_transfer,color_range:format=duration,size'
  const j = JSON.parse(String(await run(FFPROBE, ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', entries, '-of', 'json', file])))
  const s = (j.streams && j.streams[0]) || {}
  const secs = want.frames / FPS
  const dur = Number(s.duration)
  const fdur = Number(j.format && j.format.duration)
  const bad = []
  if (Number(s.nb_read_frames) !== want.frames) bad.push(`${s.nb_read_frames} frames, not ${want.frames}`)
  if (!(Math.abs(dur - secs) <= 0.001)) bad.push(`the stream lasts ${dur} s, not ${secs.toFixed(3)}`)
  if (!(Math.abs(fdur - secs) <= (want.audio ? 0.03 : 0.001))) bad.push(`the file lasts ${fdur} s, not ${secs.toFixed(3)}`)
  if (s.r_frame_rate !== `${FPS}/1` || s.avg_frame_rate !== `${FPS}/1`) bad.push(`${s.r_frame_rate} fps (on average ${s.avg_frame_rate}), not ${FPS}/1`)
  if (s.width !== want.w || s.height !== want.h) bad.push(`${s.width}×${s.height}, not ${want.w}×${want.h}`)
  if (s.pix_fmt !== 'yuv420p') bad.push(`${s.pix_fmt}, not yuv420p`)
  if (s.profile !== 'High') bad.push(`the ${s.profile} profile, not High`)
  const tags = [s.color_space, s.color_primaries, s.color_transfer]
  if (tags.some((t) => t !== 'bt709') || s.color_range !== 'tv') bad.push(`tagged ${tags.join('/')} ${s.color_range}, not bt709/bt709/bt709 tv`)
  const mb = (Number(j.format && j.format.size) / 1e6).toFixed(1)
  return {
    bad,
    line: `${basename(file)}: ${s.nb_read_frames} frames, ${dur.toFixed(3)} s, ${s.r_frame_rate} fps, ${s.width}×${s.height}, ${s.pix_fmt}, ${s.profile} ${s.level / 10}, ${tags.join('/')} ${s.color_range}, ${mb} MB`,
  }
}

// --- the sheets: tiles of the small copies, each with its frame number drawn under it, tiled by ffmpeg ---
function label(raw, base, W, top, text) {
  const S = LABEL.scale
  const step = 4 * S
  let x = Math.round((W - (text.length * step - S)) / 2)
  const y = top + Math.round((LABEL.h - 5 * S) / 2)
  for (const ch of text) {
    const g = DIGITS[ch.charCodeAt(0) - 48] || ''
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 3; c++) {
        if (g[r * 3 + c] !== '1') continue
        for (let dy = 0; dy < S; dy++)
          for (let dx = 0; dx < S; dx++) {
            const p = base + ((y + r * S + dy) * W + x + c * S + dx) * 3
            raw[p] = LABEL.colour[0]
            raw[p + 1] = LABEL.colour[1]
            raw[p + 2] = LABEL.colour[2]
          }
      }
    x += step
  }
}
async function sheet(file, frames, cols, thumbs) {
  const W = THUMB.w
  const H = THUMB.h + LABEL.h
  const raw = Buffer.alloc(W * H * 3 * frames.length)
  frames.forEach((i, k) => {
    const base = k * W * H * 3
    const t = thumbs.get(i)
    if (t) t.copy(raw, base) // (same width, so its rows land as the tile's top rows)
    label(raw, base, W, THUMB.h, String(i))
  })
  const rows = Math.ceil(frames.length / cols)
  await run(FFMPEG, ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-framerate', '1', '-i', 'pipe:0', '-vf', `tile=${cols}x${rows}:padding=4:margin=8:color=black`, '-frames:v', '1', '-update', '1', file], raw)
}

// --- the sound ---

/** the sound from the page (window.__film.sound): the mix, its stems and the mix without its hall, as WAVs */
async function soundOut(page) {
  const { tracks, loop } = await page.evaluate(() => ({ tracks: window.__film.tracks, loop: window.__film.loop }))
  const out = []
  for (const [i, T] of tracks.entries()) {
    const t = Date.now()
    const files = soundFiles(T.key, i)
    const dir = join(OUT, files.dir)
    mkdirSync(dir, { recursive: true })
    let info = null
    for (const which of ['mix', ...T.buses, 'dry']) {
      const r = await page.evaluate((w, k) => window.__film.sound(w, k), which, T.key)
      if (which === 'mix') info = r
      writeFileSync(which === 'mix' ? join(OUT, files.mix) : join(dir, `${which}.wav`), Buffer.from(r.wav, 'base64'))
    }
    console.log(`${T.name}'s sound in ${((Date.now() - t) / 1000).toFixed(1)} s: ${rel(join(OUT, files.mix))} (turned ${info.gain >= 0 ? 'up' : 'down'} ${Math.abs(info.gain).toFixed(1)} dB to ${info.lufs.toFixed(1)} LUFS, true peak ${info.peak.toFixed(2)} dBTP, the limiter's most ${info.reduced.toFixed(1)} dB; the paper's peaks shaved ${info.shaved.toFixed(1)} dB at most, on their own), stems in ${rel(dir)}`)
    out.push({ ...T, ...info, files, loop })
  }
  return out
}

/** a 24-bit (or 16-bit) PCM WAV's channels, as floats */
function readWav(file) {
  const b = readFileSync(file)
  let o = 12
  let fmt = null
  while (o + 8 <= b.length) {
    const id = b.toString('latin1', o, o + 4)
    const size = b.readUInt32LE(o + 4)
    if (id === 'fmt ') fmt = { ch: b.readUInt16LE(o + 10), rate: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }
    if (id === 'data') {
      const B = fmt.bits / 8
      const n = size / (B * fmt.ch)
      const out = [...Array(fmt.ch)].map(() => new Float32Array(n))
      for (let i = 0; i < n; i++)
        for (let c = 0; c < fmt.ch; c++) {
          const p = o + 8 + (i * fmt.ch + c) * B
          out[c][i] = B === 3 ? ((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16)) << 8 >> 8) / 8388608 : b.readInt16LE(p) / 32768
        }
      return { ...fmt, data: out }
    }
    o += 8 + size + (size % 2)
  }
  throw new Error(`${file} has no data`)
}
/** ffmpeg's own measure of a file: integrated loudness and true peak */
async function ebur128(file) {
  const p = spawn(FFMPEG, ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { stdio: ['ignore', 'ignore', 'pipe'] })
  let err = ''
  p.stderr.on('data', (d) => (err += d))
  await once(p, 'close')
  const summary = err.slice(err.lastIndexOf('Summary:'))
  const I = Number((/I:\s+(-?[\d.]+) LUFS/.exec(summary) || [])[1])
  const TP = Number((/True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS/.exec(summary) || [])[1])
  return { I, TP }
}
/** momentary loudness (LUFS, a 400 ms window centred on each time), round the loop */
function moments(ch, rate, times) {
  const K = [[[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]], [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]]]
  const n = ch[0].length
  const P = new Float64Array(n)
  for (const x of ch) {
    const st = K.map(() => [0, 0, 0, 0])
    for (let pass = 0; pass < 2; pass++)
      for (let i = 0; i < n; i++) {
        let v = x[i]
        for (let f = 0; f < 2; f++) {
          const [bb, a] = K[f]
          const q = st[f]
          const y = bb[0] * v + bb[1] * q[0] + bb[2] * q[1] - a[1] * q[2] - a[2] * q[3]
          q[1] = q[0]
          q[0] = v
          q[3] = q[2]
          q[2] = y
          v = y
        }
        if (pass === 1) P[i] += v * v
      }
  }
  const W = Math.round(0.4 * rate)
  return times.map((t) => {
    let z = 0
    const c = Math.round(t * rate)
    for (let k = -W / 2; k < W / 2; k++) z += P[(((c + k) % n) + n) % n]
    const l = -0.691 + 10 * Math.log10(z / W + 1e-20)
    return l < -60 ? null : l
  })
}
/** the sound's checks: loudness and true peak by ffmpeg, the loop's seam, a spectrum, and each stem's
 * loudness every half second (a sheet to read the mix by) */
async function soundChecks(info) {
  const line = (state, words) => console.log(`  ${state.padEnd(4)} ${words}`)
  let ok = true
  const { files } = info
  console.log(`  ${info.name}`)
  const mixFile = join(OUT, files.mix)
  const m = await ebur128(mixFile)
  const loudOk = Math.abs(m.I - SOUND.loud) <= 0.5
  const peakOk = m.TP <= SOUND.ceiling + 0.05
  line(loudOk && peakOk ? 'ok' : 'FAIL', `${files.mix}: ${m.I.toFixed(1)} LUFS integrated (want ${SOUND.loud} ± 0.5), true peak ${m.TP.toFixed(2)} dBTP (want ≤ ${SOUND.ceiling}), by ffmpeg's ebur128 (the page measured ${info.lufs.toFixed(2)} LUFS round the loop)`)
  if (!loudOk || !peakOk) ok = false
  const w = readWav(mixFile)
  const n = w.data[0].length
  const want = Math.round(info.loop * w.rate)
  if (w.rate !== 48000 || w.ch !== 2 || w.bits !== 24 || n !== want) {
    line('FAIL', `${files.mix} is ${w.ch} ch, ${w.rate} Hz, ${w.bits}-bit, ${n} samples; want 2, 48000, 24, ${want}`)
    ok = false
  }
  // the seam: its last sample to its first, against every other step (a click would be far out)
  const steps = []
  for (const x of w.data) for (let i = 1; i < n; i++) steps.push(Math.abs(x[i] - x[i - 1]))
  steps.sort((a, b) => a - b)
  const p999 = steps[Math.floor(steps.length * 0.999)]
  const seam = Math.max(...w.data.map((x) => Math.abs(x[0] - x[n - 1])))
  line(seam <= p999 ? 'ok' : 'warn', `the loop's seam: its last sample to its first steps ${seam.toFixed(4)}, the 99.9th percentile step anywhere ${p999.toFixed(4)}`)
  // a spectrum of the mix
  const spec = join(OUT, files.dir, 'spectrum.png')
  await run(FFMPEG, ['-v', 'error', '-y', '-i', mixFile, '-lavfi', 'showspectrumpic=s=1750x512:mode=combined:color=intensity:scale=log:fscale=log:legend=1', '-update', '1', spec])
  line('ok', `wrote ${rel(spec)}`)
  // the sheet
  const times = []
  for (let t = 0; t < info.loop; t += 0.5) times.push(t + 0.25)
  const cols = [['mix', w.data], ...info.buses.map((b) => [b, readWav(join(OUT, files.dir, `${b}.wav`)).data])]
  const table = cols.map(([, ch]) => moments(ch, w.rate, times))
  const cell = (v) => (v == null ? '   ·' : v.toFixed(0).padStart(4))
  console.log(`\n  momentary loudness (LUFS) at each half second\n       ${cols.map(([k]) => k.padStart(7)).join('')}`)
  times.forEach((t, r) => console.log(`  ${t.toFixed(2).padStart(5)} ${table.map((c) => `   ${cell(c[r])}`).join('')}`))
  return ok
}
/** each track's mix muxed into the film's MP4s (their pictures copied; AAC, 256 kb/s): the first's into
 * them, each other's into a copy named for it; and their audio checked */
async function muxAll(tracks) {
  const line = (state, words) => console.log(`  ${state.padEnd(4)} ${words}`)
  let ok = true
  for (const T of tracks)
    for (const [k, name] of [FILES.master, FILES.cut].entries()) {
      const src = join(OUT, name) // (the pictures: the film's own file)
      const file = join(OUT, T.files.mp4[k])
      if (!existsSync(src)) {
        line('warn', `${name} isn't there: export the film to mux the sound into it`)
        continue
      }
      const part = `${file}.part.mp4`
      const args = (codec) => ['-v', 'error', '-y', '-i', src, '-i', join(OUT, T.files.mix), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', codec, '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', part]
      try {
        await run(FFMPEG, args('aac_at')).catch(() => run(FFMPEG, args('aac')))
        renameSync(part, file)
      } catch (e) {
        rmSync(part, { force: true })
        line('FAIL', `couldn't mux ${T.name} into ${T.files.mp4[k]}: ${e.message}`)
        ok = false
        continue
      }
      const j = JSON.parse(String(await run(FFPROBE, ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels,duration,bit_rate:format=duration', '-of', 'json', file])))
      const a = (j.streams && j.streams[0]) || {}
      const m = await ebur128(file)
      const good = a.codec_name === 'aac' && Number(a.sample_rate) === 48000 && a.channels === 2 && Math.abs(Number(a.duration) - T.loop) <= 0.03
      line(good ? (m.TP > SOUND.ceiling + 0.5 ? 'warn' : 'ok') : 'FAIL', `${T.files.mp4[k]} (${T.name}): its sound ${a.codec_name}, ${a.sample_rate} Hz, ${a.channels} ch, ${Number(a.duration).toFixed(3)} s, ${Math.round(a.bit_rate / 1000)} kb/s; ${m.I.toFixed(1)} LUFS, true peak ${m.TP.toFixed(2)} dBTP after the encoder; the file ${Number(j.format.duration).toFixed(3)} s`)
      if (!good) ok = false
    }
  return ok
}
