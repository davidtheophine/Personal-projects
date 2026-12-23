#!/usr/bin/env node
// A track rendered on its own, fast, without building the app: its file bundled with the engine (esbuild), played in
// headless Chrome on the film's times (a snapshot: --times), the effects under it at their own level (--sfx), the
// whole levelled and limited as the rig's is. Writes the mix and its stems as WAVs (48 kHz, 24-bit) and a report.
//   node scripts/music-render.mjs --track drive [--file src/film/music/tracks/drive.ts] [--times /tmp/reel-music/times.json]
//        [--out /tmp/reel-music/render/drive] [--from 0] [--to 15.6] [--sfx] [--picture film.mp4]
// --times: the film's times, made from a build (npm run build) with --snapshot: node scripts/music-render.mjs --snapshot
// --picture: also an MP4 of the stretch, the picture (1080p) with the mix
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { build } from "esbuild"
import { launch, serveDist } from "../checks/lib.mjs"

const ROOT = path.resolve(fileURLToPath(import.meta.url), "../..")
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d)
const has = (n) => process.argv.includes(`--${n}`)
const TIMES = path.resolve(arg("times", "/tmp/reel-music/times.json"))

if (has("snapshot")) {
  // the film's times, from the built app
  const { base, close } = await serveDist()
  const browser = await launch()
  const page = await (await browser.newContext()).newPage()
  await page.goto(base.replace("index.html", "app.html#/film/reel?t=0"))
  await page.waitForFunction(() => window.__reelTimes?.("reel"), null, { timeout: 30000 })
  const times = await page.evaluate(() => {
    const t = window.__reelTimes("reel")
    return { length: t.length, cuts: t.cuts, scenes: t.scenes, moves: t.moves, words: t.words, footage: t.footage, cues: t.cues }
  })
  fs.mkdirSync(path.dirname(TIMES), { recursive: true })
  fs.writeFileSync(TIMES, JSON.stringify(times, null, 1))
  console.log(`${TIMES}: ${times.cuts.length} cuts, ${times.cues.length} cues`)
  await browser.close()
  close()
  process.exit(0)
}

const key = arg("track", null)
if (!key) throw new Error("--track <key>")
const file = path.resolve(arg("file", path.join(ROOT, `src/film/music/tracks/${key}.ts`)))
const out = path.resolve(arg("out", `/tmp/reel-music/render/${key}`))
const from = +arg("from", 0)
const to = arg("to", null)
const sfx = has("sfx")
fs.mkdirSync(out, { recursive: true })
const times = JSON.parse(fs.readFileSync(TIMES, "utf8"))

// the page's code: the engine, the master, the effects' score, and the track
const entry = path.join(out, ".entry.ts")
fs.writeFileSync(
  entry,
  `import { renderMusic, missing } from ${JSON.stringify(path.join(ROOT, "src/film/music/engine.ts"))}
import { mixOf, wav, loudness, truePeakDb } from ${JSON.stringify(path.join(ROOT, "src/film/sound/mix.ts"))}
import { scoreOf, UNDER_MUSIC } from ${JSON.stringify(path.join(ROOT, "src/film/sound/score.ts"))}
import * as M from ${JSON.stringify(file)}
const b64 = (u8) => new Promise((done) => { const r = new FileReader(); r.onload = () => done(String(r.result).slice(String(r.result).indexOf(",") + 1)); r.readAsDataURL(new Blob([u8])) })
window.__go = async (times, sfx, from, to) => {
  const by = new Map(times.cues.map((c) => [c.id, c]))
  const f = { ...times, cue: (id) => by.get(id) }
  const track = Object.values(M).find((v) => v && typeof v === "object" && typeof v.music === "function")
  if (!track) throw new Error("the file exports no track")
  const t0 = performance.now()
  const events = track.music(f)
  const sections = track.sections(f)
  const music = await renderMusic(events, times.length, "./")
  const mix = await mixOf(sfx ? scoreOf(times.cues, times.length, { lift: UNDER_MUSIC }) : [], times.length, "./", undefined, { music, span: track.span })
  const a = Math.round(from * 48000), b = Math.round((to ?? times.length) * 48000)
  const cut = (ch) => [ch[0].slice(a, b), ch[1].slice(a, b)]
  const files = { mix: await b64(wav(cut(mix.mix))) }
  const stems = {}
  for (const [k, ch] of Object.entries(mix.stems)) {
    const c = cut(ch)
    let pk = 0
    for (const x of c) for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]))
    if (pk < 1e-5) continue
    stems[k] = { lufs: loudness(c), peak: truePeakDb(c) }
    files[k] = await b64(wav(c))
  }
  const c = cut(mix.mix)
  return { name: track.name, events: events.length, missing: [...missing], sections, peak: truePeakDb(c), lufs: loudness(c), reduced: mix.reduced, stems, files, ms: performance.now() - t0 }
}
`,
)
const bundle = await build({ entryPoints: [entry], bundle: true, write: false, format: "esm", platform: "browser", target: "chrome120", loader: { ".js": "js" }, logLevel: "error" })
const js = bundle.outputFiles[0].text

