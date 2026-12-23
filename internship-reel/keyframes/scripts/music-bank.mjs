#!/usr/bin/env node
// The music's recordings into public/media/music/ (not in git): copied from the Placeprint film's cut files
// (they're the same CC0 recordings, cut the same way), every one bank.js lists, and the drum kit's from --drums
// <dir> when it's there. node scripts/music-bank.mjs [--from <placeprint film/sounds>] [--drums <dir>]
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { SOUNDS } from "../src/film/music/bank.js"

const ROOT = resolve(fileURLToPath(import.meta.url), "../..")
const arg = (n, d) => (process.argv.includes(`--${n}`) ? process.argv[process.argv.indexOf(`--${n}`) + 1] : d)
const FROM = resolve(arg("from", join(ROOT, "../../../ushuaia/placeprint/lab/film/sounds")))
const OUT = join(ROOT, "public/media/music")
mkdirSync(OUT, { recursive: true })
let copied = 0
const missing = []
// (the kit first, so it isn't counted missing from Placeprint's, where it never was; not the coin candidates)
const drums = arg("drums", null)
if (drums) for (const f of readdirSync(drums).filter((f) => f.endsWith(".flac") && !f.startsWith("coin"))) copyFileSync(join(drums, f), join(OUT, f)), copied++
for (const s of SOUNDS) {
  const from = join(FROM, `${s.key}.flac`)
  if (!existsSync(from)) {
    if (!existsSync(join(OUT, `${s.key}.flac`))) missing.push(s.key)
    continue
  }
  copyFileSync(from, join(OUT, `${s.key}.flac`))
  copied++
}
console.log(`${copied} recordings into public/media/music/${missing.length ? `; missing (not in ${FROM}): ${missing.join(" ")}` : ""}`)
