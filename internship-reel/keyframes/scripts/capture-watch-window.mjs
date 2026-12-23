// The watchlists window's page as its scene first shows it (T.watch), captured at 1× under the browser bar, for the
// PRs scenes' still (WIN_STILL): it made public/media/prs/watch-window-r9.png (1152×720) from round 9's film, where the
// watchlists scene opened on the whole page at 0.9×. Since round 10 that scene opens close, so re-shooting it needs a
// frame that shows the whole page (an older build, or a FILM/T that draws it); keep r9 as the PRs versions' still.
import fs from "node:fs"
import http from "node:http"
import path from "node:path"
import { launch } from "../checks/lib.mjs"
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..")
const dist = path.join(ROOT, "dist")
const server = http.createServer((req, res) => {
  const p = path.join(dist, decodeURIComponent(new URL(req.url, "http://x").pathname))
  if (!p.startsWith(dist) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return res.writeHead(404).end()
  const size = fs.statSync(p).size
  const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || "")
  const type = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".mp4": "video/mp4", ".woff2": "font/woff2" }[path.extname(p)] || "application/octet-stream"
  if (m) {
    const a = m[1] ? +m[1] : 0, b = m[2] ? +m[2] : size - 1
    res.writeHead(206, { "content-type": type, "content-range": `bytes ${a}-${b}/${size}`, "accept-ranges": "bytes", "content-length": b - a + 1 })
    return fs.createReadStream(p, { start: a, end: b }).pipe(res)
  }
  res.writeHead(200, { "content-type": type, "accept-ranges": "bytes", "content-length": size })
  fs.createReadStream(p).pipe(res)
})
await new Promise((r) => server.listen(0, "127.0.0.1", r))
const root = `http://127.0.0.1:${server.address().port}/`

const T = +process.env.T
const DPR = +(process.env.DPR || 1)
const browser = await launch()
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: DPR })).newPage()
const picks = encodeURIComponent(JSON.stringify({ audience: "internal" }))
await page.goto(`${root}app.html?picks=${picks}#/filmframe/reel?t=${T}`)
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
// the page under the bar: the visible web clip's box (its Body's page part)
const clip = await page.evaluate(() => {
  const v = [...document.querySelectorAll('video[src*="wl-web-page"]')].find((v) => getComputedStyle(v).visibility !== "hidden")
  const r = v.parentElement.getBoundingClientRect()
  return { x: r.left, y: r.top, width: r.width, height: r.height }
})
const out = path.join(ROOT, process.env.OUTP || "public/media/prs/watch-window-r9.png")
await page.screenshot({ path: out, clip })
console.log("clip", clip, "→", out)
await browser.close()
server.close()
