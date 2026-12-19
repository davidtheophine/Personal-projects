#!/usr/bin/env node
// Island DJ draws a fake iPhone home screen, and its home.png has the status
// bar's "9:41" baked in. In the hub the system status bar is hidden inside a
// prototype and "◀ Back" sits where the time would be (as iOS's own
// "return to app" breadcrumb replaces the time). This paints the baked time
// out of a copy of home.png, by filling each column of the text's box from
// the wallpaper just above and below it (the wallpaper there is a smooth
// gradient), and writes the hub's override:
//   patches/island-dj/files/assets/home.png
//
//   node scripts/island-dj-home.mjs   (re-run if Island DJ's home.png changes)

import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const HUB = resolve(new URL('..', import.meta.url).pathname)
const require = createRequire(resolve(HUB, 'package.json'))
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js')
const SOURCES = JSON.parse(readFileSync(resolve(HUB, 'scripts/sources.json'), 'utf8'))
const SRC = resolve(HUB, SOURCES['island-dj'], 'assets/home.png')
const OUT = resolve(HUB, 'patches/island-dj/files/assets/home.png')

const CK = await CanvasKitInit({ locateFile: (f) => require.resolve(`canvaskit-wasm/bin/full/${f}`) })
const img = CK.MakeImageFromEncoded(readFileSync(SRC))
const W = img.width()
const H = img.height()
const info = { width: W, height: H, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB }
const px = img.readPixels(0, 0, info)

// Find the white glyphs in the left ear (3x image: the ear is x < 450 px,
// the status bar y < 170 px). Glyph pixels are near-white; the wallpaper
// there is a light cyan.
const at = (x, y) => (y * W + x) * 4
let x0 = W, y0 = H, x1 = -1, y1 = -1
for (let y = 20; y < 170; y++) {
  for (let x = 20; x < 450; x++) {
    const i = at(x, y)
    if (px[i] > 245 && px[i + 1] > 245 && px[i + 2] > 245) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
    }
  }
}
if (x1 < 0) throw new Error('no baked time found in the left ear; is this the right home.png?')
console.log(`baked time at x ${x0}-${x1}, y ${y0}-${y1} px (${(x0 / 3).toFixed(1)}-${(x1 / 3).toFixed(1)} pt)`)

// Pad the box for antialiasing, then fill each column by interpolating
// between the clean rows just above and below it.
const PAD = 8
const bx0 = Math.max(0, x0 - PAD), bx1 = Math.min(W - 1, x1 + PAD)
const top = Math.max(0, y0 - PAD), bot = Math.min(H - 1, y1 + PAD)
for (let x = bx0; x <= bx1; x++) {
  const a = at(x, top), b = at(x, bot)
  for (let y = top + 1; y < bot; y++) {
    const t = (y - top) / (bot - top)
    const i = at(x, y)
    for (let c = 0; c < 4; c++) px[i + c] = Math.round(px[a + c] * (1 - t) + px[b + c] * t)
  }
}

const out = CK.MakeImage(info, px, W * 4)
writeFileSync(OUT, out.encodeToBytes(CK.ImageFormat.PNG, 100))
console.log(`wrote ${OUT}`)
