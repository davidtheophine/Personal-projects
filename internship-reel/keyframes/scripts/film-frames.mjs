#!/usr/bin/env node
// Frames of the film at its own size, to look at: [FILM=reel FROM=0 LEN=46 OUT=/tmp/x STEP=0.5] node scripts/film-frames.mjs [--audience internal] [t …]
// With no times, every keyframe (BEATS) plus a frame every half second, as a contact sheet. Serves dist/ itself, with
// byte ranges so the clips can seek. Writes /tmp/reel-film/. With --strip, also the rig's Frames lane: a small JPEG of
// each half-second frame in public/media/strip/1/ (gitignored; run it after a change to the film, then build).
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { launch, ROOT } from "../checks/lib.mjs"

const args = process.argv.slice(2)
const ai = args.indexOf("--audience")
const audience = ai >= 0 ? args.splice(ai, 2)[1] : "public"
const si = args.indexOf("--strip")
const strip = si >= 0 && args.splice(si, 1).length > 0
const FILM = process.env.FILM || "1"
const LEN = +(process.env.LEN || 15)
// FROM: render only [FROM, LEN) (a scene's span); OUT: where the frames go (one folder per agent or sandbox)
const FROM = +(process.env.FROM || 0)
const STRIP = path.join(ROOT, `public/media/strip/${FILM}`)
const OUT = process.env.OUT || "/tmp/reel-film"
fs.rmSync(OUT, { recursive: true, force: true })
fs.mkdirSync(OUT, { recursive: true })
const dist = path.join(ROOT, "dist")
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2", ".svg": "image/svg+xml" }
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
const page = await (await browser.newContext({ viewport: { width: +(process.env.VW || 1920), height: +(process.env.VH || 1080) } })).newPage()
const errors = []
page.on("pageerror", (e) => errors.push(e.message))
let times = args.map(Number)
if (!times.length) {
  times = []
  for (let t = FROM + 0.25; t < LEN; t += 0.5) times.push(+t.toFixed(2))
}
const files = []
for (const t of times) {
  const picks = encodeURIComponent(JSON.stringify({ audience }))
  await page.goto("about:blank")
  await page.goto(`${root}app.html?picks=${picks}#/${process.env.ROUTE || "filmframe"}/${FILM}?t=${t}`)
  await page.waitForSelector(".frame")
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((r) => (im.onload = im.onerror = r)))))
    const until = Date.now() + 8000
    while (Date.now() < until) {
      const vs = [...document.querySelectorAll("video")]
      if (vs.every((v) => v.readyState >= 2 && !v.seeking)) break
      await new Promise((r) => setTimeout(r, 50))
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  const f = path.join(OUT, `t${String(t.toFixed(2)).padStart(5, "0")}.png`)
  await page.screenshot({ path: f })
  files.push(f)
}
await browser.close()
server.close()
if (files.length > 1) {
  const cols = +(process.env.COLS || 5)
  const tw = 480
  const th = 270
  const layout = files.map((_, i) => `${(i % cols) * (tw + 6)}_${Math.floor(i / cols) * (th + 6)}`).join("|")
  const graph = files.map((_, i) => `[${i}]scale=${tw}:${th}[s${i}]`).join(";") + ";" + files.map((_, i) => `[s${i}]`).join("") + `xstack=inputs=${files.length}:layout=${layout}:fill=white`
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...files.flatMap((f) => ["-i", f]), "-filter_complex", graph, "-frames:v", "1", "-q:v", "3", path.join(OUT, "sheet.jpg")])
}
if (strip) {
  fs.rmSync(STRIP, { recursive: true, force: true })
  fs.mkdirSync(STRIP, { recursive: true })
  files.forEach((f, i) => execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", f, "-vf", "scale=320:-2", "-q:v", "4", path.join(STRIP, `${String(i).padStart(2, "0")}.jpg`)]))
  console.log(`${files.length} strip frames in ${STRIP}`)
}
console.log(`${files.length} frames in ${OUT}`)
if (errors.length) console.log("Page errors:\n- " + [...new Set(errors)].join("\n- "))
