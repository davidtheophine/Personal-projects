// The launch film's sounds, fetched and cut: every recording film/sounds.js lists (VSCO 2 CE's instruments,
// Freesound's recordings, all CC0) is downloaded once into its own folder in the system's temp folder,
// decoded at 48 kHz, cut, cleaned (a high-pass under the rumble), faded at its ends, levelled where the
// list says (foley to a peak; instruments keep their own, so their dynamics stay apart), and written to
// film/sounds/<key>.flac (not in git). film/CREDITS.md says whose each is.
//   node scripts/film-sounds.mjs            what's missing or changed
//   node scripts/film-sounds.mjs --again    every one, again
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { RATE, SOUNDS, VSCO } from '../film/sounds.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = join(root, 'film', 'sounds')
const CACHE = join(tmpdir(), 'placeprint-film-sounds')
const FFMPEG = process.env.FFMPEG || '/opt/homebrew/bin/ffmpeg'
const AGAIN = process.argv.includes('--again')
const AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' // (a plain browser's; nothing of whose)

const sourceOf = (s) =>
  s.fs
    ? { id: `fs-${s.fs.id}`, url: `https://cdn.freesound.org/previews/${Math.floor(s.fs.id / 1000)}/${s.fs.id}_${s.fs.uid}-hq.ogg`, ext: 'ogg' }
    : { id: `vsco-${createHash('sha1').update(s.vsco).digest('hex').slice(0, 12)}`, url: `https://raw.githubusercontent.com/${VSCO.repo}/${VSCO.commit}/${s.vsco.split('/').map(encodeURIComponent).join('/')}`, ext: 'wav' }

mkdirSync(OUT, { recursive: true })
mkdirSync(CACHE, { recursive: true })
const madeFile = join(OUT, '.made.json')
const made = existsSync(madeFile) && !AGAIN ? JSON.parse(readFileSync(madeFile, 'utf8')) : {}
const stamp = (s) => createHash('sha1').update(JSON.stringify(s)).digest('hex').slice(0, 16)
const todo = SOUNDS.filter((s) => made[s.key] !== stamp(s) || !existsSync(join(OUT, `${s.key}.flac`)))
const keys = new Set()
for (const s of SOUNDS) {
  if (keys.has(s.key)) throw new Error(`two sounds are called ${s.key}`)
  keys.add(s.key)
}
console.log(`${SOUNDS.length} sounds, ${todo.length} to make`)

// --- fetched once each, into a folder of its own ---
const fetched = new Map()
async function fetchSource(s) {
  const src = sourceOf(s)
  if (fetched.has(src.id)) return fetched.get(src.id)
  const p = (async () => {
    const dir = join(CACHE, src.id)
    const file = join(dir, `source.${src.ext}`)
    if (existsSync(file)) return file
    mkdirSync(dir, { recursive: true })
    for (let tries = 1; ; tries++) {
      try {
        const r = await fetch(src.url, { headers: { 'user-agent': AGENT } })
        if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
        writeFileSync(`${file}.part`, Buffer.from(await r.arrayBuffer()))
        renameSync(`${file}.part`, file)
        return file
      } catch (e) {
        if (tries >= 3) throw new Error(`couldn't fetch ${s.key} (${src.url}): ${e.message}`)
        await new Promise((res) => setTimeout(res, 800 * tries))
      }
    }
  })()
  fetched.set(src.id, p)
  return p
}

function run(cmd, args, input) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, args, { stdio: ['pipe', 'pipe', 'pipe'] })
    const out = []
    let err = ''
    p.stdout.on('data', (d) => out.push(d))
    p.stderr.on('data', (d) => (err += d))
    p.on('error', rej)
    p.on('close', (c) => (c === 0 ? res(Buffer.concat(out)) : rej(new Error(`${cmd} exited ${c}: ${err.trim().slice(0, 400)}`))))
    if (input) p.stdin.end(input)
    else p.stdin.end()
  })
}

