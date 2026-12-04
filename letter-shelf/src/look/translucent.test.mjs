import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DIRECTIONS } from './direction.js'
import { FROST_PT, envelopeValues, frostSigma, resolveEnvelope } from './envelope.js'
import { MATERIAL_SKSL, packMaterial, withSlots } from './material.js'
import { mixLooks } from './looks.js'
import { MAIL } from '../data/mail.js'
import { TUNING, TUNING_CONTROLS } from '../config.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))

let Skia = null
async function skia() {
  if (!Skia) Skia = JsiSkApi(await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) }))
  return Skia
}

// how much of what's behind it a stock lets through, pixel by pixel: 1 − its paper's alpha, the
// paper printed on its own (no ink, no stamp), 1 px to the pt
async function transmission(direction, w = 180, h = 90) {
  const S = await skia()
  const effect = S.RuntimeEffect.Make(MATERIAL_SKSL)
  const u = withSlots(packMaterial(envelopeValues(direction, w, h, 'face')), 1, 0, 0.5, 1, 0)
  const clear = S.Shader.MakeColor(S.Color([0, 0, 0, 0]))
  const white = S.Shader.MakeColor(S.Color([1, 1, 1, 1]))
  const paint = S.Paint()
  paint.setShader(effect.makeShaderWithChildren(u, [clear, clear, white, clear, clear]))
  const surface = S.Surface.Make(w, h)
  const c = surface.getCanvas()
  c.clear(S.Color([0, 0, 0, 0]))
  c.drawRect(S.XYWHRect(0, 0, w, h), paint)
  surface.flush()
  const img = surface.makeImageSnapshot()
  const px = img.readPixels(0, 0, { width: w, height: h, colorType: 4, alphaType: 1 })
  const t = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) t[i] = 1 - px[4 * i + 3] / 255
  return t
}

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length
const sd = (v) => {
  const m = mean(v)
  return Math.sqrt(v.reduce((a, b) => a + (b - m) * (b - m), 0) / v.length)
}

test('translucent stock lets through 1 − its opacity on average, unevenly, in its own clouds', async () => {
  for (const key of ['glassineGold', 'blushVellum']) {
    const e = resolveEnvelope(DIRECTIONS[key])
    assert.ok(e.opacity < 0.97, `${key} is a see-through stock`)
    const t = await transmission(DIRECTIONS[key])
    const m = mean(t)
    assert.ok(Math.abs(m - (1 - e.opacity)) < 0.04, `${key}: lets through ${m.toFixed(3)} on average, its stock ${(1 - e.opacity).toFixed(2)}`)
    // the paper's texture is in what shows through: it varies across the sheet (a clear film would
    // be even; the old shader varied by about 3%) — but gently: seen against the dark, a stronger
    // swing marbles it
    const v = sd(t) / m
    assert.ok(v > 0.08 && v < 0.2, `${key}: varies by ${(100 * v).toFixed(1)}%`)
  }
})

test('opaque stock lets nothing through', async () => {
  const t = await transmission(DIRECTIONS.parcelPost, 60, 40)
  assert.ok(Math.max(...t) < 0.01, `kraft lets through ${Math.max(...t)}`)
})

test('the blur is the paper’s scatter, not its opacity: a denser sheet is no sharper', () => {
  const thin = { opacity: 0.6, haze: 1 }
  const dense = { opacity: 0.85, haze: 1 }
  assert.equal(frostSigma(thin), FROST_PT)
  assert.equal(frostSigma(dense), FROST_PT)
  assert.equal(frostSigma({ opacity: 0.8, haze: 2 }), 2 * FROST_PT)
  // a letter's body type (≈ 14 pt, strokes ≈ 1.5 pt) can't be read through one layer
  assert.ok(FROST_PT >= 2, `frost ${FROST_PT} pt`)
})

test('the app’s see-through stock lets less through, by `seeThrough`; opaque stock is untouched', () => {
  const designed = mixLooks(MAIL)
  const app = mixLooks(MAIL, undefined, null, { seeThrough: 0.5 })
  let seen = 0
  for (const m of MAIL) {
    const a = designed[m.id].direction.envelope
    const b = app[m.id].direction.envelope
    assert.equal(designed[m.id].key, app[m.id].key, `${m.id}: the same set`)
    if (a.opacity < 0.97) {
      seen++
      assert.ok(Math.abs(1 - b.opacity - 0.5 * (1 - a.opacity)) < 1e-9, `${m.id}: ${a.opacity} → ${b.opacity}`)
    } else assert.equal(b.opacity, a.opacity, `${m.id}: opaque, as it was`)
  }
  assert.ok(seen >= 10, `${seen} see-through envelopes in the mix`)
  // every envelope of one type: the same rule
  const glassine = mixLooks(MAIL, undefined, ['glassineGold', 4], { seeThrough: 0.5 })
  for (const m of MAIL) assert.ok(Math.abs(glassine[m.id].direction.envelope.opacity - 0.82) < 1e-9, m.id)
})

test('the panel starts where the baked faces are, and its sliders hold their defaults', () => {
  assert.equal(TUNING.frost, FROST_PT)
  for (const key of ['seeThrough', 'frost']) {
    const c = TUNING_CONTROLS.find((x) => x.key === key)
    assert.ok(c && c.section === 'Paper' && c.min <= TUNING[key] && TUNING[key] <= c.max, key)
  }
  // all the way down the slider, the densest see-through stock in the mix (vellum) is still one
  const lowest = TUNING_CONTROLS.find((x) => x.key === 'seeThrough').min
  assert.ok(1 - (1 - 0.74) * lowest < 0.97)
})
