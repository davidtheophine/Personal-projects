#!/usr/bin/env node
// The film as a video: every frame rendered in headless Chrome at its own time (the film is a pure function of t),
// screenshotted, and encoded with ffmpeg. Serves dist/ itself (npm run build first), with byte ranges so clips seek.
//   node scripts/render.mjs [--film reel] [--fps 30] [--scale 2] [--audience public] [--from 0] [--to 41.5] [--out file.mp4]
// --scale 2 renders 3840 × 2160. Frames go to /tmp/reel-render/<film>/ first, so a crashed run can be encoded anyway.
//   --sound              with its sound: mixed in the page (the rig's own mix), the WAV and a stem per bus written
//                        beside the film (… — SFX stems/), muxed as AAC 256k, and a loudness sheet of each
//   --picture file.mp4   put the sound on a picture already rendered, instead of rendering the frames again
//   --music <track>      with a track (music/tracks.ts) under the effects, the whole levelled (name: … — <Track>)
import { execFileSync, spawnSync } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { launch, ROOT } from "../checks/lib.mjs"

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : fallback
}
const film = arg("film", "reel")
const fps = +arg("fps", 30)
const scale = +arg("scale", 2)
const audience = arg("audience", "public")
const from = +arg("from", 0)
const to = +arg("to", { reel: 41.5, reel3: 45 }[film] ?? 15)
const music = arg("music", null)
const withSound = process.argv.includes("--sound") || !!music
const picture = arg("picture", null)
const name = `May to December — ${film} (${audience})${music ? ` — ${music[0].toUpperCase()}${music.slice(1)}` : withSound ? " — SFX" : ""}`
const out = arg("out", path.join(os.homedir(), "Desktop", `${name}.mp4`))
const FRAMES = `/tmp/reel-render/${film}-${audience}`
if (!picture) {
  fs.rmSync(FRAMES, { recursive: true, force: true })
  fs.mkdirSync(FRAMES, { recursive: true })
}

// --dist: serve a copy of the build instead (so a rebuild during a long render can't pull files from under it)
const dist = path.resolve(arg("dist", path.join(ROOT, "dist")))
const TYPES = { ".flac": "audio/flac", ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2", ".otf": "font/otf", ".svg": "image/svg+xml" }
const server = http.createServer((req, res) => {
  const p = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname))
  if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return res.writeHead(404).end()
  const size = fs.statSync(p).size
  const type = TYPES[path.extname(p)] || "application/octet-stream"
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "")
  if (m) {
    const a = m[1] ? +m[1] : 0
    const b = m[2] ? +m[2] : size - 1
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${a}-${b}/${size}`, "accept-ranges": "bytes", "content-length": b - a + 1 })
    return fs.createReadStream(p, { start: a, end: b }).pipe(res)
  }
  res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": size })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const root = `http://127.0.0.1:${server.address().port}/`

const browser = await launch()
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: scale })).newPage()
const picks = encodeURIComponent(JSON.stringify({ audience }))
await page.goto(`${root}app.html?picks=${picks}#/filmframe/${film}?t=${from}`)
await page.waitForSelector(".frame")
const settle = () =>
  page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((r) => (im.onload = im.onerror = r)))))
    const until = Date.now() + 8000
    while (Date.now() < until) {
      const vs = [...document.querySelectorAll("video")]
      if (vs.every((v) => v.readyState >= 2 && !v.seeking)) break
      await new Promise((r) => setTimeout(r, 15))
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
const n = picture ? 0 : Math.round((to - from) * fps)
const started = Date.now()
for (let i = 0; i < n; i++) {
  const t = from + i / fps
  // a hash change, not a reload: the app's route state moves the film to t
  await page.evaluate((h) => (location.hash = h), `#/filmframe/${film}?t=${t.toFixed(4)}`)
  await settle()
  await page.screenshot({ path: path.join(FRAMES, `${String(i).padStart(5, "0")}.png`) })
  if (i % fps === 0) process.stdout.write(`\r${(i / fps).toFixed(0)} / ${((n - 1) / fps).toFixed(0)} s  (${((Date.now() - started) / 1000).toFixed(0)} s so far)`)
}
// the sound: mixed in the page, each file brought out as base64
let stems = null
if (withSound) {
  stems = out.replace(/\.mp4$/, " stems")
  fs.mkdirSync(stems, { recursive: true })
  console.log("\nmixing the sound")
  const report = await page.evaluate(([id, track]) => window.__reelSound(id, track ?? undefined), [film, music])
  for (const f of report.files) {
    const b64 = await page.evaluate((nm) => window.__reelSoundFile(nm), f)
    fs.writeFileSync(path.join(stems, f === "mix" ? `${name}.wav` : `stem ${f}.wav`), Buffer.from(b64, "base64"))
  }
  fs.writeFileSync(path.join(stems, "hits.json"), JSON.stringify({ film, music, peak: report.peak, lufs: report.lufs, reduced: report.reduced, hits: report.hits, placed: report.placed }, null, 1))
  console.log(`mix: true peak ${report.peak.toFixed(2)} dBTP, ${report.lufs.toFixed(1)} LUFS integrated, the limiter took at most ${report.reduced.toFixed(2)} dB, ${report.hits.length} hits`)
}
await browser.close()
server.close()
const FF = fs.existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg"
let video = picture
if (!picture) {
  video = withSound ? `${FRAMES}.mp4` : out
  console.log(`\nencoding ${n} frames`)
  execFileSync(FF, ["-nostdin", "-v", "error", "-y", "-framerate", String(fps), "-i", path.join(FRAMES, "%05d.png"), "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", video])
}
if (withSound) {
  execFileSync(FF, ["-nostdin", "-v", "error", "-y", "-i", video, "-i", path.join(stems, `${name}.wav`), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac_at", "-b:a", "256k", "-movflags", "+faststart", out])
  // the loudness sheet: the film as encoded (its true peak after AAC), the mix and each stem
  const ebur = (file) => {
    const text = spawnSync(FF, ["-nostdin", "-hide_banner", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 256 << 20 }).stderr
    const sum = text.slice(text.lastIndexOf("Summary:"))
    const v = (k) => /-?[\d.]+|-inf/.exec(sum.slice(sum.indexOf(k) + k.length))?.[0]
    return `integrated ${v("I:")} LUFS, range ${v("LRA:")} LU, true peak ${v("Peak:")} dBFS`
  }
  const sheet = [[path.basename(out), out], ...fs.readdirSync(stems).filter((f) => f.endsWith(".wav")).sort().map((f) => [f, path.join(stems, f)])].map(([label, f]) => `${label}: ${ebur(f)}`)
  fs.writeFileSync(path.join(stems, "loudness.txt"), sheet.join("\n") + "\n")
  console.log(sheet.join("\n"))
}
console.log(out)