// --- the cut: decoded at RATE, then cut, cleaned, faded and levelled here ---
// (a fourth-order Butterworth high-pass: two second-order sections)
function highpass(x, f) {
  const w = (2 * Math.PI * f) / RATE
  const cos = Math.cos(w)
  for (const q of [0.5412, 1.3066]) {
    const al = Math.sin(w) / (2 * q)
    const a0 = 1 + al
    const b0 = (1 + cos) / 2 / a0
    const b1 = -(1 + cos) / a0
    const b2 = b0
    const a1 = (-2 * cos) / a0
    const a2 = (1 - al) / a0
    let x1 = 0
    let x2 = 0
    let y1 = 0
    let y2 = 0
    for (let i = 0; i < x.length; i++) {
      const y = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
      x2 = x1
      x1 = x[i]
      y2 = y1
      y1 = y
      x[i] = y
    }
  }
}
async function make(s) {
  const file = await fetchSource(s)
  const ch = s.mono ? 1 : 2
  const raw = await run(FFMPEG, ['-v', 'error', '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(RATE), 'pipe:1'])
  const all = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4)
  const frames = all.length / 2
  const a = Math.round((s.cut ? s.cut[0] : 0) * RATE)
  const b = Math.min(frames, s.cut ? Math.round(s.cut[1] * RATE) : s.len ? a + Math.round(s.len * RATE) : frames)
  if (!(b > a)) throw new Error(`${s.key}: nothing to cut (${a}–${b} of ${frames})`)
  const n = b - a
  const chans = [...Array(ch)].map(() => new Float32Array(n))
  for (let i = 0; i < n; i++) {
    const l = all[2 * (a + i)]
    const r = all[2 * (a + i) + 1]
    if (ch === 1) chans[0][i] = 0.5 * (l + r)
    else {
      chans[0][i] = l
      chans[1][i] = r
    }
  }
  for (const c of chans) {
    if (s.hp) highpass(c, s.hp)
    // (faded in only where it's cut into, or where the list says; out at its end)
    const fin = Math.round((s.fadeIn ?? (a > 0 ? 0.003 : 0)) * RATE)
    for (let i = 0; i < fin && i < n; i++) c[i] *= i / fin
    const fout = Math.min(n, Math.round((s.fade ?? 0.02) * RATE))
    for (let i = 0; i < fout; i++) c[n - 1 - i] *= Math.sin(((i / fout) * Math.PI) / 2) ** 2
  }
  let peak = 0
  for (const c of chans) for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(c[i]))
  const gain = s.peak != null && peak > 0 ? 10 ** (s.peak / 20) / peak : 1
  const inter = new Float32Array(n * ch)
  for (let i = 0; i < n; i++) for (let k = 0; k < ch; k++) inter[i * ch + k] = chans[k][i] * gain
  const out = join(OUT, `${s.key}.flac`)
  await run(FFMPEG, ['-v', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', String(ch), '-i', 'pipe:0', '-c:a', 'flac', '-sample_fmt', 's16', '-compression_level', '8', `${out}.part.flac`], Buffer.from(inter.buffer))
  renameSync(`${out}.part.flac`, out)
  made[s.key] = stamp(s)
  return { key: s.key, secs: n / RATE, ch, peak: 20 * Math.log10(peak * gain + 1e-12) }
}

// --- a few at a time ---
const t0 = Date.now()
let done = 0
const fails = []
const queue = todo.slice()
await Promise.all(
  [...Array(6)].map(async () => {
    while (queue.length) {
      const s = queue.shift()
      try {
        const r = await make(s)
        done++
        if (done % 20 === 0 || done === todo.length) console.log(`  ${done}/${todo.length} (${r.key}: ${r.secs.toFixed(2)} s, ${r.ch === 1 ? 'mono' : 'stereo'}, peak ${r.peak.toFixed(1)} dB)`)
      } catch (e) {
        fails.push(`${s.key}: ${e.message}`)
      }
    }
  }),
)
writeFileSync(madeFile, JSON.stringify(made, null, 1))

// --- whose each is ---
const seen = new Map()
for (const s of SOUNDS) if (s.fs && !seen.has(s.fs.id)) seen.set(s.fs.id, s.fs)
const lines = [
  '# The launch film’s sounds',
  '',
  'Every sound in the film is a recording: no synthesis. All are CC0 (public domain), credited here with thanks.',
  '`node scripts/film-sounds.mjs` fetches and cuts them; `film/sounds.js` lists what’s taken from each.',
  '',
  '## Instruments',
  '',
  `- [${VSCO.credit}](https://github.com/${VSCO.repo}) (${VSCO.licence}): the upright piano, the string sections (bowed, and tremolo), a solo violin and the double bass, the concert harp, the glockenspiel, the bass drum, the suspended cymbal and the gong; the flute, oboe, clarinet and bassoon, the horn, trumpet (muted), tenor trombone and tuba, the timpani, a log drum and a triangle`,
  '',
  '## Recordings, from [Freesound](https://freesound.org)',
  '',
  ...[...seen.values()].map((f) => `- “${f.title}” by ${f.user}: https://freesound.org/people/${encodeURIComponent(f.user)}/sounds/${f.id}/ (CC0 1.0)`),
  '',
]
writeFileSync(join(root, 'film', 'CREDITS.md'), lines.join('\n'))
console.log(`made ${done} in ${((Date.now() - t0) / 1000).toFixed(1)} s → film/sounds/; credits in film/CREDITS.md`)
if (fails.length) {
  console.error(`\n${fails.length} failed:\n  ${fails.join('\n  ')}`)
  process.exit(1)
}
