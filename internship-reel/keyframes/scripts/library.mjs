#!/usr/bin/env node
// The rig's clip library: a short preview of every best window of every catalogued clip (src/private/library.json),
// cropped to its useful area (a mockup's screen, a page under its browser chrome, above a debug strip), and every
// still, into public/media/library/ (gitignored), with what it made in src/private/library-media.json.
// Personal projects and skipped files are left out. Usage: node scripts/library.mjs [id …]
import { execFile } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { promisify } from "node:util"

const run = promisify(execFile)
const HERE = path.dirname(new URL(import.meta.url).pathname)
const LIB = JSON.parse(fs.readFileSync(path.join(HERE, "../src/private/library.json"), "utf8"))
const OUT = path.join(HERE, "../public/media/library")
const MEDIA = path.join(HERE, "../src/private/library-media.json")
const H = 480
fs.mkdirSync(OUT, { recursive: true })
const only = new Set(process.argv.slice(2))
const made = fs.existsSync(MEDIA) ? JSON.parse(fs.readFileSync(MEDIA, "utf8")) : {}

const jobs = []
for (const e of LIB) {
  if (e.personal || e.skip || (only.size && !only.has(e.id))) continue
  const crop = e.screen ? `crop=trunc(iw*${e.screen[2]}/2)*2:trunc(ih*${e.screen[3]}/2)*2:iw*${e.screen[0]}:ih*${e.screen[1]},` : ""
  const vf = `${crop}scale=-2:${H}:flags=lanczos,format=yuv420p`
  if (e.format === "stills") {
    jobs.push(async () => {
      const images = []
      for (const [i, src] of (e.images ?? []).entries()) {
        // a PNG keeps its transparency (a medal, a badge render); a photo or screen goes to JPEG
        const png = /\.png$/i.test(src)
        const f = `${e.id}-i${String(i).padStart(2, "0")}.${png ? "png" : "jpg"}`
        await run("ffmpeg", ["-nostdin", "-v", "error", "-y", "-i", src, "-vf", `scale=-2:'min(${H * 1.5},ih)':flags=lanczos`, ...(png ? [] : ["-q:v", "3"]), path.join(OUT, f)])
        images.push(f)
      }
      made[e.id] = { images }
    })
    continue
  }
  jobs.push(async () => {
    const clips = []
    for (const [i, w] of e.windows.entries()) {
      const base = `${e.id}-${i}`
      const args = ["-nostdin", "-v", "error", "-y", "-ss", String(w.from), "-to", String(w.to), "-i", e.file, "-an", "-vf", vf]
      await run("ffmpeg", [...args, "-c:v", "libx264", "-crf", "28", "-preset", "veryfast", "-g", "30", "-movflags", "+faststart", path.join(OUT, `${base}.mp4`)])
      await run("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String((w.from + w.to) / 2), "-i", e.file, "-frames:v", "1", "-vf", vf, "-q:v", "4", path.join(OUT, `${base}.jpg`)])
      const [width, height] = (await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(OUT, `${base}.mp4`)])).stdout.trim().split(",").map(Number)
      clips.push({ src: `${base}.mp4`, poster: `${base}.jpg`, w: width, h: height })
    }
    made[e.id] = { clips }
  })
}

// four at a time
let next = 0
let done = 0
await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < jobs.length) {
      const job = jobs[next++]
      try {
        await job()
      } catch (err) {
        console.error(String(err.stderr || err.message).slice(0, 300))
      }
      process.stdout.write(`\r${++done}/${jobs.length}`)
    }
  }),
)
fs.writeFileSync(MEDIA, JSON.stringify(made, null, 1))
console.log(`\n${Object.keys(made).length} entries in ${path.relative(process.cwd(), MEDIA)}`)
