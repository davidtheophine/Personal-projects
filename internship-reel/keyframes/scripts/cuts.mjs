#!/usr/bin/env node
// The launch-film cuts: one 1.2–2.4 s moment of each interaction David designed and built, the phone screen alone
// (no bezel, no mockup ground, no dev-build debug strip), re-encoded all-intra (every frame a keyframe, so the player
// can seek to any frame instantly) into public/media/cuts/ (gitignored). Private things (card digits, his balances)
// are blurred here, before anything is written, and only while they show. It also writes the editor's manifest,
// src/private/cuts.json (gitignored), in montage order.
//
// Usage: node scripts/cuts.mjs [id …] [--sheets]   (--sheets: an 8 fps contact sheet per cut in /tmp/reel-cuts/)
import { execFileSync } from "node:child_process"
import { mkdirSync, writeFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const HOME = os.homedir()
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..")
const OUT = path.join(ROOT, "public/media/cuts")
const MANIFEST = path.join(ROOT, "src/private/cuts.json")
const SHEETS = "/tmp/reel-cuts"
const R = (f) => path.join(HOME, "Desktop/Prototypes", f)
const D = (f) => path.join(HOME, "Desktop", f)
const DL = (f) => path.join(HOME, "Downloads", f)
const MAX_H = 1800
const FPS = 60

// The montage, in order. Times are SOURCE seconds. `crop` is the screen in source pixels [x, y, w, h]. Masks are in
// source pixels too: `r` [x, y, w, h], `on` [[from, to] …] in source seconds (always if absent), `track` [[t, dy] …]
// moves the mask with content that slides (`floor`: never below this y), `patch` [sx, sy] copies clean ground over a dev-menu button instead of
// blurring. `corners` fills a mockup's or mirroring window's rounded corners with the screen's own ground.
// motion: the main movement (dir), where on screen it happens (at, x/y fractions) and its peak (s from the cut's start).
const CUTS = [
  {
    id: "swipe-watch", label: "Swipe to watch", file: R("Long-pressToPeek.MP4"), from: 15.1, to: 16.7, ground: "dark",
    crop: [0, 0, 1206, 2556],
    motion: { dir: "left", at: [0.8, 0.37], peak: 0.5 },
    notes: "The SMCI row slides left into a blue Watchlist panel and its star fills and pops with a sparkle burst.",
  },
  {
    id: "word-burst", label: "Words burst on delete", file: R("word burst when delete.mov"), from: 6.35, to: 8.15, ground: "light",
    crop: [0, 0, 858, 1872], corners: { r: 26, top: "fdfdfd", bottom: "fdfdfd" },
    motion: { dir: "left", at: [0.5, 0.24], peak: 0.4 },
    notes: "A notification swiped left to Delete bursts into loose letters that rain onto the pile at the bottom; a second row bursts near the end.",
  },
  {
    id: "receipt", label: "Receipt prints", file: R("receipt.mov"), from: 1.85, to: 3.75, ground: "dark",
    crop: [0, 0, 842, 1816],
    motion: { dir: "down", at: [0.5, 0.3], peak: 0.5 },
    notes: "A cream paper holdings receipt feeds down out of the slot over the dark holdings list, donut chart and totals printing in.",
  },
  {
    id: "peek", label: "Long-press to peek", file: R("Long-pressToPeek.MP4"), from: 2.55, to: 4.6, ground: "dark",
    crop: [0, 0, 1206, 2556],
    motion: { dir: "down", at: [0.5, 0.25], peak: 0.3 },
    notes: "Holding a stock row lifts a peek card (mini chart, Buy / Options / Watchlist / Alert), then the finger scrubs down so the card jumps ONDS, SMCI, NVDA, AAL, PATH.",
  },
  {
    id: "bar-select", label: "Select a holding", file: R("barChart-selection.MP4"), from: 10.35, to: 12.45, ground: "light",
    crop: [0, 0, 1206, 2370], // stops above the dev-menu button that sits over the list's bottom rows
    masks: barMasks(),
    motion: { dir: "right", at: [0.4, 0.29], peak: 0.48 },
    notes: "The highlight walks right along the allocation bar (US, Canadian, EAFE, Global factor) and the holding card under it swaps each time.",
  },
  {
    id: "laser", label: "Laser engraving", file: R("laser-engraving.mov"), from: 1.05, to: 3.25, ground: "dark",
    crop: [653, 188, 718, 1570], corners: { r: 92, top: "0a0a0a", bottom: "0a0a0a" },
    motion: { dir: "right", at: [0.22, 0.3], peak: 0.45 },
    notes: "Engrave fires a shower of laser sparks that travels left to right across the card, burning in the dove, name and digits (placeholder JOHN DOE).",
  },
  {
    id: "ascii-card", label: "Card forms from dust", file: DL("VistualCard-ascii.mp4"), from: 4.5, to: 6.1, ground: "dark",
    crop: [1290, 251, 638, 1388], corners: { r: 76, top: "000000", bottom: "000000" },
    motion: { dir: "right", at: [0.45, 0.28], peak: 0.55 },
    notes: "A bright line sweeps left to right through a field of glittering ASCII dust (the dissolved metal card) and re-forms it as the silver temporary virtual card.",
  },
  {
    id: "metal-card", label: "Living metal card", file: R("card-shader.mov"), from: 1.4, to: 3.2, ground: "dark",
    crop: [0, 0, 896, 1894], // stops above the dev-menu button by the last slider
    motion: { dir: "right", at: [0.6, 0.18], peak: 0.5 },
    notes: "The brushed-metal front relights as the phone tilts: the light pool slides right and catches the W, then drifts down toward VISA.",
  },
  {
    id: "card-flip", label: "Card flip", file: R("credit card flip.mov"), from: 1.12, to: 2.5, ground: "dark",
    crop: [0, 0, 904, 1950],
    masks: flipMasks(),
    motion: { dir: "right", at: [0.5, 0.3], peak: 0.38 },
    notes: "The credit card flips in 3D to its back (Manage card: Lock card, View PIN) and straight back to the front.",
  },
  {
    id: "gyro-wallet", label: "Pick a colour", file: R("Gyro-shop.MP4"), from: 10.1, to: 12.5, ground: "light",
    crop: [0, 0, 1206, 2556],
    masks: [
      { r: [530, 262, 146, 52] }, // "Cash back balance $33.13", his balance, in the header the whole time
      { r: [888, 2496, 156, 32], patch: [688, 2496] }, // dev-menu button: straight bottom edge of the Continue button
      { r: [888, 2526, 220, 30], patch: [668, 2526] }, // and the ground under it
    ],
    motion: { dir: "tap", at: [0.4, 0.8], peak: 0.4 },
    notes: "Tapping the swatches re-skins the 3D magnetic wallet as it tilts with the phone: black to brown, then purple.",
  },
  {
    id: "glance", label: "Numbers roll", file: R("Movement glance.mov"), from: 7.95, to: 9.5, ground: "light",
    crop: [1, 1, 444, 972], corners: { r: 14, top: "efefef", bottom: "efefef" },
    motion: { dir: "tap", at: [0.88, 0.43], peak: 0.48 },
    notes: "Switching 1Y to 10Y rewrites the Mag 7 headline: NVDA's digits roll up to +13,572% and the list re-sorts. Small source (444 px wide), kept at its own size.",
  },
  {
    id: "trade-bloom", label: "Trade blooms open", file: R("Trade Button/Trade button unfurl.mov"), from: 5.85, to: 7.65, ground: "light",
    crop: [2, 22, 786, 1624], // the mirroring window's rounded top corners and dark left hairline cut off
    masks: [{ r: [296, 0, 128, 82], patch: [428, 0] }], // dev-menu button over the status bar
    motion: { dir: "tap", at: [0.79, 0.76], peak: 0.42 },
    notes: "Tapping Trade blooms it up into a stack of Options, Sell and Buy with an X where Trade was, then folds back.",
  },
  {
    id: "swipe-account", label: "Swipe to switch account", file: D("swipe-account(dark).mov"), from: 0.95, to: 3.15, ground: "dark",
    crop: [0, 0, 908, 1912], // stops above the dev-menu button under Trade
    masks: accountMasks(),
    motion: { dir: "up", at: [0.27, 0.95], peak: 0.45 },
    notes: "On the NVIDIA page, swiping the account pill beside Trade rolls it TFSA to Non-registered to RRSP and back.",
  },
  {
    id: "swipe-up", label: "Swipe up to buy", file: R("chevron->ring swipe up to sell.mov"), from: 4.15, to: 6.25, ground: "light",
    crop: [0, 0, 862, 1834], corners: { r: 18, top: "c0c0c2", bottom: "2c2c2c" },
    motion: { dir: "up", at: [0.5, 0.8], peak: 0.55 },
    notes: "Dragging the order slab up closes the progress ring into a check; on release the sheet flies off and the slab fills the screen with Sending order.",
  },
]

// Barchart: the holding card's market value and share count look like his real TFSA. The card sits lower for each
// slice, so each state gets its own masks, and each swap gets one tall mask over both positions.
function barMasks() {
  const v = (y) => [915, y - 14, 210, 76] // a right-aligned value in the card
  return [
    { r: v(1606), on: [[10.3, 10.82]] }, { r: v(1770), on: [[10.3, 10.82]] }, // US: $137.14, 0.45
    { r: [905, 1580, 230, 440], on: [[10.82, 11.0]] },
    { r: v(1776), on: [[11.0, 11.42]] }, { r: v(1942), on: [[11.0, 11.42]] }, // Canadian
    { r: [905, 1750, 230, 320], on: [[11.42, 11.66]] },
    { r: v(1826), on: [[11.66, 12.08]] }, { r: v(1992), on: [[11.66, 12.08]] }, // EAFE
    { r: [905, 1800, 230, 560], on: [[12.08, 12.3]] },
    { r: v(2116), on: [[12.3, 12.5]] }, { r: v(2284), on: [[12.3, 12.5]] }, // Global factor
  ]
}

// Card flip: the card's last four (8183) while the back shows, and his real-looking balances on the front, which
// slide down and fade as the card turns over and spring back up as it returns (offsets measured frame by frame).
// The account pill's balance line ($0.00 / $0.02 / $2.02 CAD) rolls with the names: each entry is the band it
// covers in one stretch of frames, [y, h, from, to] in source px and seconds, measured on each source frame (it's variable rate, so by pts)
// from the brightness of the pill's left half (short rows with nothing right of x 250 are the balance).
function accountMasks() {
  const bands = [
    [1858, 43, 0.942, 1.308], [1846, 42, 1.308, 1.325], [1822, 53, 1.325, 1.358], [1805, 50, 1.358, 1.425],
    [1882, 25, 1.358, 1.408], [1857, 51, 1.458, 2.092], [1851, 43, 2.092, 2.108], [1823, 42, 2.125, 2.142],
    [1806, 32, 2.142, 2.158], [1881, 28, 2.158, 2.175], [1825, 42, 2.175, 2.192], [1856, 53, 2.192, 2.408],
    [1855, 44, 2.408, 2.842], [1808, 41, 2.858, 2.875], [1885, 17, 2.858, 2.875], [1838, 52, 2.875, 2.908],
    [1861, 48, 2.908, 2.958], [1804, 36, 2.975, 2.992], [1823, 52, 3.008, 3.058], [1843, 45, 3.058, 3.092],
    [1856, 53, 3.092, 3.158],
  ]
  return bands.map(([y, h, a, b]) => ({ r: [36, y, 200, h], on: [[a, b]] }))
}

function flipMasks() {
  const slide = [
    [1.133, 0], [1.167, 63], [1.2, 136], [1.233, 199], [1.267, 253], [1.283, 289], [1.3, 311], [1.317, 332], [1.333, 351],
    [1.35, 369], [1.367, 385], [1.383, 401], [1.4, 415], [1.42, 431], [1.45, 450], [1.5, 470],
    [1.74, 450], [1.78, 430], [1.82, 385], [1.867, 329], [1.883, 305], [1.9, 283], [1.917, 263], [1.933, 244], [1.95, 227],
    [1.967, 211], [1.983, 196], [2.0, 182], [2.033, 146], [2.067, 125], [2.1, 116], [2.133, 92], [2.167, 79], [2.2, 68],
    [2.233, 58], [2.267, 50], [2.3, 42], [2.333, 37], [2.367, 31], [2.4, 27], [2.467, 20], [2.533, 15], [2.6, 11],
  ]
  const front = [[1.0, 1.5], [1.74, 2.6]] // the faded balances stay readable longer than they look: mask the whole slide
  return [
    { r: [50, 950, 300, 165], on: front, track: slide, sigma: 22 }, // Total balance, $ available
    { r: [495, 950, 250, 165], on: front, track: slide, sigma: 22 }, // Cash back, $ this month
    { r: [50, 1335, 270, 110], on: [[1.0, 1.4], [1.8, 2.6]], track: slide, floor: 1770, sigma: 22 }, // July statement: it slides behind the tab bar, so stop above it
    { r: [240, 690, 480, 190], on: [[1.29, 1.5], [1.76, 1.98]] }, // the back's text line while the card turns
    { r: [296, 756, 100, 60], on: [[1.5, 1.76]] }, // •••• 8183 while the back rests
  ]
}

const only = new Set(process.argv.slice(2).filter((a) => !a.startsWith("--")))
const sheets = process.argv.includes("--sheets")
const run = (args) => execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] })
const f3 = (n) => Number(n.toFixed(3))

