import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseLink, rightsOf, shortName } from '../../../scripts/lib/museums.mjs'
import { senderFor } from './places.js'
import { analyseArt, clampCrop, formatFor, windowOf } from './analyse.js'
import { addArtworks, artwork, creditLine } from './library.js'
import { ART_SKSL, ART_UNIFORMS, compileArtPrint, packArtPrint } from '../artPrint.js'
import { fontFiles, fontKit } from '../fonts.js'
import { drawPoster, posterFor, posterSize, POSTER_MOTIFS } from '../posters.js'
import { BACKINGS, TEXT_MODES, artTemplate, fitLines, ownPalette, stampWords } from '../posterArtworks.js'
import { type } from '../posterKit.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))

test('links from each museum are read, a note after one kept; anything else is no museum', () => {
  const cases = [
    ['https://www.metmuseum.org/art/collection/search/56940', 'met', '56940'],
    ['https://www.artic.edu/artworks/4378/arai-from-the-series — just the boats', 'aic', '4378'],
    ['https://www.clevelandart.org/art/1959.15', 'cma', '1959.15'],
    ['https://www.clevelandart.org/art/1930.189?foo=1', 'cma', '1930.189'],
    ['https://open.smk.dk/en/artwork/image/KMSr171?q=matisse&page=0', 'smk', 'KMSr171'],
    ['https://open.smk.dk/artwork/image/KKS1976-727', 'smk', 'KKS1976-727'],
    ['https://www.rijksmuseum.nl/en/collection/object/Orchids--059358c60ce3df13230bdaf597a5a55f', 'rijks', 'page:https://www.rijksmuseum.nl/en/collection/object/Orchids--059358c60ce3df13230bdaf597a5a55f'],
    ['https://www.rijksmuseum.nl/en/collection/RP-P-1914-4750', 'rijks', 'num:RP-P-1914-4750'],
    ['https://id.rijksmuseum.nl/200314785', 'rijks', 'id:200314785'],
  ]
  for (const [text, museum, key] of cases) {
    const r = parseLink(text)
    assert.equal(r.museum, museum, text)
    assert.equal(r.key, key, text)
  }
  assert.equal(parseLink('https://www.artic.edu/artworks/4378/arai — just the boats').note, 'just the boats')
  assert.equal(parseLink('https://example.com/painting/12').museum, null)
  assert.equal(parseLink('no link here'), null)
})

test('the rights rule: public domain by the museum, made by 1930, its artist dead by 1955', () => {
  const ok = { pd: true, year: 1857, died: 1858, image: 'x', museum: 'The Met' }
  assert.equal(rightsOf(ok).ok, true)
  assert.equal(rightsOf({ ...ok, pd: false }).ok, false)
  assert.match(rightsOf({ ...ok, year: 1935, date: '1935' }).reason, /after 1930/)
  assert.match(rightsOf({ ...ok, year: 1925, died: 1971 }).reason, /died in 1971/)
  assert.equal(rightsOf({ ...ok, year: 1925, died: 1955 }).ok, true)
  assert.equal(rightsOf({ ...ok, died: null }).ok, true, 'an unknown maker is fine')
  assert.equal(rightsOf({ ...ok, year: null }).ok, false, 'no date: can’t be shown old enough')
  assert.equal(rightsOf({ ...ok, image: null }).ok, false)
})

test('an artist’s short name: the art name for Japanese printmakers, surnames (van kept) elsewhere', () => {
  assert.equal(shortName('Utagawa Hiroshige'), 'Hiroshige')
  assert.equal(shortName('Theo van Hoytema'), 'Van Hoytema')
  assert.equal(shortName('Henri Matisse'), 'Matisse')
  assert.equal(shortName(''), 'Unknown')
  // a stamp's small print: who and when, as an art stamp credits it
  assert.equal(creditLine({ artist: 'Utagawa Hiroshige', date: 'ca. 1843–47', year: 1847 }), 'Hiroshige · 1843')
  assert.equal(creditLine({ artist: 'Lucas Cranach the Elder', date: '1540' }), 'Cranach · 1540')
  assert.equal(creditLine({ artist: 'Cypriot', date: 'ca. 725–675 BCE', year: -675 }), 'Cypriot · 725 BCE')
  assert.equal(creditLine({ artist: 'Medici Porcelain Manufactory', date: 'ca. 1575–87' }), 'Medici · 1575')
  assert.equal(creditLine({ artist: 'Anonymous, French, 16th century', date: 'ca. 1560–80' }), '1560')
  assert.equal(creditLine({ artist: 'Yashima Gakutei', date: '19th century', year: 1899 }), 'Gakutei · 19th c.')
  assert.equal(creditLine({ artist: 'Policoro Painter', date: 'c. 400 BCE' }), 'Policoro Painter · 400 BCE')
})

