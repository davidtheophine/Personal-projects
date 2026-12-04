import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allColourways, withColourway } from './colourways.js'
import { DIRECTIONS, hexRGB, resolve } from './direction.js'
import { resolveEnvelope } from './envelope.js'

const lum = (hex) => {
  const [r, g, b] = hexRGB(hex)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('every template’s envelope, letter and stamp come in five colourways, the first as designed', () => {
  for (const { key, envelope, letter, stamp } of allColourways()) {
    for (const [part, ways] of Object.entries({ envelope, letter, stamp })) {
      assert.equal(ways.length, 5, `${key} ${part}: ${ways.length} colourways`)
      assert.ok(/As designed|sender/.test(ways[0].name), `${key} ${part}: the first is the template itself`)
      assert.equal(new Set(ways.map((w) => w.name)).size, 5, `${key} ${part}: names differ`)
      for (const w of ways) assert.match(w.color, /^#[0-9A-Fa-f]{6}$/, `${key} ${part} ${w.name}`)
    }
  }
})

test('a dark envelope or letter never prints its words in an ink that wouldn’t show', () => {
  for (const key of Object.keys(DIRECTIONS)) {
    for (let i = 0; i < 5; i++) {
      const e = resolveEnvelope(withColourway(DIRECTIONS[key], 'envelope', i))
      if (lum(e.color) < 0.28) assert.ok(e.print === 'foil', `${key} envelope colourway ${i} (${e.color}) prints in ${e.print}`)
      const d = resolve(withColourway(DIRECTIONS[key], 'letter', i))
      if (lum(d.paper.color) < 0.28) assert.ok(d.type.style === 'foil', `${key} letter colourway ${i} (${d.paper.color}) prints in ${d.type.style}`)
    }
  }
})
