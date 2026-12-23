#!/usr/bin/env node
// Pulls the keyframes' stills out of David's clips, at exact source times, into public/media/ (gitignored: the work
// is Wealthsimple's, and some of it is unreleased). Every still is a frame of the real recording at its own size;
// the shots crop and move it (src/private/content.ts says where). Names, card numbers and client values are blurred
// here, before a still is written, so they never reach the page.
//
// Usage: node scripts/media.mjs [key …]   (no keys: all of them)
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const HOME = os.homedir()
const DESK = path.join(HOME, "Desktop")
const RECAP = path.join(HOME, "explainers/internship-recap")
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), "../public/media")

/** The Desktop's recordings have a narrow no-break space before AM/PM: find them by a prefix */
const findDesk = (dir, prefix) => {
  const hit = readdirSync(path.join(DESK, dir)).find((f) => f.startsWith(prefix))
  if (!hit) throw new Error(`No ${prefix}… in ~/Desktop/${dir}`)
  return path.join(DESK, dir, hit)
}

const P = (f) => path.join(DESK, "Posts", f)
const R = (f) => path.join(DESK, "Prototypes", f)

/**
 * key → [file, seconds, masks?]. A mask is [x, y, w, h] in the source's pixels, blurred hard.
 * Three keys a shot: -in, -hold, -out (the Moment pill), unless a shot holds one picture.
 */
const FRAMES = {
  // 1 Shipped
  "swipe-in": [P("swipe-securities.mp4"), 2.2],
  "swipe-hold": [P("swipe-securities.mp4"), 2.8],
  "swipe-out": [P("swipe-securities.mp4"), 3.4],
  "chart-in": [P("select-charts.mp4"), 3.7],
  "chart-hold": [P("select-charts.mp4"), 6.9],
  "chart-out": [P("select-charts.mp4"), 10.1],
  "flip-in": [R("credit card flip.mov"), 0.5],
  "flip-hold": [R("credit card flip.mov"), 1.4],
  "flip-out": [R("credit card flip.mov"), 1.9],
  "sell-in": [R("swipe-to-sell.mov"), 5.9],
  "sell-hold": [R("swipe-to-sell.mov"), 6.45],
  "sell-out": [R("swipe-to-sell.mov"), 6.7],
  "film-in": [path.join(RECAP, "clips/swipe-actions.mp4"), 1.51],
  "film-hold": [path.join(RECAP, "clips/swipe-actions.mp4"), 6.73],
  "film-out": [path.join(RECAP, "clips/swipe-actions.mp4"), 10.65],
  // 3 Explored
  "laser-in": [R("laser-engraving.mov"), 1.35],
  "laser-hold": [R("laser-engraving.mov"), 2.49],
  "laser-out": [R("laser-engraving.mov"), 3.64],
  "relay-holo": [P("VIRTUAL CARD - HOLO.mov"), 3.27],
  "relay-ascii": [P("Virtual Card - ASCII.mov"), 5.07],
  "relay-parts": [P("Virtual Card - Particles.mov"), 2.27],
  "relay-dec8": [findDesk(".", "Screen Recording 2026-12-08 at 10.48.01"), 3.69],
  "trade-in": [R("Trade Button/latest trade button interaction.mov"), 30.0],
  "trade-hold": [R("Trade Button/latest trade button interaction.mov"), 31.3],
  "trade-out": [R("Trade Button/latest trade button interaction.mov"), 19.4],
  "peek-in": [R("Long-pressToPeek.MP4"), 3.5],
  "peek-hold": [R("Long-pressToPeek.MP4"), 6.5],
  "peek-out": [R("Long-pressToPeek.MP4"), 11.0],
  "glance-in": [P("Glance movement.mp4"), 0.5],
  "glance-hold": [P("Glance movement.mp4"), 2.86],
  "glance-out": [P("Glance movement.mp4"), 5.21],
  "words-in": [R("word burst when delete.mov"), 9.0],
  "words-hold": [R("word burst when delete.mov"), 9.2],
  "words-out": [R("word burst when delete.mov"), 9.8],
  "receipt-in": [R("receipt.mov"), 2.76],
  "receipt-hold": [R("receipt.mov"), 4.04],
  "receipt-out": [R("receipt.mov"), 5.32],
  // 4 Tools
  "tokens-in": [R("Token-inspector.mp4"), 8.79],
  "tokens-hold": [R("Token-inspector.mp4"), 13.03],
  "tokens-out": [R("Token-inspector.mp4"), 21.51],
  "raw-in": [R("swipe-changeAccount.mov"), 7.5],
  "raw-hold": [R("swipe-changeAccount.mov"), 11.1],
  "mock-out": [P("SwipeToChangeAccount.mp4"), 7.5],
}

