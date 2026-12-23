#!/usr/bin/env node
// Every keyframe at its own size, for looking at before showing anyone (and the start of the video's renders):
// node scripts/frames.mjs [--dir calendar] [--aspect 4x5] [--moment hold] [--audience internal] [shot id …]
// It serves dist/ (run `npx vite build` first), opens app.html#/frame/<id> for each, and writes PNGs, plus one
// contact sheet per direction and aspect, to /tmp/reel-frames/.
import { execFileSync } from "node:child_process"
import { mkdirSync, rmSync } from "node:fs"
import path from "node:path"
import { launch, serveDist } from "../checks/lib.mjs"

const args = process.argv.slice(2)
const opt = (k, d) => {
  const i = args.indexOf(`--${k}`)
  return i >= 0 ? args.splice(i, 2)[1].split(",") : d
}
const dirs = opt("dir", ["calendar", "fields", "changelog"])
const aspects = opt("aspect", ["16x9"])
const moments = opt("moment", ["in", "hold", "out"])
const audience = opt("audience", ["public"])[0]
const only = args
const OUT = "/tmp/reel-frames"
rmSync(OUT, { recursive: true, force: true })
mkdirSync(OUT, { recursive: true })

const served = await serveDist()
const root = served.base.replace(/index\.html$/, "")
const browser = await launch()
const errors = []
for (const aspect of aspects) {
  const [W, H] = aspect === "4x5" ? [1080, 1350] : [1920, 1080]
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage()
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto(`${root}app.html`)
  const ids = only.length ? only : await page.evaluate(() => [...new Set(Object.keys(window.__shots ?? {}))])
  for (const dir of dirs) {
    const files = []
    for (const id of ids) {
      for (const moment of moments) {
        const picks = encodeURIComponent(JSON.stringify({ direction: dir, moment, aspect, audience }))
        await page.goto("about:blank")
        await page.goto(`${root}app.html?picks=${picks}#/frame/${id}`)
        await page.waitForSelector(".frame")
        await page.evaluate(async () => {
          await document.fonts.ready
          await Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((r) => (im.onload = im.onerror = r)))))
        })
        const f = path.join(OUT, `${dir}-${aspect}-${id}-${moment}.png`)
        await page.screenshot({ path: f, clip: { x: 0, y: 0, width: W, height: H } })
        files.push(f)
      }
    }
    // a contact sheet: three moments a row
    const cols = moments.length
    const tw = aspect === "4x5" ? 360 : 480
    const th = Math.round((tw * H) / W)
    const list = files.flatMap((f) => ["-i", f])
    const layout = files.map((_, i) => `${(i % cols) * (tw + 6)}_${Math.floor(i / cols) * (th + 6)}`).join("|")
    const graph = files.map((_, i) => `[${i}]scale=${tw}:${th}[s${i}]`).join(";") + ";" + files.map((_, i) => `[s${i}]`).join("") + `xstack=inputs=${files.length}:layout=${layout}:fill=white`
    try {
      if (files.length > 1) execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...list, "-filter_complex", graph, "-frames:v", "1", "-q:v", "3", path.join(OUT, `sheet-${dir}-${aspect}.jpg`)])
    } catch (e) {
      console.log("sheet failed", dir, aspect, String(e).slice(0, 300))
    }
  }
}
await browser.close()
served.close()
console.log(`frames in ${OUT}`)
if (errors.length) console.log("Page errors:\n- " + [...new Set(errors)].join("\n- "))
