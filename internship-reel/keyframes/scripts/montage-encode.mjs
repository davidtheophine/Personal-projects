#!/usr/bin/env node
// Two of the montage's cuts with a better window than scripts/cuts.mjs gives them, written beside them under new names
// (public/media/cuts/, gitignored; the originals are left alone). Same crop, masks and size as cuts.mjs, encoded
// all-intra so every frame seeks instantly.
//   swipe-watch-swipe: the SMCI row's swipe itself (cuts.mjs starts after it), then the star filling and popping.
//   gyro-wallet-green: purple, then the tap on Green (cuts.mjs's window is mostly the brown wallet).
//   swipe-up-sell: the order sheet's committing swipe up and Sending order, from the recording without the debug
//     toggles (swipe-up.mp4's sheet shows Progress ring / Review phase / Fail on commit the whole time).
//   trade-bloom-nvda: Trade blooming on the real NVIDIA page (the take without the harness's tabs, notes, toggle and
//     Scrub panel); its dev-menu hat over the status bar filled with the page's grey, its build strip cropped off.
//   metal-card-clean: cuts.mjs's metal-card window with the shader's slider panel (and the tuning hint) filled with
//     the screen's own black.
//   word-burst-late: the last delete of the recording (the July statement row bursting), where no row names anyone
//     (the window cuts.mjs gives it shows a referral row with a name as the list collapses).
//   swipe-up-sell-long: the order sheet scrolled back to its top, swiped up, Sending order: 1.5 s, ending before the
//     call page slides in.
//   laser-clean: cuts.mjs's laser window without the desktop cursor resting on the Engrave button's bolt.
//   laser-clean3: the same, and without the one frame (24) of the mirroring tool's click ring: it repeats frame 23.
// `hold` [[n, m] …]: frame n (of the window, from 0) replaced by frame m (freezeframes counts one later, so n−1, m−1).
// Masks: `r` [x, y, w, h] in source px, blurred; with `patch` [sx, sy] a clean copy from there; with `fill` (hex) a
// solid box of the screen's own colour; with `rebuild` { still, under, ink } what's under a cursor drawn again: the
// ink (an icon's strokes) taken from a clean frame at `still` s by its difference to the ground at `under` [sx, sy]
// (a flat part of the same button, same rows), laid over the live ground copied from `under`, so the button's
// changing colour (pressed, then dimmed) and passing sparks carry on under it.
// Usage: node scripts/montage-encode.mjs
import { execFileSync } from "node:child_process"
import { existsSync, readdirSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..")
const OUT = path.join(ROOT, "public/media/cuts")
const P = (f) => path.join(os.homedir(), "Desktop/Prototypes", f)
/** a file by the start of its name (screen recordings' names hold a narrow no-break space before AM/PM) */
const PS = (dir, start) => path.join(P(dir), readdirSync(P(dir)).find((f) => f.startsWith(start)))
const CUTS = [
  { id: "swipe-watch-swipe", file: P("Long-pressToPeek.MP4"), from: 14.7, to: 16.3, crop: [0, 0, 1206, 2556], size: [850, 1800], masks: [] },
  {
    id: "gyro-wallet-green", file: P("Gyro-shop.MP4"), from: 13.8, to: 15.5, crop: [0, 0, 1206, 2556], size: [850, 1800],
    masks: [
      { r: [530, 262, 146, 52] }, // his cash back balance in the header
      { r: [888, 2496, 156, 32], patch: [688, 2496] }, // dev-menu button: the Continue button's straight bottom edge over it
      { r: [888, 2526, 220, 30], patch: [668, 2526] }, // and the ground under it
    ],
  },
  // the screen fills the recording (no mockup corners, no dev-menu button); the window ends before the order page,
  // whose account pill shows a balance
  { id: "swipe-up-sell", file: P("swipe-to-sell.mov"), from: 5.95, to: 7.08, crop: [0, 0, 902, 1980], size: [820, 1800], masks: [] },
  { id: "swipe-up-sell-long", file: P("swipe-to-sell.mov"), from: 5.45, to: 6.95, crop: [0, 0, 902, 1980], size: [820, 1800], masks: [] },
  {
    id: "trade-bloom-nvda", file: PS("Trade Button", "Screen Recording 2026-09-29"), from: 0.6, to: 2.4, crop: [0, 0, 836, 1820], size: [826, 1800],
    masks: [{ r: [166, 0, 140, 106], fill: "f3f3f3" }], // the dev-menu hat over the status bar (the build strip is below the crop)
  },
  {
    id: "metal-card-clean", file: P("card-shader.mov"), from: 1.4, to: 3.2, crop: [0, 0, 896, 1894], size: [852, 1800],
    masks: [{ r: [0, 836, 896, 1058], fill: "000000" }], // the hint and the slider panel under the card
  },
  {
    id: "laser-clean", file: P("laser-engraving.mov"), from: 1.05, to: 3.25, crop: [653, 188, 718, 1570], size: [718, 1570],
    masks: [{ r: [939, 876, 40, 52], rebuild: { still: 0.05, under: [887, 876], ink: "0c0c0c" } }], // the cursor on the bolt
  },
  {
    id: "laser-clean3", file: P("laser-engraving.mov"), from: 1.05, to: 3.25, crop: [653, 188, 718, 1570], size: [718, 1570],
    masks: [{ r: [939, 876, 40, 52], rebuild: { still: 0.05, under: [887, 876], ink: "0c0c0c" } }],
    hold: [[24, 23]], // the click ring
  },
  { id: "word-burst-late", file: P("word burst when delete.mov"), from: 21.6, to: 22.9, crop: [0, 0, 858, 1872], size: [826, 1800], masks: [] },
]
for (const c of CUTS) {
  const steps = []
  let cur = "0:v"
  c.masks.forEach((m, n) => {
    const [x, y, w, h] = m.r
    if (m.fill) {
      steps.push(`[${cur}]drawbox=x=${x}:y=${y}:w=${w}:h=${h}:color=0x${m.fill}:t=fill[v${n}]`)
      cur = `v${n}`
      return
    }
    if (m.rebuild) {
      const { under: [ux, uy], ink } = m.rebuild
      // input 1 is the clean still: alpha = how much darker than its ground each pixel is
      steps.push(`[1:v]trim=end_frame=1,format=gray,split[s${n}][g${n}]`)
      steps.push(`[s${n}]crop=${w}:${h}:${x}:${y}[sc${n}]`)
      steps.push(`[g${n}]crop=${w}:${h}:${ux}:${uy}[sg${n}]`)
      steps.push(`[sc${n}][sg${n}]blend=all_expr='clip((B-A)*255/max(B-${parseInt(ink.slice(0, 2), 16)},1),0,255)',loop=loop=-1:size=1[al${n}]`)
      steps.push(`color=c=0x${ink}:s=${w}x${h}:r=60,format=rgba[ink${n}]`)
      steps.push(`[ink${n}][al${n}]alphamerge[icon${n}]`)
      steps.push(`[${cur}]split[a${n}][b${n}]`)
      steps.push(`[b${n}]crop=${w}:${h}:${ux}:${uy}[u${n}]`)
      steps.push(`[u${n}][icon${n}]overlay=0:0:shortest=1[p${n}]`)
      steps.push(`[a${n}][p${n}]overlay=x=${x}:y=${y}[v${n}]`)
      cur = `v${n}`
      return
    }
    steps.push(`[${cur}]split[a${n}][b${n}]`)
    steps.push(m.patch ? `[b${n}]crop=${w}:${h}:${m.patch[0]}:${m.patch[1]}[p${n}]` : `[b${n}]crop=${w}:${h}:${x}:${y},gblur=sigma=18:steps=3[p${n}]`)
    steps.push(`[a${n}][p${n}]overlay=x=${x}:y=${y}[v${n}]`)
    cur = `v${n}`
  })
  for (const [k, [n, m]] of (c.hold ?? []).entries()) {
    steps.push(`[${cur}]split[h${k}a][h${k}b]`, `[h${k}a][h${k}b]freezeframes=first=${n - 1}:last=${n - 1}:replace=${m - 1}[h${k}]`)
    cur = `h${k}`
  }
  const [cx, cy, cw, ch] = c.crop
  steps.push(`[${cur}]crop=${cw}:${ch}:${cx}:${cy},scale=${c.size[0]}:${c.size[1]}:flags=lanczos,fps=60,setsar=1,format=yuv420p[out]`)
  const out = path.join(OUT, `${c.id}.mp4`)
  if (existsSync(out)) {
    console.log(c.id, "already there")
    continue
  }
  const still = c.masks.find((m) => m.rebuild)?.rebuild.still
  const stillIn = still !== undefined ? ["-ss", String(still), "-t", "0.1", "-i", c.file] : []
  execFileSync("ffmpeg", ["-nostdin", "-v", "error", "-n", "-ss", String(c.from), "-to", String(c.to), "-i", c.file, ...stillIn, "-an", "-sn", "-dn", "-map_metadata", "-1",
    "-filter_complex", steps.join(";"), "-map", "[out]", "-c:v", "libx264", "-g", "1", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out], { stdio: "inherit" })
  console.log(c.id, `${c.to - c.from} s`)
}
