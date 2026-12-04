// Every email's letter, headless: its stationery's paper tint, its cut edge, its print and its
// pen, as PNGs in .context/shots/letters (a quick look at the layouts without a phone).
//   node scripts/letter-shots.mjs [id …] [--scale 1.5] [--crop 1100]
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from '../src/look/fonts.js'
import { DIRECTIONS } from '../src/look/direction.js'
import { BlendMode, PathOp } from '../src/look/enums.js'
import { recordLetterSheet } from '../src/look/typeset.js'
import { letterEdgePath, letterFor } from '../src/look/letterStyles.js'
import { MAIL } from '../src/data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))
const args = process.argv.slice(2)
const opt = (k, d) => (args.includes(k) ? Number(args[args.indexOf(k) + 1]) : d)
const ids = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')))
const scale = opt('--scale', 1.5)
const crop = opt('--crop', 1100)
const W = 386

const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
const Skia = JsiSkApi(CK)
const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
const lib = { kit: fontKit(Skia, loaded) }
const out = join(root, '.context/shots/letters')
mkdirSync(out, { recursive: true })
for (const mail of MAIL.filter((m) => !ids.length || ids.includes(m.id))) {
  const ls = letterFor(mail)
  const rec = recordLetterSheet(Skia, lib, mail, DIRECTIONS.bond, W, 160, { minPanels: 2, endPad: 60 })
  const H = Math.min(rec.height, crop)
  const surf = Skia.Surface.Make(Math.round((W + 24) * scale), Math.round((H + 24) * scale))
  const c = surf.getCanvas()
  c.clear(Skia.Color('#2A2A2C'))
  c.scale(scale, scale)
  c.translate(12, 12)
  c.save()
  const edge = letterEdgePath(Skia, ls.edge, W, rec.height, PathOp)
  if (edge) c.clipPath(edge, 1, true)
  const paper = Skia.Paint()
  paper.setColor(Skia.Color(ls.tintHex))
  c.drawRect(Skia.XYWHRect(0, 0, W, rec.height), paper)
  const mul = Skia.Paint()
  mul.setBlendMode(BlendMode.Multiply)
  for (const k of ['ink', 'pen']) {
    c.saveLayer(mul)
    c.drawPicture(rec[k])
    c.restore()
  }
  c.restore()
  surf.flush()
  const png = surf.makeImageSnapshot().encodeToBytes()
  writeFileSync(join(out, `${mail.id}.png`), png)
  console.log(mail.id, ls.style, `${rec.height}pt`, `content ${rec.contentEnd.toFixed(0)}`)
}
