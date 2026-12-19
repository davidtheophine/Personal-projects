import test from 'node:test'
import assert from 'node:assert/strict'
import * as passes from './passes.glsl.js'
import { RENDER_FS } from './render.glsl.js'
import { FULLSCREEN_VS } from './common.glsl.js'

const shaders = { ...passes, RENDER_FS, FULLSCREEN_VS }
delete shaders.NO_CARVE

test('every shader pins highp and opens with #version 300 es', () => {
  for (const [name, src] of Object.entries(shaders)) {
    assert.ok(src.startsWith('#version 300 es\n'), `${name} must start with the version line`)
    assert.match(src, /precision highp float;/, `${name}: highp float`)
    assert.match(src, /precision highp int;/, `${name}: highp int`)
    if (name.endsWith('_FS')) assert.match(src, /precision highp sampler2D;/, `${name}: highp sampler2D`)
  }
})

test('no precision traps: no mediump/lowp, no fract(sin()) hashing', () => {
  for (const [name, src] of Object.entries(shaders)) {
    assert.doesNotMatch(src, /\b(mediump|lowp)\b/, `${name} uses a low precision qualifier`)
    assert.doesNotMatch(src, /fract\s*\(\s*sin/, `${name} hashes with fract(sin())`)
  }
})

test('fragment shaders write one output', () => {
  for (const [name, src] of Object.entries(shaders)) {
    if (!name.endsWith('_FS')) continue
    assert.equal((src.match(/^out vec4 \w+;/gm) || []).length, 1, `${name} should declare exactly one out vec4`)
  }
})

// split smoothstep(a, b, x) arguments, respecting nested parentheses
function smoothsteps(src) {
  const out = []
  let i = 0
  while ((i = src.indexOf('smoothstep(', i)) >= 0) {
    let depth = 0
    let j = i + 'smoothstep('.length
    const args = ['']
    for (; j < src.length; j++) {
      const ch = src[j]
      if (ch === '(') depth++
      if (ch === ')') {
        if (depth === 0) break
        depth--
      }
      if (ch === ',' && depth === 0) args.push('')
      else args[args.length - 1] += ch
    }
    out.push(args.map((a) => a.trim()))
    i = j
  }
  return out
}

test('smoothstep edges always ascend (reversed edges render garbage on Apple GPUs)', () => {
  const bad = []
  for (const [name, src] of Object.entries(shaders)) {
    for (const [a, b] of smoothsteps(src)) {
      const na = Number(a)
      const nb = Number(b)
      const bothNumbers = !Number.isNaN(na) && !Number.isNaN(nb)
      if (bothNumbers && na >= nb) bad.push(`${name}: smoothstep(${a}, ${b}, ...)`)
      // smoothstep(x, 0.0, ...) or smoothstep(k, k - d, ...) are the usual reversed forms
      if (!bothNumbers && (b === '0.0' || b.startsWith(a + ' -') || a.startsWith(b + ' +'))) {
        bad.push(`${name}: smoothstep(${a}, ${b}, ...)`)
      }
    }
  }
  assert.deepEqual(bad, [])
})
