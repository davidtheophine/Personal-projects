import test from 'node:test'
import assert from 'node:assert/strict'
import { PARAMS, CONTROLS, PRESETS } from './config.js'

test('every control has a default inside its range', () => {
  for (const c of CONTROLS) {
    assert.ok(c.key in PARAMS, `missing default for ${c.key}`)
    if (c.type === 'toggle') continue
    const v = PARAMS[c.key]
    assert.ok(v >= c.min && v <= c.max, `${c.key}=${v} outside ${c.min}..${c.max}`)
  }
})

test('presets only use known keys, inside the slider ranges', () => {
  const byKey = Object.fromEntries(CONTROLS.map((c) => [c.key, c]))
  for (const p of PRESETS) {
    for (const [k, v] of Object.entries(p.values)) {
      assert.ok(k in PARAMS, `${p.id}: unknown key ${k}`)
      const c = byKey[k]
      if (c && c.type !== 'toggle') assert.ok(v >= c.min && v <= c.max, `${p.id}: ${k}=${v} out of range`)
    }
  }
})
