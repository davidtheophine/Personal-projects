import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from './fonts.js'
import { POSTER_MOTIFS, POSTER_PARAMS, drawPoster, posterFor, posterSize } from './posters.js'
import { MORE_MOTIFS } from './posterMotifs.js'
import { MAIL } from '../data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))

let env = null
async function setup() {
  if (env) return env
  const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
  const Skia = JsiSkApi(CK)
  const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
  env = { Skia, lib: { kit: fontKit(Skia, loaded) } }
  return env
}

// the poster drawn on its own, k px to the pt: its pixels
function pixels(Skia, lib, mail, design, k = 2) {
  const P = posterFor(mail, design)
  const { w, h } = posterSize(P)
  const surface = Skia.Surface.Make(Math.round(w * k), Math.round(h * k))
  const c = surface.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  c.scale(k, k)
  drawPoster(Skia, lib, c, mail, 0, 0, w, h, P)
  surface.flush()
  const img = surface.makeImageSnapshot()
  return img.readPixels(0, 0, { width: img.width(), height: img.height(), colorType: 4, alphaType: 1 })
}

const NEW = ['plant', 'shadow', 'dotgrid', 'halftone', 'silhouette', 'papercut']

test('the new motifs are registered with their palettes and dials, every dial in its own range', () => {
  for (const key of NEW) {
    assert.ok(MORE_MOTIFS[key], `${key} exported`)
    assert.ok(POSTER_MOTIFS[key] && POSTER_MOTIFS[key].palettes.length >= 2, `${key}: registered, two palettes or more`)
    const params = POSTER_PARAMS[key]
    assert.ok(params && Object.keys(params).length >= 3, `${key}: its dials`)
    for (const [k, dl] of Object.entries(params)) {
      assert.ok(dl.min <= dl.default && dl.default <= dl.max && dl.step > 0 && dl.label, `${key}.${k}: ${JSON.stringify(dl)}`)
      // a choice: one label per value
      if (dl.options) assert.equal(dl.options.length, Math.round((dl.max - dl.min) / dl.step) + 1, `${key}.${k}: options`)
    }
  }
})

test('every new motif prints in every palette, tall and wide: it fills its panel, in more than one ink, the same each time', async () => {
  const { Skia, lib } = await setup()
  const mails = MAIL.filter((m) => ['amara', 'loop', 'hana', 'commonroom'].includes(m.id))
  NEW.forEach((key, ki) => {
    POSTER_MOTIFS[key].palettes.forEach((pal, pi) => {
      for (const format of ['portrait', 'landscape']) {
        const mail = mails[(ki + pi) % mails.length]
        const design = { motif: key, palette: posterFor(mail, { motif: key }).palette, format }
        // the palette as the lab would set it: its inks by role
        design.palette = Object.fromEntries(['ground', 'a', 'b', 'type'].map((r) => [r, /^#/.test(pal[r]) ? pal[r] : posterFor(mail, { motif: key }).palette[r]]))
        const px = pixels(Skia, lib, mail, design)
        assert.ok(px, `${key}/${pi}/${format}: drew`)
        let covered = 0
        const bins = new Map()
        for (let i = 0; i < px.length; i += 4) {
          if (px[i + 3] < 250) continue
          covered++
          const bin = `${px[i] >> 5},${px[i + 1] >> 5},${px[i + 2] >> 5}`
          bins.set(bin, (bins.get(bin) || 0) + 1)
        }
        const n = px.length / 4
        assert.ok(covered > n * 0.98, `${key}/${pi}/${format}: fills its panel (${((100 * covered) / n).toFixed(1)}%)`)
        // not one flat colour: a second colour covers a fair share
        const shares = [...bins.values()].sort((a, b) => b - a)
        assert.ok(shares.length >= 2 && shares[1] + (shares[2] || 0) > n * 0.04, `${key}/${pi}/${format}: one colour only`)
        // seeded: drawn again, the same
        const again = pixels(Skia, lib, mail, design)
        let diff = 0
        for (let i = 0; i < px.length; i++) if (px[i] !== again[i]) diff++
        assert.equal(diff, 0, `${key}/${pi}/${format}: the same each time`)
      }
    })
  })
})

test('every choice dial draws at each of its options', async () => {
  const { Skia, lib } = await setup()
  const mail = MAIL[0]
  for (const key of NEW) {
    for (const [k, dl] of Object.entries(POSTER_PARAMS[key])) {
      if (!dl.options) continue
      for (let o = dl.min; o <= dl.max; o += dl.step) assert.ok(pixels(Skia, lib, mail, { motif: key, params: { [k]: o } }, 1), `${key}.${k}=${o}`)
    }
  }
})
