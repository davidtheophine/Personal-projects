// Render the look module headlessly: CanvasKit + React Native Skia's own web API (the same
// wrapper the browser studio uses), so this is the exact drawing code. Writes PNGs.
//   node scripts/look-preview.mjs [outDir] [direction ...]
// Portraits come from a local folder of p<N>.jpg files if given in PORTRAITS (optional).
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { FONTS, fontFiles, fontKit } from '../src/look/fonts.js'
import { DIRECTIONS, materialValues, resolve } from '../src/look/direction.js'
import { compileMaterial, packMaterial, withSlots } from '../src/look/material.js'
import { compilePortrait } from '../src/look/portrait.js'
import { INK_SPREAD, decalShader, recordFace, recordLetter, rasterize, layerShader, mirrorOntoBack } from '../src/look/layers.js'
import { MAIL } from '../src/data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const require = createRequire(import.meta.url)
const ckDir = join(root, 'node_modules/canvaskit-wasm/bin/full')
const CanvasKitInit = require(join(ckDir, 'canvaskit.js'))
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))

export async function makeSkia() {
  const CK = await CanvasKitInit({ locateFile: (f) => join(ckDir, f) })
  return { CK, Skia: JsiSkApi(CK) }
}

export function loadKit(Skia) {
  const loaded = fontFiles().map(([id, style, file]) => {
    const bytes = readFileSync(join(root, 'assets/fonts', file))
    const tf = Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(bytes)))
    return [id, style, tf]
  })
  return fontKit(Skia, loaded)
}

export function loadPortraits(Skia, dir) {
  const images = {}
  if (!dir) return images
  for (const m of MAIL) {
    const n = m.portrait?.match(/img=(\d+)/)?.[1]
    if (!n) continue
    const f = join(dir, `p${n}.jpg`)
    if (!existsSync(f)) continue
    images[m.id] = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(readFileSync(f))))
  }
  return images
}

/** Draw one paper piece: the material over ink + decal images, into canvas c at (x, y). */
export function drawPaper(Skia, c, effect, base, layers, w, h, o = {}) {
  const geom = Skia.Shader.MakeColor(Skia.Color([1, 1, 1, 1]))
  const u = withSlots(base, o.sheetScale ?? 1, o.sheetOffset ?? 0, o.seed ?? 0.3, o.shade ?? 1, o.tilt ?? 0)
  const empty = Skia.Shader.MakeColor(Skia.Color([0, 0, 0, 0]))
  const p = Skia.Paint()
  p.setShader(effect.makeShaderWithChildren(u, [layers.ink ?? empty, layers.decal ?? empty, geom, layers.emboss ?? empty, layers.pen ?? empty]))
  c.save()
  c.translate(o.x ?? 0, o.y ?? 0)
  if (o.scale) c.scale(o.scale, o.scale)
  c.drawRect(Skia.XYWHRect(0, 0, w, h), p)
  c.restore()
}

async function main() {
  const out = process.argv[2] || '/tmp/ls/look'
  const names = process.argv.slice(3)
  mkdirSync(out, { recursive: true })
  const { Skia } = await makeSkia()
  const kit = loadKit(Skia)
  const missing = Object.keys(FONTS).filter((id) => !kit.has(id))
  if (missing.length) console.warn('fonts missing:', missing)
  const material = compileMaterial(Skia)
  const portraitEffect = compilePortrait(Skia)
  console.log('material uniforms', material.getUniformFloatCount())
  const lib = { kit, portraitEffect, images: loadPortraits(Skia, process.env.PORTRAITS), material }
  const W = 350
  const L = 480
  const H = L / 3
  const DPR = 2
  const list = names.length ? names : Object.keys(DIRECTIONS)
  for (const name of list) {
    const dir = resolve(DIRECTIONS[name])
    const base = packMaterial(materialValues(dir))
    const mails = [MAIL[0], MAIL[3], MAIL[7]]
    const sheetW = 40 + W * 2 + 40 + W + 40
    const sheetH = 40 + (H + 24) * 3 + 40
    const surface = Skia.Surface.Make(Math.round(sheetW * DPR), Math.round(Math.max(sheetH, L + 80) * DPR))
    const c = surface.getCanvas()
    c.clear(Skia.Color('#0B0B0C'))
    c.scale(DPR, DPR)
    mails.forEach((mail, i) => {
      const face = recordFace(Skia, lib, mail, dir, W, H)
      const layers = {
        ink: layerShader(Skia, rasterize(Skia, face.ink, W, H, DPR, INK_SPREAD), DPR),
        decal: decalShader(Skia, lib, face, W, H, DPR),
      }
      drawPaper(Skia, c, material, base, layers, W, H, { x: 40, y: 40 + i * (H + 24), seed: i * 0.37 + 0.5, sheetScale: -1, sheetOffset: L })
    })
    // the open letter of the first mail
    const front = recordLetter(Skia, lib, MAIL[0], dir, W, L)
    drawPaper(Skia, c, material, base, { ink: layerShader(Skia, rasterize(Skia, front, W, L, DPR, INK_SPREAD), DPR) }, W, L, { x: 40 + W + 40, y: 40, seed: 0.0 })
    // a turned shelf card's sheen, at a few tilts, small
    const face = recordFace(Skia, lib, MAIL[0], dir, W, H)
    const layers = {
      ink: layerShader(Skia, rasterize(Skia, face.ink, W, H, DPR, INK_SPREAD), DPR),
      decal: decalShader(Skia, lib, face, W, H, DPR),
    }
    ;[-0.9, -0.4, 0.4, 0.9].forEach((tilt, i) => {
      drawPaper(Skia, c, material, base, layers, W, H, { x: 40 + W * 2 + 80, y: 40 + i * (H * 0.5 + 12), scale: 0.5, tilt, seed: 0.5, sheetScale: -1, sheetOffset: L })
    })
    void mirrorOntoBack
    surface.flush()
    const png = surface.makeImageSnapshot().encodeToBytes()
    writeFileSync(join(out, `${name}.png`), png)
    console.log('wrote', join(out, `${name}.png`))
  }
}

if (process.argv[1] && process.argv[1].endsWith('look-preview.mjs')) main().catch((e) => {
  console.error(e)
  process.exit(1)
})
