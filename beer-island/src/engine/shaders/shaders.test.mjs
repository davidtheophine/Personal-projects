// Shader lint: the rules that only an iPhone GPU would otherwise catch.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BOTTLE_VERT, CAP_FRAG, CAP_VERT, bottleFrag } from './bottle.glsl.js'
import { profileGLSL } from '../profile.js'

const sources = {
  'bottle.frag': bottleFrag(profileGLSL('longneck')),
  'bottle.vert': BOTTLE_VERT,
  'cap.frag': CAP_FRAG,
  'cap.vert': CAP_VERT,
}

test('ASCII only (GLSL ES only guarantees ASCII source; Hermes also stores non-ASCII strings as UTF-16)', () => {
  for (const [name, src] of Object.entries(sources)) {
    const bad = [...src].filter((c) => c.charCodeAt(0) > 127)
    assert.equal(bad.length, 0, `${name}: ${[...new Set(bad)].join(' ')}`)
  }
})

test('no #version line (three adds its own header)', () => {
  for (const [name, src] of Object.entries(sources)) assert.ok(!/#version/.test(src), name)
})

test('no mediump/lowp, no fract(sin()) hashes', () => {
  for (const [name, src] of Object.entries(sources)) {
    assert.ok(!/\b(mediump|lowp)\b/.test(src), `${name}: precision`)
    assert.ok(!/fract\s*\(\s*sin/.test(src), `${name}: fract(sin) hash`)
  }
})

test('never a reversed smoothstep (undefined in GLSL: garbage on iPhone GPUs)', () => {
  const num = (s) => (/^-?\d*\.?\d+$/.test(s.trim()) ? Number(s) : null)
  for (const [name, src] of Object.entries(sources)) {
    const re = /smoothstep\s*\(([^,()]+(?:\([^()]*\))?[^,()]*),([^,()]+(?:\([^()]*\))?[^,()]*),/g
    let m
    while ((m = re.exec(src))) {
      const a = m[1].trim()
      const b = m[2].trim()
      const na = num(a)
      const nb = num(b)
      if (na !== null && nb !== null) assert.ok(na < nb, `${name}: smoothstep(${a}, ${b}, …)`)
      assert.ok(!b.startsWith(a + ' -'), `${name}: smoothstep(${a}, ${b}, …) falls`)
      assert.ok(!a.startsWith(b + ' +'), `${name}: smoothstep(${a}, ${b}, …) falls`)
    }
  }
})

test('fragment uniforms fit the 224 vec4s GLES 3.0 guarantees', () => {
  const slots = { float: 1, int: 1, bool: 1, vec2: 1, vec3: 1, vec4: 1, ivec2: 1, mat3: 3, mat4: 4, sampler2D: 0 }
  for (const name of ['bottle.frag', 'cap.frag']) {
    let total = 4 + 1 + 1 // three's own: viewMatrix, cameraPosition, isOrthographic
    const re = /uniform\s+(\w+)\s+(\w+)\s*(?:\[\s*(\w+)\s*\])?\s*;/g
    const defs = Object.fromEntries([...sources[name].matchAll(/#define\s+(\w+)\s+(\d+)/g)].map((d) => [d[1], Number(d[2])]))
    let m
    while ((m = re.exec(sources[name]))) {
      const n = m[3] ? Number(m[3]) || defs[m[3]] : 1
      assert.ok(slots[m[1]] !== undefined, `unknown uniform type ${m[1]}`)
      total += slots[m[1]] * n
    }
    assert.ok(total <= 224, `${name}: ${total} vec4 slots`)
  }
})