// piecewise-linear value of keyframes [[t, v] …] at the filter's t (clip seconds), held flat outside them
function lerp(keys, from) {
  const k = keys.map(([t, v]) => [f3(t - from), v])
  const parts = [`lt(t,${k[0][0]})*${k[0][1]}`, `gte(t,${k.at(-1)[0]})*${k.at(-1)[1]}`]
  for (let i = 0; i < k.length - 1; i++) {
    const [a, va] = k[i], [b, vb] = k[i + 1]
    parts.push(`gte(t,${a})*lt(t,${b})*(${va}+${vb - va}*(t-${a})/${f3(b - a)})`)
  }
  return parts.join("+")
}

function graph(c) {
  const steps = []
  let cur = "0:v", n = 0
  for (const m of c.masks ?? []) {
    const [x, y, w, h] = m.r
    const Y = m.track ? (m.floor ? `'min(${y}+${lerp(m.track, c.from)},${m.floor - h})'` : `'${y}+${lerp(m.track, c.from)}'`) : `${y}`
    const on = m.on ? `:enable='${m.on.map(([a, b]) => `between(t,${f3(a - c.from)},${f3(b - c.from)})`).join("+")}'` : ""
    const [a, b, p, o] = [`a${n}`, `b${n}`, `p${n}`, `v${n}`]
    n++
    steps.push(`[${cur}]split[${a}][${b}]`)
    if (m.patch) steps.push(`[${b}]crop=${w}:${h}:${m.patch[0]}:${m.patch[1]}[${p}]`)
    else steps.push(`[${b}]crop=w=${w}:h=${h}:x=${x}:y=${Y},gblur=sigma=${m.sigma ?? 18}:steps=3[${p}]`)
    steps.push(`[${a}][${p}]overlay=x=${x}:y=${Y}${on}[${o}]`)
    cur = o
  }
  const [cx, cy, cw, ch] = c.crop
  steps.push(`[${cur}]crop=${cw}:${ch}:${cx}:${cy}[s]`)
  cur = "s"
  if (c.corners) {
    // a still mask, made once and looped: the ground colour outside a rounded rect of radius r (1 px antialias)
    const { r, top, bottom } = c.corners
    const hex = (s, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)
    const ch3 = (i) => `if(lt(Y,H/2),${hex(top, i)},${hex(bottom, i)})`
    const d = `hypot(max(max(0,${r}-X-0.5),max(0,X+0.5-W+${r})),max(max(0,${r}-Y-0.5),max(0,Y+0.5-H+${r})))`
    steps.push(`color=c=black:s=${cw}x${ch}:r=${FPS}:d=1,format=rgba,geq=r='${ch3(0)}':g='${ch3(1)}':b='${ch3(2)}':a='255*clip(${d}-${r}+0.5,0,1)',trim=end_frame=1,loop=loop=-1:size=1[k]`)
    steps.push(`[${cur}][k]overlay=shortest=1[sk]`)
    cur = "sk"
  }
  const [W, H] = size(c)
  const scale = H < ch ? `scale=${W}:${H}:flags=lanczos,` : ""
  steps.push(`[${cur}]${scale}fps=${FPS},setsar=1,format=yuv420p[out]`)
  return steps.join(";")
}

