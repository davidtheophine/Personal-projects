import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { TUNING } from '../config.js'
import { GLASS_BALL_SKSL, glassBallUniforms } from './glassBall.sksl.js'
import { GLASS_PILL_SKSL } from './glassPill.sksl.js'

// CanvasKit is Skia's own build for JS, so its SkSL compiler is the one the app uses.
const dir = fileURLToPath(new URL('../../node_modules/canvaskit-wasm/bin/full/', import.meta.url))
const CK = await createRequire(import.meta.url)(dir + 'canvaskit.js')({ locateFile: (f) => dir + f })
const compile = (sksl) => CK.RuntimeEffect.Make(sksl, (err) => assert.fail(err))

// a 64×64 test card: red rising left to right, green top to bottom, blue constant
function card() {
  const px = new Uint8Array(64 * 64 * 4)
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) px.set([x * 4, y * 4, 128, 255], (y * 64 + x) * 4)
  return CK.MakeImage({ width: 64, height: 64, alphaType: CK.AlphaType.Unpremul, colorType: CK.ColorType.RGBA_8888, colorSpace: CK.ColorSpace.SRGB }, px, 64 * 4)
}

// draws the test card as one ball of radius 32 at (32, 32), the way the grid does (or the whole
// square, the way the player's cover does), and reads it back
function ball(t, amount = 1, square = false, corner = 1) {
  const effect = compile(GLASS_BALL_SKSL)
  const img = card()
  const child = img.makeShaderOptions(CK.TileMode.Clamp, CK.TileMode.Clamp, CK.FilterMode.Linear, CK.MipmapMode.None,
    CK.Matrix.multiply(CK.Matrix.translated(-1, -1), CK.Matrix.scaled(2 / 64, 2 / 64)))
  const paint = new CK.Paint()
  paint.setShader(effect.makeShaderWithChildren(glassBallUniforms(t, amount, corner), [child]))
  const surface = CK.MakeSurface(64, 64)
  const canvas = surface.getCanvas()
  canvas.translate(32, 32)
  canvas.scale(32, 32)
  if (square) canvas.drawRect(CK.LTRBRect(-1, -1, 1, 1), paint)
  else canvas.drawCircle(0, 0, 1, paint)
  return canvas.readPixels(0, 0, { width: 64, height: 64, colorType: CK.ColorType.RGBA_8888, alphaType: CK.AlphaType.Unpremul, colorSpace: CK.ColorSpace.SRGB })
}
const at = (px, x, y) => Array.from(px.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 3))

test('the glass-ball shader compiles, with a uniform for every value the grid passes', () => {
  assert.equal(compile(GLASS_BALL_SKSL).getUniformFloatCount(), glassBallUniforms(TUNING).length)
})

test('the pill glass compiles: rect, bezel, bend, aberration, opacity, fade and unit', () => {
  assert.equal(compile(GLASS_PILL_SKSL).getUniformFloatCount(), 4 + 6)
})

test('with the glass turned off, a ball draws its cover untouched', () => {
  const flat = ball({ ...TUNING, ior: 1, aberration: 0, fresnel: 0, glint: 0, depth: 0 })
  for (const [x, y] of [[32, 32], [20, 40], [44, 24]]) {
    const [r, g] = at(flat, x, y)
    assert.ok(Math.abs(r - x * 4) <= 6 && Math.abs(g - y * 4) <= 6, `pixel ${x},${y} moved`)
  }
})

test('with the glass on, the ball magnifies its middle (a point halfway out shows cover nearer the centre)', () => {
  const glass = ball({ ...TUNING, ior: 1.45, aberration: 0, fresnel: 0, glint: 0, depth: 0 })
  const [r] = at(glass, 48, 32) // halfway to the right rim
  assert.ok(r < 48 * 4 - 12 && r > 32 * 4, `red ${r} should come from between the centre and x = 48`)
})

test('with no glass at all, the cover shows exactly as it is, corners included (the player at full size)', () => {
  const flat = ball(TUNING, 0, true)
  for (const [x, y] of [[2, 2], [61, 3], [32, 32], [5, 58]]) {
    const [r, g] = at(flat, x, y)
    assert.ok(Math.abs(r - x * 4) <= 6 && Math.abs(g - y * 4) <= 6, `pixel ${x},${y} moved`)
  }
})

test('half the glass bends the cover half as much: it swells into the ball rather than fading', () => {
  const sample = (amount) => at(ball({ ...TUNING, ior: 1.45, aberration: 0, fresnel: 0, glint: 0, depth: 0 }, amount), 48, 32)[0]
  const none = sample(0)
  const half = sample(0.5)
  const full = sample(1)
  assert.ok(full < half && half < none, `red at x 48: none ${none}, half ${half}, full ${full}`)
})

test('the Chromatic slider splits the colours: red bends less and blue more as it rises', () => {
  const red = (aberration) => at(ball({ ...TUNING, ior: 1.45, aberration, fresnel: 0, glint: 0, depth: 0 }), 48, 32)[0]
  assert.ok(red(0.6) > red(0.3) && red(0.3) > red(0), `red at x 48: ${red(0)}, ${red(0.3)}, ${red(0.6)}`)
})

test('a squarer glass is a tile: its flat middle shows the cover where it is, where the ball magnifies it', () => {
  const lens = { ...TUNING, ior: 1.45, aberration: 0, fresnel: 0, glint: 0, depth: 0 }
  const tile = at(ball(lens, 1, true, 0.3), 48, 32)[0] // halfway out: on the tile's flat top
  const round = at(ball(lens, 1, true, 1), 48, 32)[0]
  assert.ok(Math.abs(tile - 48 * 4) <= 6, `red ${tile} on the tile's flat middle should be ${48 * 4}`)
  assert.ok(round < 48 * 4 - 12, `red ${round} through the ball should come from nearer the centre`)
  const edge = at(ball(lens, 1, true, 0.3), 59, 32)[0] // on the tile's curved edge, which still bends
  const flat = at(ball(lens, 0, true, 0.3), 59, 32)[0]
  assert.ok(edge < flat - 3, `red ${edge} at the tile's edge should come from further in than the flat cover's ${flat}`)
})

test('the glass changes shape gradually as its corners square off: no jump anywhere on the cover', () => {
  let prev = ball(TUNING, 0.6, true, 1)
  for (let corner = 0.95; corner >= 0.2 - 1e-9; corner -= 0.05) {
    const next = ball(TUNING, 0.6, true, corner)
    let worst = 0
    // inside the squarer outline only (outside it the player's clip hides the cover)
    for (let y = 4; y < 60; y++) for (let x = 4; x < 60; x++) {
      const px = Math.abs(x - 31.5) / 32 - 1 + corner
      const py = Math.abs(y - 31.5) / 32 - 1 + corner
      if (Math.hypot(Math.max(px, 0), Math.max(py, 0)) + Math.min(Math.max(px, py), 0) - corner > -0.04) continue
      for (let k = 0; k < 3; k++) worst = Math.max(worst, Math.abs(next[(y * 64 + x) * 4 + k] - prev[(y * 64 + x) * 4 + k]))
    }
    assert.ok(worst < 40, `corner ${corner.toFixed(2)}: a pixel jumped by ${worst}`)
    prev = next
  }
})
