#!/usr/bin/env node
/**
 * The film's sound effects, made: every sound in src/film/sound/sounds.ts fetched from its source, cut, cleaned and
 * written to public/media/sfx/<key>.flac (48 kHz, 24-bit; gitignored). The mix sets each one's level by loudness, so
 * here each is only peak-levelled to −1 dBFS (the most resolution, no clipping).
 *
 *   node scripts/sfx.mjs            the missing ones
 *   node scripts/sfx.mjs --again    every one, from the cached downloads
 *   node scripts/sfx.mjs tap-1 …    just these
 *   node scripts/sfx.mjs --credits  SOUNDS.md, from the manifest
 *
 * Downloads are untrusted data: each goes in its own new folder under /tmp/reel-sfx-cache (by its URL's hash), is
 * only ever read by ffmpeg, and nothing in it is run. Sonniss's files come one at a time out of the bundle zips on
 * archive.org (its own site refuses scripts); Freesound's are its HQ previews (CC0 only).
 */
import { execFileSync, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { BUSES, creditOf, pageOf, RATE, SOUNDS, urlOf } from "../src/film/sound/sounds.ts"

const ROOT = resolve(fileURLToPath(import.meta.url), "../..")
const OUT = join(ROOT, "public/media/sfx")
const CACHE = "/tmp/reel-sfx-cache"
const FFMPEG = existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg"
// a plain browser's user agent: nothing about who's asking
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"

const args = process.argv.slice(2)
const again = args.includes("--again")
const only = args.filter((a) => !a.startsWith("--"))
mkdirSync(OUT, { recursive: true })

/** the source's file, downloaded once into a folder of its own (one fetch per file, however many sounds share it) */
const inflight = new Map()
const fetched = (url) => {
  if (!inflight.has(url)) inflight.set(url, download(url))
  return inflight.get(url)
}
async function download(url) {
  const dir = join(CACHE, createHash("sha1").update(url).digest("hex").slice(0, 16))
  const ext = (/\.(wav|ogg|flac|mp3|aif|aiff)$/i.exec(decodeURIComponent(url))?.[1] ?? "bin").toLowerCase()
  const file = join(dir, `source.${ext}`)
  if (existsSync(file) && statSync(file).size > 0) return file
  mkdirSync(dir, { recursive: true })
  if (readdirSync(dir).length) throw new Error(`${dir} isn't empty and has no source: clear it`)
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" })
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
      const buf = Buffer.from(await r.arrayBuffer())
      if (buf.length < 1024) throw new Error(`only ${buf.length} bytes`)
      writeFileSync(file, buf)
      return file
    } catch (e) {
      if (attempt >= 4) throw new Error(`${url}: ${e.message}`)
      await new Promise((r) => setTimeout(r, 1500 * attempt))
    }
  }
}

const ff = (a) => execFileSync(FFMPEG, ["-hide_banner", "-nostdin", "-y", ...a], { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 << 20 })
/** ffmpeg's stderr, whatever its exit (it reports there) */
const stderrOf = (a) => spawnSync(FFMPEG, ["-hide_banner", "-nostdin", ...a], { encoding: "utf8", maxBuffer: 64 << 20 }).stderr ?? ""
/** how many channels a file has */
function channelsOf(file) {
  const m = /Audio: [^\n]*?, \d+ Hz, (mono|stereo|(\d+) channels|[^,]+)/.exec(stderrOf(["-i", file]))
  if (!m || m[1] === "stereo") return 2
  if (m[1] === "mono") return 1
  return m[2] ? +m[2] : parseInt(m[1], 10) || 2
}

