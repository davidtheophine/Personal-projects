import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from './fonts.js'
import { POSTER_MOTIFS, POSTER_PARAMS, drawPoster, posterFor, posterSize } from './posters.js'
import { CITY_SCENES } from './posterCities.js'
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

// the poster drawn on its own, k px to the pt: its pixels, and every line of type set on it
function draw(Skia, lib, mail, design, k = 2) {
  const P = posterFor(mail, design)
  const { w, h } = posterSize(P)
  const words = []
  const spy = Object.create(Skia)
  spy.ParagraphBuilder = {
    Make: (...args) => {
      const pb = Skia.ParagraphBuilder.Make(...args)
      const add = pb.addText.bind(pb)
      pb.addText = (t) => {
        words.push(String(t))
        return add(t)
      }
      return pb
    },
  }
  const surface = Skia.Surface.Make(Math.round(w * k), Math.round(h * k))
  const c = surface.getCanvas()
  c.clear(Skia.Color([0, 0, 0, 0]))
  c.scale(k, k)
  drawPoster(spy, lib, c, mail, 0, 0, w, h, P)
  surface.flush()
  const img = surface.makeImageSnapshot()
  return { px: img.readPixels(0, 0, { width: img.width(), height: img.height(), colorType: 4, alphaType: 1 }), words }
}

const plain = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

test('the city motif: registered with its palettes and dials, and every city in the inbox drawn as itself', () => {
  const m = POSTER_MOTIFS.city
  assert.ok(m && m.label === 'City' && m.palettes.length >= 3, 'registered, three palettes or more')
  for (const [k, dl] of Object.entries(POSTER_PARAMS.city)) {
    assert.ok(dl.min <= dl.default && dl.default <= dl.max && dl.step > 0 && dl.label, `city.${k}`)
    if (dl.options) assert.equal(dl.options.length, Math.round((dl.max - dl.min) / dl.step) + 1, `city.${k}: options`)
  }
  for (const city of new Set(MAIL.map((x) => x.city))) assert.ok(CITY_SCENES.includes(plain(city)), `${city} has its own landmark`)
})

test('every city prints in every palette, tall and wide: it fills its panel, in more than one ink, the same each time, titled with its name', async () => {
  const { Skia, lib } = await setup()
  const byCity = new Map()
  for (const m of MAIL) if (!byCity.has(m.city)) byCity.set(m.city, m)
  // and a city with no landmark of its own
  byCity.set('Oslo', { id: 'oslo', city: 'Oslo', from: 'Somebody', address: 'x@y.example' })
  let i = 0
  for (const [city, mail] of byCity) {
    for (const format of ['portrait', 'landscape']) {
      const pal = POSTER_MOTIFS.city.palettes[i++ % POSTER_MOTIFS.city.palettes.length]
      const design = { motif: 'city', palette: pal, format }
      const { px, words } = draw(Skia, lib, mail, design)
      let covered = 0
      const bins = new Map()
      for (let j = 0; j < px.length; j += 4) {
        if (px[j + 3] < 250) continue
        covered++
        const bin = `${px[j] >> 5},${px[j + 1] >> 5},${px[j + 2] >> 5}`
        bins.set(bin, (bins.get(bin) || 0) + 1)
      }
      const n = px.length / 4
      assert.ok(covered > n * 0.98, `${city}/${format}: fills its panel`)
      const shares = [...bins.values()].sort((a, b) => b - a)
      assert.ok(shares.length >= 3 && shares[1] + shares[2] > n * 0.08, `${city}/${format}: a picture in more than one ink`)
      assert.ok(words.includes(city.toUpperCase()), `${city}/${format}: titled ${city.toUpperCase()} (set: ${words.join(' | ')})`)
      const again = draw(Skia, lib, mail, design)
      let diff = 0
      for (let j = 0; j < px.length; j++) if (px[j] !== again.px[j]) diff++
      assert.equal(diff, 0, `${city}/${format}: the same each time`)
    }
  }
})

test('every city dial draws at each of its options', async () => {
  const { Skia, lib } = await setup()
  const mail = MAIL.find((m) => m.city === 'Vancouver')
  for (const [k, dl] of Object.entries(POSTER_PARAMS.city)) {
    if (!dl.options) continue
    for (let o = dl.min; o <= dl.max; o += dl.step) assert.ok(draw(Skia, lib, mail, { motif: 'city', params: { [k]: o } }, 1).px, `city.${k}=${o}`)
  }
})

test('the words name the picture: Mount Fuji is named, the city only where it was posted; the halftone object is named; the cup is the cup', async () => {
  const { Skia, lib } = await setup()
  const kettle = MAIL.find((m) => m.id === 'kettle') // Vancouver
  const fuji = draw(Skia, lib, kettle, { motif: 'peak' }).words
  assert.ok(fuji.includes('MOUNT FUJI'), `Fuji named (${fuji.join(' | ')})`)
  assert.ok(fuji.includes('POSTED IN VANCOUVER'), 'posted in Vancouver')
  assert.ok(!fuji.includes('VANCOUVER'), 'Vancouver is not its title')
  // a design's own city still says where it was posted; its own caption replaces the line
  assert.ok(draw(Skia, lib, kettle, { motif: 'peak', city: 'Kyoto' }).words.includes('POSTED IN KYOTO'))
  assert.ok(draw(Skia, lib, kettle, { motif: 'peak', caption: 'Greetings' }).words.includes('GREETINGS'))
  ;['lemon', 'orange', 'moon'].forEach((name, object) => {
    const w = draw(Skia, lib, kettle, { motif: 'halftone', params: { object } }).words
    assert.ok(w.includes(name), `the halftone ${name} is named`)
    assert.ok(!w.some((t) => plain(t) === 'vancouver'), `…not with the city (${w.join(' | ')})`)
  })
  const cup = draw(Skia, lib, kettle, { motif: 'silhouette', city: 'Toronto' }).words
  assert.ok(cup.includes('THE CUP') && cup.includes('POSTED IN TORONTO') && !cup.includes('TORONTO'), `the cup keeps its name (${cup.join(' | ')})`)
})
