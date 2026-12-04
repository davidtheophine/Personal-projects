import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as E from './enums.js'
import { MATERIAL_SKSL, UNIFORM_COUNT, SLOT, packMaterial, withSlots } from './material.js'
import { PORTRAIT_SKSL, PORTRAIT_UNIFORMS, packPortrait } from './portrait.js'
import { DIRECTIONS, PAPERS, FINISHES, materialValues, resolve } from './direction.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const types = (p) => require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/types', p))

test('the look module’s enum values match React Native Skia’s', () => {
  const { TileMode } = types('ImageFilter/ImageFilter.js')
  const { FilterMode, MipmapMode } = types('Image/Image.js')
  const { BlendMode } = types('Paint/index.js')
  const { PaintStyle } = types('Paint/Paint.js')
  const { BlurStyle } = types('MaskFilter.js')
  const { ClipOp } = types('Canvas.js')
  const { PathOp } = types('Path/Path.js')
  for (const [ours, theirs] of [
    [E.ClipOp, ClipOp],
    [E.PathOp, PathOp],
    [E.TileMode, TileMode],
    [E.FilterMode, FilterMode],
    [E.MipmapMode, MipmapMode],
    [E.BlendMode, BlendMode],
    [E.PaintStyle, PaintStyle],
    [E.BlurStyle, BlurStyle],
  ])
    for (const [k, v] of Object.entries(ours)) assert.equal(theirs[k], v, k)
})

test('both shaders compile, and the packers fill exactly their uniforms', async () => {
  const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
  const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
  const errors = []
  const material = CK.RuntimeEffect.Make(MATERIAL_SKSL, (e) => errors.push(e))
  assert.ok(material, errors.join('\n'))
  assert.equal(material.getUniformFloatCount(), UNIFORM_COUNT)
  const portrait = CK.RuntimeEffect.Make(PORTRAIT_SKSL, (e) => errors.push(e))
  assert.ok(portrait, errors.join('\n'))
  const pu = packPortrait({ mode: 2, colA: [1, 0, 0], colB: [1, 1, 1], contrast: 1, dotSize: 1, angle: 0, shift: [0, 0] })
  assert.equal(portrait.getUniformFloatCount(), pu.length)
  assert.equal(PORTRAIT_UNIFORMS.length, 7)
  for (const key of Object.keys(DIRECTIONS)) {
    const u = packMaterial(materialValues(DIRECTIONS[key]))
    assert.equal(u.length, UNIFORM_COUNT, key)
    assert.ok(u.every((x) => Number.isFinite(x)), `${key} has a non-number uniform`)
  }
})

test('withSlots writes the per-draw slots where the shader reads them', () => {
  assert.deepEqual([SLOT.sheetMap, SLOT.seed, SLOT.shade, SLOT.tilt], [0, 2, 3, 4])
  const u = withSlots(new Array(UNIFORM_COUNT).fill(0), -1, 480, 0.7, 0.5, 0.2)
  assert.deepEqual(u.slice(0, 5), [-1, 480, 0.7, 0.5, 0.2])
})