/** one sound: cut, cleaned, faded, peak-levelled, as 24-bit FLAC */
function make(s, src) {
  const [a, b] = s.cut
  const len = b - a
  const n = channelsOf(src)
  const f = []
  // to one rate first, then the cut (sample-accurate: the seek is on the output)
  f.push(`aresample=${RATE}:filter_size=64:phase_shift=10:cutoff=0.97`)
  f.push(`atrim=start=${a}:end=${b}`, "asetpts=PTS-STARTPTS")
  if (s.reverse) f.push("areverse")
  if (n > 2) f.push("pan=stereo|c0=c0|c1=c1")
  if (s.mono && n !== 1) f.push("pan=mono|c0=0.5*c0+0.5*c1")
  if (s.swap && !s.mono && n >= 2) f.push("pan=stereo|c0=c1|c1=c0")
  // no DC, nothing under the sound's own floor
  f.push(`highpass=f=${s.hp ?? 20}:poles=2`)
  if (s.lp) f.push(`lowpass=f=${s.lp}:poles=2`)
  if (s.fadeIn) f.push(`afade=t=in:st=0:d=${s.fadeIn}:curve=qsin`)
  const fade = s.fade ?? Math.min(0.01, len / 4)
  f.push(`afade=t=out:st=${Math.max(0, len - fade)}:d=${fade}:curve=qsin`)
  const chain = f.join(",")
  // the peak, measured on the cleaned cut, then the gain to −1 dBFS
  const text = stderrOf(["-i", src, "-af", `${chain},volumedetect`, "-f", "null", "-"])
  const peak = +(/max_volume: (-?[\d.]+) dB/.exec(text)?.[1] ?? NaN)
  if (!Number.isFinite(peak)) throw new Error(`${s.key}: no peak measured (${text.slice(-300)})`)
  const gain = -1 - peak
  const out = join(OUT, `${s.key}.flac`)
  // (re-chunked: a cut can leave a frame shorter than FLAC's smallest block)
  ff(["-i", src, "-af", `${chain},volume=${gain.toFixed(2)}dB,asetnsamples=n=4096:p=0`, "-ar", String(RATE), "-c:a", "flac", "-sample_fmt", "s32", "-bits_per_raw_sample", "24", out])
  return { peak, gain, channels: s.mono ? 1 : Math.min(n, 2) }
}

if (args.includes("--credits")) {
  // `--credits "<…> stems"`: only the sounds that render used (its hits.json), not every one in the manifest
  const hitsFile = only[0] && join(only[0], "hits.json")
  const used = hitsFile && existsSync(hitsFile) ? new Set(JSON.parse(readFileSync(hitsFile, "utf8")).hits.map((h) => h.sound)) : null
  const CREDITED = used ? SOUNDS.filter((s) => used.has(s.key)) : SOUNDS
  const md = [
    "# Sounds",
    "",
    "Every sound effect in the reel, where it comes from and its licence. None needs credit in the post: Sonniss's",
    "GDC bundles are royalty-free for commercial use with no attribution (no resale of the sounds as they are, no AI",
    "training), and the rest are CC0. The files themselves stay out of the repo (`public/media/sfx/`, gitignored):",
    "`node scripts/sfx.mjs` fetches and cuts them again. Written by `node scripts/sfx.mjs --credits`.",
    "",
    ...BUSES.flatMap((b) => {
      const ss = CREDITED.filter((s) => s.bus === b.id)
      if (!ss.length) return []
      // the takes of one sound (tap-1 … tap-6: one recording, several cuts) share a row
      const rows = new Map()
      for (const s of ss) {
        const id = `${s.name}\n${urlOf(s.source)}`
        if (!rows.has(id)) rows.set(id, { s, keys: [] })
        rows.get(id).keys.push(s.key)
      }
      const keysOf = (keys) => (keys.length > 2 ? `\`${keys[0]}\` … \`${keys.at(-1)}\`` : keys.map((k) => `\`${k}\``).join(", "))
      return [`## ${b.label}`, "", `${b.note[0].toUpperCase()}${b.note.slice(1)}.`, "", "| Sound | What it is | Source |", "| --- | --- | --- |", ...[...rows.values()].map(({ s, keys }) => `| ${keysOf(keys)} | ${s.name} | [${creditOf(s.source).replace(/\|/g, "/")}](${pageOf(s.source)})${s.source.kind === "sonniss" ? `: ${s.source.path.split("/").pop()}` : ""} |`), ""]
    }),
  ].join("\n")
  writeFileSync(join(ROOT, "SOUNDS.md"), md)
  console.log(`SOUNDS.md: ${CREDITED.length} sounds${used ? " (the ones that render used)" : ""}`)
  process.exit(0)
}

const todo = SOUNDS.filter((s) => (only.length ? only.includes(s.key) : again || !existsSync(join(OUT, `${s.key}.flac`))))
console.log(`${todo.length} of ${SOUNDS.length} sounds to make`)
// fetched four at a time (archive.org takes a while to pull a file out of a zip), each made as it arrives
let failed = 0
const queue = [...todo]
const worker = async () => {
  for (let s; (s = queue.shift()); ) {
    try {
      const src = await fetched(urlOf(s.source))
      const r = make(s, src)
      console.log(`  ${s.key.padEnd(18)} ${(s.cut[1] - s.cut[0]).toFixed(2).padStart(6)} s  peak ${r.peak.toFixed(1).padStart(6)} dB → −1  ${r.channels === 1 ? "mono" : "stereo"}`)
    } catch (e) {
      failed++
      rmSync(join(OUT, `${s.key}.flac`), { force: true })
      console.error(`  ${s.key}: ${e.message.split("\n")[0]}`)
    }
  }
}
await Promise.all([1, 2, 3, 4].map(worker))
if (failed) {
  console.error(`${failed} failed`)
  process.exit(1)
}
