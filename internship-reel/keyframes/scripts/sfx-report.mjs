#!/usr/bin/env node
/**
 * The sound's checks, from a render's stems folder (render.mjs --sound writes hits.json there):
 * - sync: every hit placed on its picture's frame, its recording's onset measured (the first millisecond within 20 dB
 *   of its peak), so what's heard is against what's seen: late by 0 to a frame is the aim, early never
 * - flams: two hits on one cue within 20–150 ms (a doubled transient that wasn't meant)
 * - density: hits a second, scene by scene
 *   node scripts/sfx-report.mjs "<…> — SFX stems"      writes sync.txt beside hits.json
 */
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { RATE, SOUNDS } from "../src/film/sound/sounds.ts"

const ROOT = resolve(fileURLToPath(import.meta.url), "../..")
const dir = process.argv[2]
if (!dir || !existsSync(join(dir, "hits.json"))) {
  console.error("usage: node scripts/sfx-report.mjs <stems folder with hits.json>")
  process.exit(1)
}
const { hits } = JSON.parse(readFileSync(join(dir, "hits.json"), "utf8"))
const SOUND = new Map(SOUNDS.map((s) => [s.key, s]))
const FF = existsSync("/opt/homebrew/bin/ffmpeg") ? "/opt/homebrew/bin/ffmpeg" : "ffmpeg"
const FRAME = 1 / 30

/** a sound's onset (s from its cut's start): the first ms whose peak is within 20 dB of the loudest */
const onsets = new Map()
function onsetOf(key) {
  if (onsets.has(key)) return onsets.get(key)
  const r = spawnSync(FF, ["-nostdin", "-v", "error", "-i", join(ROOT, "public/media/sfx", `${key}.flac`), "-ac", "1", "-ar", String(RATE), "-f", "f32le", "-"], { maxBuffer: 512 << 20 })
  const x = new Float32Array(r.stdout.buffer, r.stdout.byteOffset, r.stdout.byteLength / 4)
  const hop = RATE / 1000
  let peak = 0
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]))
  let at = 0
  for (let i = 0; i < x.length; i++)
    if (Math.abs(x[i]) >= peak * 0.1) {
      at = Math.floor(i / hop) / 1000
      break
    }
  onsets.set(key, at)
  return at
}

const ms = (s) => `${s >= 0 ? "+" : "−"}${Math.abs(s * 1000).toFixed(0).padStart(3)} ms`
const lines = []
const say = (l = "") => lines.push(l)

// --- sync: the hits placed on their cue's frame (not swells, beds or spans placed by their middle) ---
// (a hit that starts on its cue, a swipe or a feed, is placed by its start; the rest by their hit)
const placedAt = (h) => h.at - (h.starts ? SOUND.get(h.sound).hit / (h.rate ?? 1) : 0)
const onCue = hits.filter((h) => !h.leads && h.seen !== undefined && Math.abs(placedAt(h) - Math.ceil(h.seen * 30 - 1e-6) / 30) < 1e-6)
const rows = onCue.map((h) => {
  const s = SOUND.get(h.sound)
  const heard = h.at + (onsetOf(h.sound) - s.hit) / (h.rate ?? 1)
  return { h, err: heard - h.seen }
})
const errs = rows.map((r) => r.err).sort((a, b) => a - b)
const median = errs[Math.floor(errs.length / 2)] ?? 0
const early = rows.filter((r) => r.err < -0.002)
const late = rows.filter((r) => r.err > FRAME + 0.002)
say(`SYNC: ${rows.length} hits on their picture's frame. Heard after seen: median ${ms(median)}, ${ms(errs[0] ?? 0)} … ${ms(errs[errs.length - 1] ?? 0)}`)
say(`  early (heard before it's seen): ${early.length}   later than a frame (33 ms): ${late.length}   meant to lead in (not counted): ${hits.filter((h) => h.leads).map((h) => h.id).join(", ") || "none"}`)
for (const r of [...early, ...late]) say(`  ${r.err < 0 ? "EARLY" : "LATE "} ${ms(r.err)}  ${r.h.id}  (${r.h.sound}, onset ${(onsetOf(r.h.sound) * 1000).toFixed(0)} ms, hit set at ${(SOUND.get(r.h.sound).hit * 1000).toFixed(0)} ms)`)
say()
for (const r of rows.sort((a, b) => a.h.at - b.h.at)) say(`  ${r.h.seen.toFixed(3).padStart(7)} s  ${ms(r.err)}  ${r.h.id.padEnd(34)} ${r.h.sound}`)

// --- flams: one cue's hits within 20–150 ms of each other, on the same bus ---
say()
const flams = []
const byCue = Map.groupBy(hits, (h) => h.cue)
for (const [cue, hs] of byCue)
  for (let i = 0; i < hs.length; i++)
    for (let j = i + 1; j < hs.length; j++) {
      const a = hs[i]
      const b = hs[j]
      const bus = (h) => h.bus ?? SOUND.get(h.sound).bus
      const d = Math.abs(a.at - b.at)
      if (bus(a) === bus(b) && d >= 0.02 && d <= 0.15) flams.push(`  ${cue}: ${a.sound} and ${b.sound}, ${(d * 1000).toFixed(0)} ms apart on ${bus(a)}`)
    }
say(`FLAMS (one cue's two hits 20–150 ms apart on a bus): ${flams.length}`)
for (const f of flams) say(f)

// --- density: hits a second through the film ---
say()
const SCENES = [["open", 0, 3.4], ["montage", 3.4, 14.4], ["mint", 14.4, 22.6], ["prs", 22.6, 26.4], ["watchlists", 26.4, 30.4], ["active trader", 30.4, 33.5], ["end", 33.5, 41.5]]
say("DENSITY (hits a second, the room tone aside)")
for (const [name, a, b] of SCENES) {
  const n = hits.filter((h) => h.cue !== "room" && h.at >= a && h.at < b).length
  say(`  ${name.padEnd(14)} ${String(n).padStart(3)} hits  ${(n / (b - a)).toFixed(1)} a second`)
}

writeFileSync(join(dir, "sync.txt"), lines.join("\n") + "\n")
console.log(lines.slice(0, 4).join("\n"))
console.log(`… ${join(dir, "sync.txt")}`)
