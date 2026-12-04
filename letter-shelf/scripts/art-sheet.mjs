#!/usr/bin/env node
// A contact sheet of art stamps (CPU, flat: no paper shader), to look at before anything ships:
// every pick (or the ones named) in each print and frame, its whole and two details.
//
//   node scripts/art-sheet.mjs [out.png] [--scratch] [--only id,id] [--k 6]
//   DESIGNS='[{…design}, …]' node scripts/art-sheet.mjs out.png    a list of designs instead
//   --raw      the works themselves (whole, numbered), not stamps: to look at what's been picked
//   --designs file.json   { designs: { artId: [design…] } }: a row per work of those designs
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit, textStyle } from '../src/look/fonts.js'
import { DIRECTIONS, resolve } from '../src/look/direction.js'
import { drawStamp, stampSizeFor } from '../src/look/stamps.js'
import { POSTER_STAMP } from '../src/look/looks.js'
import { addArtworks } from '../src/look/art/library.js'
import { compileArtPrint } from '../src/look/artPrint.js'
import { artTemplate } from '../src/look/posterArtworks.js'
import { PATHS, readPicks } from './lib/addArt.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const args = process.argv.slice(2)
const flag = (k) => {
  const i = args.indexOf(k)
  return i >= 0 ? args[i + 1] : null
}
const out = args.find((a) => a.endsWith('.png')) || join(root, '../.context/shots/art/sheet.png')
const K = Number(flag('--k') || 6)
const only = (flag('--only') || '').split(',').filter(Boolean)
const { picks } = readPicks(args.includes('--scratch') ? PATHS.scratchPicks : PATHS.picks)
const works = only.length ? picks.filter((p) => only.includes(p.id)) : picks
addArtworks(picks)

const ckDir = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))
const CK = await require(join(ckDir, 'canvaskit.js'))({ locateFile: (f) => join(ckDir, f) })
const Skia = JsiSkApi(CK)
const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
const art = {}
for (const p of picks) {
  const f = join(PATHS.images, `${p.id}.jpg`)
  if (existsSync(f)) art[p.id] = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(readFileSync(f))))
}
const lib = { kit: fontKit(Skia, loaded), material: null, images: {}, art, artEffect: compileArtPrint(Skia) }
const mail = { id: 'amara', from: 'Amara Osei', city: 'Toronto', address: 'amara@example.com' }

// the works themselves, numbered in a grid, each with its id under it
if (args.includes('--raw')) {
  const cols = 8
  const cw = 220
  const ch = 250
  const W = cols * cw
  const H = Math.ceil(works.length / cols) * ch
  const surf = Skia.Surface.Make(W, H)
  const c = surf.getCanvas()
  c.clear(Skia.Color('#1B1B1D'))
  works.forEach((a, i) => {
    const img = art[a.id]
    const x = (i % cols) * cw + 10
    const y = Math.floor(i / cols) * ch + 10
    if (img) {
      const k = Math.min(200 / img.width(), 200 / img.height())
      const w = img.width() * k
      const h = img.height() * k
      const p = Skia.Paint()
      p.setShader(img.makeShaderOptions(0, 0, 1, 2, Skia.Matrix().translate(x + (200 - w) / 2, y + (200 - h) / 2).scale(k, k)))
      c.drawRect(Skia.XYWHRect(x + (200 - w) / 2, y + (200 - h) / 2, w, h), p)
    }
    const para = Skia.ParagraphBuilder.Make({}, lib.kit.provider).pushStyle(textStyle(Skia, 'inter', { size: 13, weight: 500, color: '#DDDDDD' })).addText(`${i + 1}. ${a.id}  ${String(a.title).slice(0, 22)}`).pop().build()
    para.layout(210)
    para.paint(c, x, y + 206)
  })
  surf.flush()
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, surf.makeImageSnapshot().encodeToBytes())
  console.log(`${works.length} works → ${out}`)
  process.exit(0)
}

// what to print: the designs given, or for each work a spread of prints, frames and crops
let rows
const df = flag('--designs')
if (df) {
  const all = JSON.parse(readFileSync(df, 'utf8')).designs || {}
  rows = Object.entries(all)
    .filter(([id]) => !only.length || only.includes(id))
    .map(([, list]) => list)
} else if (process.env.DESIGNS) {
  // a list of designs (one row), or a list of rows
  const parsed = JSON.parse(process.env.DESIGNS)
  rows = Array.isArray(parsed[0]) ? parsed : [parsed]
}
else
  rows = works.map((a) => {
    const t = artTemplate(a)
    const det = a.details || []
    const at = (i) => (det[i] ? { cx: det[i][0], cy: det[i][1], zoom: det[i][2] } : {})
    const v = (params, more = {}) => ({ ...t, ...more, params: { ...t.params, ...params } })
    return [
      v({ process: 0, frame: 0 }),
      v({ process: 1, frame: 1 }),
      v({ process: 2, frame: 0 }),
      v({ process: 3, frame: 2 }),
      v({ process: 0, frame: 1, ...at(0) }, { format: 'portrait' }),
      v({ process: 2, frame: 1, ...at(1) }, { format: 'portrait', margin: 'none' }),
      v({ process: 2, frame: 2, plates: 1, ...at(2) }, { format: 'square', palette: { ground: '#F3EAD7', a: '#1D4FB8', b: '#EC5A28', type: '#17171A' } }),
    ]
  })

const d0 = resolve(DIRECTIONS.bond)
const dirFor = (design) => ({ ...d0, stamp: { ...d0.stamp, ...POSTER_STAMP, poster: design, rotation: 0 } })
const cell = 72
const gap = 10
const cols = Math.max(...rows.map((r) => r.length))
const W = Math.ceil((cols * (cell + gap) + gap) * K)
const H = Math.ceil((rows.length * (cell + gap) + gap) * K)
const surf = Skia.Surface.Make(W, H)
const c = surf.getCanvas()
c.clear(Skia.Color('#8C7A63'))
c.scale(K, K)
rows.forEach((row, ri) => {
  row.forEach((design, ci) => {
    const d = dirFor(design)
    const { w, h } = stampSizeFor(mail, d.stamp, d.stamp.size)
    const x = gap + ci * (cell + gap) + (cell - w) / 2
    const y = gap + ri * (cell + gap) + (cell - h) / 2
    drawStamp(Skia, lib, c, c, mail, d, x, y)
  })
})
surf.flush()
mkdirSync(dirname(out), { recursive: true })
writeFileSync(out, surf.makeImageSnapshot().encodeToBytes())
console.log(`${rows.length} rows → ${out} (${W}×${H})`)