function size(c) {
  const [, , w, h] = c.crop
  if (h <= MAX_H) return [w - (w % 2), h - (h % 2)]
  const W = Math.round((w * MAX_H) / h / 2) * 2
  return [W, MAX_H]
}

mkdirSync(OUT, { recursive: true })
if (sheets) mkdirSync(SHEETS, { recursive: true })
for (const c of CUTS) {
  if (only.size && !only.has(c.id)) continue
  const out = path.join(OUT, `${c.id}.mp4`)
  run([
    "-ss", String(c.from), "-to", String(c.to), "-i", c.file, "-an", "-sn", "-dn", "-map_metadata", "-1",
    "-filter_complex", graph(c), "-map", "[out]",
    "-c:v", "libx264", "-g", "1", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
    "-movflags", "+faststart", out,
  ])
  if (sheets) {
    const n = Math.ceil((c.to - c.from) * 8)
    run(["-i", out, "-vf", `fps=8,scale=180:-2,tile=8x${Math.ceil(n / 8)}:padding=4:margin=4:color=0xff00ff`, "-frames:v", "1", "-q:v", "3", path.join(SHEETS, `${c.id}.jpg`)])
  }
  console.log(c.id, size(c).join("×"), `${f3(c.to - c.from)} s`)
}

// the editor's manifest, in montage order
const manifest = CUTS.map((c) => {
  const [w, h] = size(c)
  return { id: c.id, label: c.label, file: c.file, from: c.from, to: c.to, w, h, ground: c.ground, motion: c.motion, notes: c.notes, src: `/media/cuts/${c.id}.mp4` }
})
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n")
console.log(`wrote ${path.relative(ROOT, MANIFEST)} (${manifest.length} cuts)`)
