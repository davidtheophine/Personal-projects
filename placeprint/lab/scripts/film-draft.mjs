// A track's sound, rendered on its own: for a track still being written (film/drafts/) or any other, so
// several can be rendered side by side (each run its own dev server, port and Chrome profile; nothing in
// film/out is touched). Writes the mix (levelled as the film's: -15 LUFS, -1 dBTP), each stem at the
// mix's level, and a sheet of each stem's loudness every half second; and, given --video, the mix laid
// under the film's own picture (film/out/placeprint-16x9.mp4) to watch with.
//   node scripts/film-draft.mjs <track> [--out DIR] [--port N] [--video]
// DIR defaults to /tmp/pp-score/<track>. Exits non-zero if the score doesn't play (its error printed).
import puppeteer from 'puppeteer-core'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createServer as netServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FFMPEG = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg'
const args = process.argv.slice(2)
const track = args.find((a) => !a.startsWith('--') && !/^\d+$/.test(a) && args[args.indexOf(a) - 1] !== '--out')
if (!track) {
  console.error('node scripts/film-draft.mjs <track> [--out DIR] [--port N] [--video]')
  process.exit(2)
}
const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null)
const OUT = opt('--out') || join('/tmp/pp-score', track)
const free = () =>
  new Promise((res) => {
    const s = netServer()
    s.listen(0, () => {
      const p = s.address().port
      s.close(() => res(p))
    })
  })
const PORT = Number(opt('--port')) || (await free())
mkdirSync(OUT, { recursive: true })

const CACHE = join(root, 'node_modules', `.vite-draft-${PORT}`) // (its own, so renders can run side by side; removed after)
const t0 = Date.now()
const errors = []
const profile = mkdtempSync(join(tmpdir(), 'pp-draft-'))
let server = null
let browser = null
let code = 0
try {
  server = await createServer({
    root,
    configFile: join(root, 'vite.config.js'),
    cacheDir: CACHE,
    logLevel: 'error',
    server: { port: PORT, strictPort: true, open: false, hmr: false },
    plugins: [draftSlot(track)],
  })
  await server.listen()
  browser = await puppeteer.launch({
    executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: profile,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  })
  const page = await browser.newPage()
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => m.type() === 'error' && errors.push(`console error: ${m.text()}`))
  await page.goto(`http://localhost:${PORT}/film/?export&sound`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await page.waitForFunction('(window.__film && window.__film.sound) || window.__error', { timeout: 120_000 })
  const T = await page.evaluate((k) => (window.__film.all || window.__film.tracks).find((x) => x.key === k) || null, track)
  if (!T) throw new Error(`no track called ${track} (film/score.js ALL, film/drafts/index.js)`)
  let info = null
  for (const which of ['mix', ...T.buses]) {
    const r = await page.evaluate((w, k) => window.__film.sound(w, k).catch((e) => ({ error: String(e && e.stack ? e.stack : e) })), which, track)
    if (r.error) throw new Error(r.error)
    if (which === 'mix') info = r
    writeFileSync(join(OUT, `${which}.wav`), Buffer.from(r.wav, 'base64'))
  }
  console.log(`${T.name} (${track}) in ${((Date.now() - t0) / 1000).toFixed(1)} s → ${OUT}: mix.wav (turned ${info.gain >= 0 ? 'up' : 'down'} ${Math.abs(info.gain).toFixed(1)} dB to ${info.lufs.toFixed(1)} LUFS, true peak ${info.peak.toFixed(2)} dBTP, the limiter's most ${info.reduced.toFixed(1)} dB), stems ${T.buses.map((b) => `${b}.wav`).join(' ')}`)
  await browser.close()
  browser = null
  // the sheet
  const loop = await sheet(T)
  writeFileSync(join(OUT, 'info.json'), JSON.stringify({ track, name: T.name, buses: T.buses, loop, ...info, wav: undefined }, null, 1))
  if (args.includes('--video')) {
    const pic = join(root, 'film', 'out', 'placeprint-16x9.mp4')
    if (!existsSync(pic)) console.log(`(no ${pic}: export the film first for --video)`)
    else {
      const file = join(OUT, `${track}.mp4`)
      await run(FFMPEG, ['-v', 'error', '-y', '-i', pic, '-i', join(OUT, 'mix.wav'), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', file])
      console.log(`→ ${file} (the film with this track)`)
    }
  }
} catch (e) {
  code = 1
  console.error(`the track didn't render: ${e.message}`)
} finally {
  if (errors.length) console.error(`page errors:\n  ${errors.slice(0, 8).join('\n  ')}`)
  if (browser) await browser.close().catch(() => {})
  if (server) await server.close().catch(() => {})
  rmSync(profile, { recursive: true, force: true })
  rmSync(CACHE, { recursive: true, force: true })
}
process.exit(code)

/** a draft (draft-<slot>) is rendered on its own: film/drafts/index.js served as that slot's file alone */
function draftSlot(key) {
  const slot = /^draft-([a-z])$/.exec(key)?.[1]
  return {
    name: 'draft-slot',
    enforce: 'pre',
    load(id) {
      if (!slot || !id.split('?')[0].endsWith('/film/drafts/index.js')) return null
      return `import d from './${slot}.js'\nexport const DRAFTS = [d].filter(Boolean)\n`
    },
  }
}
function run(cmd, a) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, a, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', (d) => (err += d))
    p.on('close', (c) => (c === 0 ? res() : rej(new Error(`${cmd} exited ${c}: ${err.slice(0, 300)}`))))
  })
}
/** a 24-bit WAV's channels, as floats (as wav() in film/sound.js writes them) */
async function readWav(file) {
  const { readFileSync } = await import('node:fs')
  const b = readFileSync(file)
  const ch = b.readUInt16LE(22)
  const rate = b.readUInt32LE(24)
  const n = b.readUInt32LE(40) / (3 * ch)
  const out = [...Array(ch)].map(() => new Float32Array(n))
  for (let i = 0; i < n; i++)
    for (let c = 0; c < ch; c++) {
      const p = 44 + (i * ch + c) * 3
      out[c][i] = (((b[p] | (b[p + 1] << 8) | (b[p + 2] << 16)) << 8) >> 8) / 8388608
    }
  return { rate, data: out }
}
/** each stem's momentary loudness (LUFS, 400 ms about the time) every half second, printed and saved */
async function sheet(T) {
  const K = [[[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]], [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]]]
  const cols = []
  for (const b of ['mix', ...T.buses]) cols.push([b, await readWav(join(OUT, `${b}.wav`))])
  const { rate } = cols[0][1]
  const loop = cols[0][1].data[0].length / rate
  const times = []
  for (let t = 0.25; t < loop; t += 0.5) times.push(t)
  const table = cols.map(([, w]) => {
    const n = w.data[0].length
    const P = new Float64Array(n)
    for (const x of w.data) {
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
  })
  const cell = (v) => (v == null ? '   ·' : v.toFixed(0).padStart(4))
  const lines = [`momentary loudness (LUFS) at each half second`, `       ${cols.map(([k]) => k.slice(0, 7).padStart(8)).join('')}`]
  times.forEach((t, r) => lines.push(`  ${t.toFixed(2).padStart(5)} ${table.map((c) => `    ${cell(c[r])}`).join('')}`))
  writeFileSync(join(OUT, 'sheet.txt'), lines.join('\n') + '\n')
  console.log(lines.join('\n'))
  return loop
}