test('no shader uses a reversed smoothstep (undefined on iPhone GPUs)', () => {
  for (const src of [MATERIAL_SKSL, PORTRAIT_SKSL]) {
    for (const [, a, b] of src.matchAll(/smoothstep\(\s*([^,]+?)\s*,\s*([^,]+?)\s*,/g)) {
      assert.ok(!(b === '0.0' && a !== '0.0'), `smoothstep(${a}, ${b}, …)`)
      assert.ok(!b.startsWith(`${a} -`), `smoothstep(${a}, ${b}, …)`)
      assert.ok(!a.startsWith(`${b} +`), `smoothstep(${a}, ${b}, …)`)
    }
  }
})

test('every direction resolves to a real paper and finish; partial ones fill from defaults', () => {
  for (const [key, d] of Object.entries(DIRECTIONS)) {
    const r = resolve(d)
    assert.ok(PAPERS[r.paper.kind], key)
    assert.ok(FINISHES[r.finish.kind], key)
  }
  const r = resolve({ name: 'x', paper: { kind: 'nope' }, finish: { kind: 'holo' } })
  assert.equal(r.paper.kind, 'bond')
  assert.equal(r.finish.kind, 'matte')
})

test('the Envelopes choice: by category, Mixed as dealt, or every envelope one type, each stamp and letter its own', async () => {
  const { mixLooks } = await import('./looks.js')
  const { ENVELOPE_TYPES } = await import('./envelopeTypes.js')
  const { withColourway } = await import('./colourways.js')
  const { resolveEnvelope } = await import('./envelope.js')
  const { TUNING_CONTROLS } = await import('../config.js')
  const { MAIL } = await import('../data/mail.js')
  const { CATEGORIES } = await import('../config.js')
  const mixed = mixLooks(MAIL)
  const stampOf = (l) => l.stamp.key || l.stamp.join(':')
  assert.equal(ENVELOPE_TYPES[0].look, 'category', 'By category first (the default)')
  assert.equal(ENVELOPE_TYPES[1].look, null, 'then Mixed')
  assert.equal(new Set(ENVELOPE_TYPES.map((t) => t.label)).size, ENVELOPE_TYPES.length, 'names unique')
  // the two the panel used to call by their senders' names, in the same order
  assert.deepEqual(ENVELOPE_TYPES[2].look, mixed.studiomono.envelope, 'Archive: Studio Mono’s')
  assert.deepEqual(ENVELOPE_TYPES[3].look, mixed.northgrid.envelope, 'Amber glassine: Northgrid’s')
  // by category: every category's envelope one of the types, each a different one
  const catLook = Object.fromEntries(CATEGORIES.map((c) => [c.key, ENVELOPE_TYPES.find((t) => t.key === c.envelope)?.look]))
  for (const c of CATEGORIES) assert.ok(Array.isArray(catLook[c.key]), `${c.label}: ${c.envelope} is a type`)
  assert.equal(new Set(Object.values(catLook).map((l) => l.join(':'))).size, CATEGORIES.length, 'each category its own envelope')
  for (const t of ENVELOPE_TYPES) {
    const all = mixLooks(MAIL, undefined, t.look)
    if (t.look === 'category') {
      for (const m of MAIL) {
        assert.deepEqual(all[m.id].envelope, catLook[m.category], `${m.id} in its category’s envelope`)
        assert.equal(stampOf(all[m.id]), stampOf(mixed[m.id]))
        assert.deepEqual(all[m.id].letter, mixed[m.id].letter)
      }
      continue
    }
    if (t.look) {
      // a real look, its chip the colour of its own stock
      assert.ok(DIRECTIONS[t.look[0]], `${t.label}: ${t.look[0]}`)
      const e = resolveEnvelope(withColourway(DIRECTIONS[t.look[0]], 'envelope', t.look[1]))
      assert.equal(t.swatch.toLowerCase(), String(e.color).toLowerCase(), `${t.label}’s swatch`)
    }
    for (const m of MAIL) {
      assert.deepEqual(all[m.id].envelope, t.look || mixed[m.id].envelope, `${m.id} in ${t.label}`)
      // the rest as it was: its stamp, its letter, its stationery
      assert.equal(stampOf(all[m.id]), stampOf(mixed[m.id]))
      assert.deepEqual(all[m.id].letter, mixed[m.id].letter)
      assert.equal(all[m.id].style.style, mixed[m.id].style.style)
    }
  }
  // six types to choose, each its own envelope
  const types = ENVELOPE_TYPES.filter((t) => Array.isArray(t.look))
  assert.ok(types.length >= 5 && types.length <= 6, `${types.length} types`)
  assert.equal(new Set(types.map((t) => t.look.join(':'))).size, types.length)
  // the panel lists exactly these, in order
  const control = TUNING_CONTROLS.find((c) => c.key === 'envelopes')
  assert.deepEqual(control.options.map((o) => o[1]), ENVELOPE_TYPES.map((t) => t.label))
  assert.deepEqual(control.options.map((o) => o[0]), ENVELOPE_TYPES.map((_, i) => i))
})
