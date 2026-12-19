#!/usr/bin/env node
// The type palette, self-hosted from Google Fonts (every family is OFL and in Figma's own font list): fetches the
// latin woff2 files into public/fonts/ and writes public/fonts/fonts.css. Run once; the files are committed.
// Usage: node tools/fonts.mjs
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const OUT = path.join(ROOT, "public/fonts")
const FAMILIES = [
  "Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900",
  "Geist:wght@100..900",
  "Geist+Mono:wght@100..900",
  "Instrument+Sans:ital,wdth,wght@0,75..100,400..700;1,75..100,400..700",
  "Instrument+Serif:ital@0;1",
  "Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800",
  "Funnel+Display:wght@300..800",
  "Archivo:ital,wdth,wght@0,62..125,100..900;1,62..125,100..900",
  "Newsreader:ital,opsz,wght@0,6..72,200..800;1,6..72,200..800",
  "IBM+Plex+Mono:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400",
  "Fragment+Mono:ital@0;1",
  "Figtree:ital,wght@0,300..900;1,300..900",
  "Doto:wght@100..900",
]
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
fs.mkdirSync(OUT, { recursive: true })
let css = "/* Self-hosted from Google Fonts by tools/fonts.mjs (latin subsets). All OFL. */\n"
for (const fam of FAMILIES) {
  const res = await fetch(`https://fonts.googleapis.com/css2?family=${fam}&display=swap`, { headers: { "user-agent": UA } })
  if (!res.ok) throw new Error(`${fam}: ${res.status}`)
  const text = await res.text()
  // keep the latin blocks only: each @font-face is preceded by a /* subset */ comment
  const blocks = text.split(/\/\*\s*([a-z-]+)\s*\*\//).slice(1)
  for (let i = 0; i < blocks.length; i += 2) {
    if (blocks[i] !== "latin") continue
    let block = blocks[i + 1].trim()
    const url = block.match(/url\((https:[^)]+)\)/)[1]
    const name = `${fam.split(":")[0].replace(/\+/g, "-").toLowerCase()}-${path.basename(new URL(url).pathname)}`
    const file = path.join(OUT, name)
    if (!fs.existsSync(file)) fs.writeFileSync(file, Buffer.from(await (await fetch(url)).arrayBuffer()))
    css += block.replace(url, `./${name}`) + "\n"
  }
  console.log("ok", fam.split(":")[0])
}
fs.writeFileSync(path.join(OUT, "fonts.css"), css)
console.log(`${fs.readdirSync(OUT).length - 1} files in public/fonts`)
