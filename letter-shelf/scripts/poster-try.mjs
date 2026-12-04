// A few poster designs, flat, headless (CanvasKit on the CPU): .context/shots/poster-try.png
//   node scripts/poster-try.mjs
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from '../src/look/fonts.js'
import { drawPoster, posterFor, posterSize } from '../src/look/posters.js'
import { MAIL } from '../src/data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))
const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
const Skia = JsiSkApi(CK)
const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
const lib = { kit: fontKit(Skia, loaded) }
const byId = Object.fromEntries(MAIL.map((m) => [m.id, m]))
const tries = JSON.parse(process.argv[2] || 'null') || [
  ['kettle', {}],
  ['kettle', { texture: { grain: 0.6, breakup: 0.5 } }],
  ['kettle', { texture: { screen: 0.45 } }],
  ['jules', { format: 'landscape' }],
  ['hana', { margin: 'none', texture: { grain: 0.5 } }],
  ['larkspur', { font: 'oswald', texture: { breakup: 0.8, breakupScale: 1.6 } }],
]
const K = 4
const cell = 70 * K
const out = Skia.Surface.Make(cell * tries.length, cell)
const c = out.getCanvas()
c.clear(Skia.Color('#8C7A63'))
tries.forEach(([id, design], i) => {
  const mail = byId[id]
  const P = posterFor(mail, design)
  const { w, h } = posterSize(P)
  c.save()
  c.translate(i * cell + (cell - w * K) / 2, (cell - h * K) / 2)
  c.scale(K, K)
  drawPoster(Skia, lib, c, mail, 0, 0, w, h, P)
  c.restore()
})
out.flush()
mkdirSync(join(root, '../.context/shots'), { recursive: true })
writeFileSync(join(root, '../.context/shots/poster-try.png'), out.makeImageSnapshot().encodeToBytes())
console.log('ok')