// a synthetic work: warm paper, a navy band across the foot, a red patch top right
function synthetic(w = 120, h = 90) {
  const px = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      let c = [242, 230, 208]
      if (y > h * 0.78) c = [28, 40, 92]
      if (x > w * 0.72 && x < w * 0.92 && y > h * 0.1 && y < h * 0.35) c = (x + y) % 3 ? [214, 38, 49] : [250, 200, 60]
      px.set([...c, 255], i)
    }
  }
  return { px, w, h }
}

test('reading a work: its paper, its colours (the small red among them), and details where it’s busiest', () => {
  const { px, w, h } = synthetic()
  const a = analyseArt(px, w, h)
  const b = analyseArt(px, w, h)
  assert.deepEqual(a, b, 'the same every time')
  // as many colours as it has, up to five (this one has four)
  assert.ok(a.palette.length >= 3 && a.palette.length <= 5, `${a.palette.length} colours`)
  const near = (hex, rgb, tol) => {
    const n = parseInt(hex.slice(1), 16)
    return Math.abs(((n >> 16) & 255) - rgb[0]) < tol && Math.abs(((n >> 8) & 255) - rgb[1]) < tol && Math.abs((n & 255) - rgb[2]) < tol
  }
  assert.ok(near(a.paper, [242, 230, 208], 12), `paper ${a.paper}`)
  assert.ok(a.palette.some((p) => near(p.hex, [214, 38, 49], 60)), `a red among ${a.palette.map((p) => p.hex)}`)
  assert.ok(a.details.length >= 3)
  // the closest detail looks at the red patch (top right)
  const close = a.details.filter((d) => d[2] === 3)[0]
  assert.ok(close && close[0] > 0.6 && close[1] < 0.5, `close detail ${close}`)
  assert.equal(a.grid.lum.length, 24 * 24)
})

test('a crop never shows past the work’s edges, at any zoom', () => {
  for (const ia of [0.35, 0.8, 1, 1.4, 2.5]) {
    for (const z of [1, 1.6, 3, 4]) {
      for (const [cx, cy] of [[0, 0], [1, 1], [0.5, 0.5], [0.95, 0.02]]) {
        const [x, y] = clampCrop(cx, cy, ia, 50 / 62, z)
        const { w, h } = windowOf(ia, 50 / 62, z)
        assert.ok(x - w / 2 >= -1e-9 && x + w / 2 <= 1 + 1e-9 && y - h / 2 >= -1e-9 && y + h / 2 <= 1 + 1e-9, `${ia} ${z} ${cx},${cy}`)
      }
    }
  }
  assert.equal(formatFor(1.37), 'landscape')
  assert.equal(formatFor(0.35), 'tall')
  assert.equal(formatFor(1.02), 'square')
})

