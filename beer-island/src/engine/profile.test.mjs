import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PROFILES, NP, innerRadius, profileGLSL, sampleProfile } from './profile.js'

for (const kind of Object.keys(PROFILES)) {
  test(`${kind}: the cavity sits inside the glass with real wall thickness`, () => {
    const p = PROFILES[kind]
    for (let y = p.cavityY0 + 0.01; y < p.cavityY1; y += 0.5) {
      const ri = innerRadius(p, y)
      const ro = p.outer(Math.min(y, p.glassTop))
      assert.ok(ri >= 0 && ri < ro - 1.5, `${kind} y ${y}: ${ri} vs ${ro}`)
    }
  })
  test(`${kind}: real glass walls (no neck "goblet"): ≤ 4.5 mm above the heel, a ≥ 7 mm bore in the neck`, () => {
    const p = PROFILES[kind]
    for (let y = 20; y < p.cavityY1 - 1; y += 0.5) {
      const wall = p.outer(Math.min(y, p.glassTop)) - innerRadius(p, y)
      assert.ok(wall <= (p.closure === 'swing' ? 5.6 : 4.5), `${kind} y ${y}: wall ${wall.toFixed(2)} mm`)
      assert.ok(innerRadius(p, y) >= 7, `${kind} y ${y}: bore ${innerRadius(p, y).toFixed(2)} mm`)
    }
  })
  test(`${kind}: the baked profile is continuous and has ${NP} samples`, () => {
    const { data, n } = sampleProfile(kind)
    assert.equal(n, NP)
    for (let i = 1; i < n; i++) {
      if (i > 8) assert.ok(Math.abs(data[i * 4] - data[(i - 1) * 4]) < 2.5, `outer jump at ${i}`)
    }
    const glsl = profileGLSL(kind)
    assert.equal((glsl.match(/vec4\(/g) || []).length, NP)
  })
}
