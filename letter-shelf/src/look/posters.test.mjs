import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from './fonts.js'
import { POSTER_INKS, POSTER_MOTIFS, drawPoster, posterFor, posterBase } from './posters.js'
import { stampSize } from './stamps.js'
import { STAMP_LOOKS } from './looks.js'
import { MAIL, SHELF_ORDER } from '../data/mail.js'
import { artwork } from './art/library.js'
import { stampWords } from './posterArtworks.js'
import { existsSync } from 'node:fs'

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
  env = { CK, Skia, lib: { kit: fontKit(Skia, loaded) } }
  return env
}

const HEX = /^#[0-9A-F]{6}$/i

test('every mail has a stamp of its own, and no two neighbours on the shelf share one', () => {
  // (in the shelf's own order: by category, data/mail.js SHELF_ORDER)
  const SHELF = SHELF_ORDER.map((id) => MAIL.find((m) => m.id === id))
  const posters = SHELF.map((m) => posterFor(m))
  // (an art stamp is its work: two neighbours mustn't print the same one)
  const kind = (p) => (p.motif === 'artwork' ? `art:${p.art}` : p.motif)
  posters.forEach((p, i) => {
    assert.ok(POSTER_MOTIFS[p.motif], `${SHELF[i].id}: ${p.motif}`)
    for (const role of ['ground', 'a', 'b', 'type']) assert.match(p.palette[role], HEX, `${SHELF[i].id} ${role}`)
    if (p.motif === 'artwork') {
      // its work is registered and bundled, and its value is its sender's postage (unless it says nothing)
      assert.ok(artwork(p.art), `${SHELF[i].id}: ${p.art} registered (look/art/appArt.js)`)
      assert.ok(existsSync(join(root, 'assets/art', `${p.art}.jpg`)), `${SHELF[i].id}: ${p.art} bundled (assets/art)`)
      const w = stampWords(p, SHELF[i], artwork(p.art))
      assert.ok(p.text === 'none' || w.value.length > 0, `${SHELF[i].id}: its value`)
      assert.equal(p.value, undefined, `${SHELF[i].id}: no poster's value seeps into an art stamp`)
    } else assert.ok(p.value.length > 0)
    const next = posters[(i + 1) % posters.length]
    assert.notEqual(kind(p), kind(next), `${SHELF[i].id} and the next share ${kind(p)}`)
  })
  // the defaults use every one of the first eight motifs (the rest are the lab's to give out;
  // the stamps put in from the lab can be anything), and an unknown sender still gets one
  const used = new Set(MAIL.map((m) => posterBase(m).motif))
  for (const k of ['sun', 'peak', 'rings', 'blossom', 'blocks', 'oval', 'snow', 'swallow']) assert.ok(used.has(k), `someone gets ${k}`)
  assert.ok(POSTER_MOTIFS[posterFor({ id: 'someone-new', city: 'Oslo' }).motif])
  for (const hex of Object.values(POSTER_INKS)) assert.match(hex, HEX)
})

test('the stamp looks: mostly a poster, now and then the airmail label, its photo in full colour', () => {
  assert.deepEqual(stampSize('poster', 1), { w: 50, h: 62 })
  const keys = STAMP_LOOKS.map((s) => s.key)
  assert.ok(keys.filter((k) => k === 'poster').length / keys.length >= 0.75, 'posters, mostly')
  const air = STAMP_LOOKS.find((s) => s.key === 'airmail')
  assert.equal(air.stamp.design, 'airmail')
  assert.equal(air.stamp.portrait, 'color')
})

test('every stamp fills its panel; every vector poster prints vividly: flat, saturated ink, not one wash', async () => {
  const { Skia, lib } = await setup()
  const { w, h } = stampSize('poster', 1.08)
  const m = 3.5 * (w / 50)
  const pw = w - 2 * m
  const ph = h - 2 * m
  const k = 2
  for (const mail of MAIL) {
    const surface = Skia.Surface.Make(Math.round(pw * k), Math.round(ph * k))
    const c = surface.getCanvas()
    c.clear(Skia.Color([0, 0, 0, 0]))
    c.scale(k, k)
    drawPoster(Skia, lib, c, mail, 0, 0, pw, ph)
    surface.flush()
    const img = surface.makeImageSnapshot()
    const px = img.readPixels(0, 0, { width: img.width(), height: img.height(), colorType: 4, alphaType: 1 })
    assert.ok(px, `${mail.id}: no pixels`)
    let vivid = 0
    let covered = 0
    const hues = new Set()
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 250) continue
      covered++
      const r = px[i] / 255
      const g = px[i + 1] / 255
      const b = px[i + 2] / 255
      const hi = Math.max(r, g, b)
      const lo = Math.min(r, g, b)
      if (hi - lo > 0.3) {
        vivid++
        // which ink family: its hue, in sixths
        const hue = hi === r ? ((g - b) / (hi - lo) + 6) % 6 : hi === g ? (b - r) / (hi - lo) + 2 : (r - g) / (hi - lo) + 4
        hues.add(Math.round(hue) % 6)
      }
    }
    const n = (pw * k) * (ph * k)
    if (process.env.SHOW) console.log(mail.id, posterFor(mail).motif, `${((100 * vivid) / n).toFixed(1)}% vivid`, [...hues].join(''))
    assert.ok(covered > n * 0.98, `${mail.id}: the poster fills its panel (${((100 * covered) / n).toFixed(1)}%)`)
    // (an art stamp's colours are its work's: a quiet etching is meant to be quiet)
    if (posterFor(mail).motif === 'artwork') continue
    assert.ok(vivid / n > 0.12, `${mail.id}: ${((100 * vivid) / n).toFixed(1)}% vivid ink`)
    // not one colour washed over everything: a second ink (or the cream, white or black beside it)
    assert.ok(hues.size >= 2 || vivid / n < 0.9, `${mail.id}: one hue only`)
  }
})