test('the art print compiles, its packer fills exactly its uniforms, and it has no reversed smoothstep', async () => {
  const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
  const errors = []
  const fx = CK.RuntimeEffect.Make(ART_SKSL, (e) => errors.push(e))
  assert.ok(fx, errors.join('\n'))
  const u = packArtPrint({ mode: 2, paper: [1, 1, 1], shift: [0.3, -0.2] })
  assert.equal(fx.getUniformFloatCount(), u.length)
  assert.equal(u.length, ART_UNIFORMS.reduce((s, [, k]) => s + k, 0))
  for (const [, a, b] of ART_SKSL.matchAll(/smoothstep\(\s*([^,]+?)\s*,\s*([^,]+?)\s*,/g)) {
    assert.ok(!(b === '0.0' && a !== '0.0'), `smoothstep(${a}, ${b}, …)`)
    assert.ok(!b.startsWith(`${a} -`) && !a.startsWith(`${b} +`), `smoothstep(${a}, ${b}, …)`)
  }
})

// --- the motif ---------------------------------------------------------------------------------
let env = null
async function setup() {
  if (env) return env
  const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
  const Skia = JsiSkApi(CK)
  const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
  const { px, w, h } = synthetic(240, 180)
  const a = { id: 'test-work', title: 'A test', artist: 'Ann Example', artistShort: 'Example', year: 1901, museum: 'Nowhere', aspect: w / h, format: 'landscape', whiten: 0.8, ...analyseArt(px, w, h) }
  addArtworks([a])
  const image = Skia.Image.MakeImage({ width: w, height: h, colorType: 4, alphaType: 3 }, Skia.Data.fromBytes(px), w * 4)
  env = { Skia, a, kit: fontKit(Skia, loaded), image, effect: compileArtPrint(Skia) }
  return env
}

function pixels(Skia, lib, mail, design, k = 3) {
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

const mail = { id: 'amara', city: 'Toronto', from: 'Amara Osei' }

test('the artwork motif is registered hidden, screens itself, and takes only offset', () => {
  const m = POSTER_MOTIFS.artwork
  assert.ok(m && m.hidden && m.ownScreen)
  assert.deepEqual(m.prints, ['offset'])
})

test('an artwork stamp fills its panel in every process and frame, and prints the same each time', async () => {
  const { Skia, a, kit, image, effect } = await setup()
  const lib = { kit, art: { [a.id]: image }, artEffect: effect, pxPerPt: 3 }
  const base = artTemplate(a)
  assert.equal(artwork(a.id).id, a.id)
  for (let process = 0; process < 7; process++) {
    for (let frame = 0; frame < 5; frame++) {
      const design = { ...base, params: { ...base.params, process, frame, zoom: 1.4, cx: 0.7, cy: 0.3 } }
      const px = pixels(Skia, lib, mail, design)
      let filled = 0
      for (let i = 3; i < px.length; i += 4) if (px[i] > 250) filled++
      assert.ok(filled / (px.length / 4) > 0.98, `process ${process} frame ${frame}: filled ${filled / (px.length / 4)}`)
      if (process === 2 && frame === 0) assert.deepEqual(pixels(Skia, lib, mail, design), px, 'redraws identically')
    }
  }
})

test('under a loupe every process shows its own structure; at arm’s length a screen prints as its tone', async () => {
  const { Skia, a, kit, image, effect } = await setup()
  const base = artTemplate(a)
  const at = (process, pxPerPt, k) => pixels(Skia, { kit, art: { [a.id]: image }, artEffect: effect, pxPerPt }, mail, { ...base, params: { ...base.params, process, frame: 4, zoom: 1.6, cx: 0.7, cy: 0.3 } }, k)
  // big (12 px to the pt): each process unlike the others
  const big = [0, 1, 2, 3, 4, 5, 6].map((p) => at(p, 12, 12))
  for (let i = 0; i < 7; i++) {
    for (let j = i + 1; j < 7; j++) {
      let diff = 0
      for (let k = 0; k < big[i].length; k += 4) if (Math.abs(big[i][k] - big[j][k]) + Math.abs(big[i][k + 1] - big[j][k + 1]) + Math.abs(big[i][k + 2] - big[j][k + 2]) > 36) diff++
      assert.ok(diff / (big[i].length / 4) > 0.02, `processes ${i} and ${j} differ under a loupe (${diff})`)
    }
  }
  // small (2 px to the pt): offset's dots are too fine to see, so it prints the tone gravure does
  const g = at(0, 2, 3)
  const o = at(1, 2, 3)
  let sum = 0
  for (let k = 0; k < g.length; k += 4) sum += Math.abs(g[k] - o[k]) + Math.abs(g[k + 1] - o[k + 1]) + Math.abs(g[k + 2] - o[k + 2])
  assert.ok(sum / (g.length / 4) / 3 < 6, `offset at arm’s length is its tone (mean difference ${(sum / (g.length / 4) / 3).toFixed(2)})`)
})

test('without its image it prints a mosaic of the work’s own colours: filled, and vivid when the work is', async () => {
  const { Skia, a, kit } = await setup()
  const px = pixels(Skia, { kit }, mail, { ...artTemplate(a), params: { frame: 1 } })
  let filled = 0
  let vivid = 0
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] > 250) filled++
    if (Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2]) > 76) vivid++
  }
  assert.ok(filled / (px.length / 4) > 0.98)
  assert.ok(vivid / (px.length / 4) > 0.12, `vivid ${vivid / (px.length / 4)}`)
  const pal = ownPalette(a)
  assert.ok(pal.ground && pal.a && pal.b && pal.type)
})