/** The recap site's own pictures, copied as they are */
const PICTURES = {
  "statement-today": "img/statement-today.jpg",
  "statement-07": "img/statement-07.jpg",
  "watch-web": "img/watchlists-web.png",
  "watch-discover": "img/watchlists-mobile-discover.jpg",
  "watch-menu": "img/watchlists-mobile-menu.jpg",
  "watch-switcher": "img/watchlists-mobile-switcher.jpg",
  "at-benefits": "img/at-benefits.png",
  "at-concierge": "img/at-concierge.png",
  "at-moment": "img/at-moment.png",
  "margin-power": "img/margin-buying-power.png",
  "margin-rates": "img/margin-rates.png",
  "harness": "img/harness.png",
}

/**
 * Blurred at the source: the card's back (a name and digits), and a referral's first name in the notifications.
 * [x, y, w, h] in the source's pixels
 */
const JORDAN = [140, 1420, 190, 70]
const MASKS = {
  "flip-hold": [[250, 680, 500, 250]],
  "flip-out": [[340, 470, 190, 520]],
  "words-in": [[140, 1630, 200, 70]],
  "words-hold": [JORDAN],
  "words-out": [JORDAN],
}

const only = new Set(process.argv.slice(2))
const want = (k) => !only.size || only.has(k)
mkdirSync(OUT, { recursive: true })

let n = 0
for (const [key, [file, t, masks = MASKS[key] ?? []]] of Object.entries(FRAMES)) {
  if (!want(key)) continue
  if (!existsSync(file)) throw new Error(`Missing ${file}`)
  const to = path.join(OUT, `${key}.jpg`)
  const blur = masks
    .map(([x, y, w, h], i) => `[v${i}]split[a${i}][b${i}];[b${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=18:steps=3[m${i}];[a${i}][m${i}]overlay=${x}:${y}[v${i + 1}]`)
    .join(";")
  const graph = masks.length ? `[0:v]null[v0];${blur};[v${masks.length}]format=yuvj420p` : "format=yuvj420p"
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", "-ss", String(t), "-i", file, "-frames:v", "1", "-filter_complex", graph, "-q:v", "2", to])
  n++
}
for (const [key, rel] of Object.entries(PICTURES)) {
  if (!want(key)) continue
  copyFileSync(path.join(RECAP, rel), path.join(OUT, `${key}${path.extname(rel)}`))
  n++
}
// every still's size, for the shots' crops (src/private/, gitignored with the rest of the content)
const sizes = {}
for (const f of readdirSync(OUT).filter((f) => /\.(jpg|png)$/.test(f)).sort()) {
  const [w, h] = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(OUT, f)])
    .toString().trim().split(",").map(Number)
  sizes[f] = [w, h]
}
const PRIVATE = path.join(path.dirname(new URL(import.meta.url).pathname), "../src/private")
mkdirSync(PRIVATE, { recursive: true })
writeFileSync(path.join(PRIVATE, "media-sizes.json"), JSON.stringify(sizes, null, 1) + "\n")
console.log(`${n} stills in ${path.relative(process.cwd(), OUT) || OUT}, sizes in src/private/media-sizes.json`)
