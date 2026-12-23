#!/usr/bin/env node
// The film's moving pictures: short segments of David's clips, re-encoded all-intra (every frame a keyframe) so the
// player can seek to any frame instantly, into public/media/clips/ (gitignored). Names and card digits are blurred
// here, before anything is written. Usage: node scripts/clips.mjs [name …]
import { execFileSync } from "node:child_process"
import { mkdirSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const DESK = path.join(os.homedir(), "Desktop")
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "../public/media/clips")
const P = (f) => path.join(DESK, "Posts", f)
const R = (f) => path.join(DESK, "Prototypes", f)

/** name → [file, from s, to s, masks ([x, y, w, h] in source pixels), when the masks are on ([from, to] in clip s; always if none)] */
const CLIPS = {
  swipe: [P("swipe-securities.mp4"), 0.4, 7.0],
  chart: [P("select-charts.mp4"), 2.4, 13.0],
  flip: [R("credit card flip.mov"), 0, 4.6, [[300, 772, 125, 46]], [[1.25, 2.05], [2.8, 3.85]]], // the last four digits, only while the back shows (EXP and CVV are dots already)
  laser: [R("laser-engraving.mov"), 0.6, 5.2],
  peek: [R("Long-pressToPeek.MP4"), 2.6, 12.5],
  receipt: [R("receipt.mov"), 1.6, 7.0],
  glance: [P("Glance movement.mp4"), 0.2, 7.0],
}

const only = new Set(process.argv.slice(2))
mkdirSync(OUT, { recursive: true })
for (const [name, [file, from, to, masks = [], when = []]] of Object.entries(CLIPS)) {
  if (only.size && !only.has(name)) continue
  const on = when.length ? `:enable='${when.map(([a, b]) => `between(t,${a},${b})`).join("+")}'` : ""
  const blur = masks.map(([x, y, w, h], i) => `[v${i}]split[a${i}][b${i}];[b${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=18:steps=3[m${i}];[a${i}][m${i}]overlay=${x}:${y}${on}[v${i + 1}]`).join(";")
  const tail = `scale=-2:'min(1100,ih)':flags=lanczos,format=yuv420p`
  const graph = masks.length ? `[0:v]null[v0];${blur};[v${masks.length}]${tail}` : tail
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(from), "-to", String(to), "-i", file, "-an", "-filter_complex", graph, "-c:v", "libx264", "-g", "1", "-crf", "26", "-preset", "veryfast", "-movflags", "+faststart", path.join(OUT, `${name}.mp4`)])
  console.log(name)
}