test('words never break inside a word, and every line fits its measure', async () => {
  const { kit, Skia } = await setup()
  const lib = { kit }
  const o = { font: 'spacegrotesk', size: 6, weight: 600, color: '#000000', tracking: 0.06 }
  for (const title of ['KRISHNA AND THE GOPIS', 'THE GULF STREAM', 'BETWEEN 3 AND 4 IN THE MORNING!', 'EWER', 'INITIAL LETTER Q ON PATTERNED BACKGROUND']) {
    for (const maxW of [30, 44, 60]) {
      const fit = fitLines(Skia, lib, title, o, maxW, 2)
      assert.equal(fit.lines.join(' '), title, 'the same words, in order, none split')
      assert.ok(fit.lines.length <= 2)
      for (const line of fit.lines) assert.ok(type(Skia, lib, null, line, 0, 0, { ...o, size: fit.size }).w <= maxW + 0.01, `${line} fits ${maxW}`)
    }
  }
})

test('a round or oval stamp, a die-cut or imperforate one, prints (and a round one is square)', async () => {
  const { Skia, a, kit, image, effect } = await setup()
  const lib = { kit, art: { [a.id]: image }, artEffect: effect }
  const base = artTemplate(a)
  for (const more of [{ outline: 'circle' }, { outline: 'oval' }, { edge: 'serpentine' }, { edge: 'imperf' }, { params: { ...base.params, cancel: 2, age: 0.6, fade: 0.4, tint: 0.5 } }]) {
    const px = pixels(Skia, lib, mail, { ...base, ...more })
    let filled = 0
    for (let i = 3; i < px.length; i += 4) if (px[i] > 250) filled++
    assert.ok(filled / (px.length / 4) > 0.98, JSON.stringify(more))
  }
  const { w, h } = posterSize(posterFor(mail, { ...base, outline: 'circle', format: 'landscape' }))
  assert.equal(w, h)
})

test('what a stamp says: the place and the name, the place, the country (as its stamps print it), the value, or nothing', () => {
  const hana = { id: 'hana', city: 'Otaru', from: 'Hana Mori' }
  const a = { artist: 'Utagawa Hiroshige', date: '1857', year: 1857 }
  assert.deepEqual(stampWords({ text: 'sender' }, hana, a), { place: 'OTARU', sender: 'Hana Mori', value: '¥110', imprint: 'Hiroshige · 1857' })
  assert.deepEqual(stampWords({ text: 'place' }, hana, a), { place: 'OTARU', sender: '', value: '¥110', imprint: 'Hiroshige · 1857' })
  assert.equal(stampWords({ text: 'country' }, hana, a).place, 'NIPPON')
  assert.equal(stampWords({ text: 'country' }, { city: 'Stockholm', from: 'Loop' }, a).place, 'SVERIGE')
  assert.deepEqual(stampWords({ text: 'value' }, hana, a), { place: '', sender: '', value: '¥110', imprint: 'Hiroshige · 1857' })
  assert.deepEqual(stampWords({ text: 'none' }, hana, a), { place: '', sender: '', value: '', imprint: '' })
  // an old design (no text) says everything, as it always did
  assert.equal(stampWords({}, hana, a).sender, 'Hana Mori')
})

test('words on the picture print in every backing and every frame, saying anything or nothing', async () => {
  const { Skia, a, kit, image, effect } = await setup()
  const lib = { kit, art: { [a.id]: image }, artEffect: effect, pxPerPt: 3 }
  const base = artTemplate(a)
  for (const backing of BACKINGS) {
    for (const frame of [1, 3, 4]) {
      for (const text of TEXT_MODES) {
        const px = pixels(Skia, lib, mail, { ...base, backing, text, params: { ...base.params, frame } })
        let filled = 0
        for (let i = 3; i < px.length; i += 4) if (px[i] > 250) filled++
        assert.ok(filled / (px.length / 4) > 0.98, `${backing} ${frame} ${text}`)
      }
    }
  }
})

test('every work has a sender of its own, always the same, and the works between them come from all over', () => {
  assert.equal(senderFor('met-11122').id, senderFor({ id: 'met-11122' }).id, 'by id or by the work')
  assert.equal(senderFor('met-11122').id, senderFor('met-11122').id, 'the same each time')
  const cities = {}
  for (let i = 0; i < 40; i++) {
    const m = senderFor(`work-${i}`)
    cities[m.city] = (cities[m.city] || 0) + 1
  }
  // most of the mail is from Toronto; the works' senders shouldn't be
  assert.ok(Object.keys(cities).length >= 9, `${Object.keys(cities).length} cities: ${JSON.stringify(cities)}`)
  assert.ok(Math.max(...Object.values(cities)) <= 8, `no city takes too many: ${JSON.stringify(cities)}`)
})