const TYPES = { ".flac": "audio/flac", ".js": "text/javascript", ".html": "text/html" }
const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, "http://x").pathname)
  if (u === "/") return res.writeHead(200, { "content-type": "text/html" }).end('<!doctype html><script type="module" src="/bundle.js"></script>')
  if (u === "/bundle.js") return res.writeHead(200, { "content-type": "text/javascript" }).end(js)
  const p = path.join(ROOT, "public", u)
  if (!p.startsWith(path.join(ROOT, "public")) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return res.writeHead(404).end()
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const browser = await launch()
const page = await (await browser.newContext()).newPage()
page.on("pageerror", (e) => console.error("page:", e.message))
await page.goto(`http://127.0.0.1:${server.address().port}/`)
await page.waitForFunction(() => window.__go, null, { timeout: 20000 })
const r = await page.evaluate(([t, s, a, b]) => window.__go(t, s, a, b), [times, sfx, from, to === null ? null : +to])
await browser.close()
server.close()

for (const [k, b] of Object.entries(r.files)) fs.writeFileSync(path.join(out, `${k}.wav`), Buffer.from(b, "base64"))
const report = [
  `${r.name}: ${r.events} events, ${from}–${to ?? times.length} s, rendered in ${(r.ms / 1000).toFixed(1)} s${sfx ? " (with the effects under it)" : ""}`,
  ...(r.missing.length ? [`NOT RECORDED YET (skipped): ${r.missing.join(", ")}`] : []),
  `mix: ${r.lufs.toFixed(1)} LUFS integrated, true peak ${r.peak.toFixed(1)} dBTP, the limiter took at most ${r.reduced.toFixed(1)} dB`,
  ...Object.entries(r.stems).map(([k, v]) => `  ${k.padEnd(18)} ${v.lufs.toFixed(1).padStart(6)} LUFS  peak ${v.peak.toFixed(1)} dBTP`),
  `sections: ${r.sections.map((s) => `${s.label} ${s.from.toFixed(2)}–${s.to.toFixed(2)}`).join(" · ")}`,
  `files: ${out}/mix.wav and a WAV per stem (times from ${from} s)`,
]
fs.writeFileSync(path.join(out, "report.txt"), report.join("\n") + "\n")
console.log(report.join("\n"))

const picture = arg("picture", null)
if (picture) {
  const mp4 = path.join(out, `${key}.mp4`)
  const dur = (to === null ? times.length : +to) - from
  const ff = spawnSync("/opt/homebrew/bin/ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(from), "-t", String(dur), "-i", picture, "-i", path.join(out, "mix.wav"), "-map", "0:v", "-map", "1:a", "-vf", "scale=1920:-2", "-c:v", "h264_videotoolbox", "-b:v", "14M", "-c:a", "aac_at", "-b:a", "256k", "-shortest", mp4])
  if (ff.status) throw new Error(String(ff.stderr))
  console.log(mp4)
}
