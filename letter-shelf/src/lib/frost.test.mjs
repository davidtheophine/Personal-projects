import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { boundsOf, frostUnder, planeOutline, samplePath, stripOutline } from './frost.js'
import { FLAP, flapStrips, stripAt } from './flapBend.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))

let Skia = null
async function skia() {
  if (!Skia) Skia = JsiSkApi(await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) }))
  return Skia
}

const I = [1, 0, 0, 0, 1, 0, 0, 0, 1]
const rectPath = (S, x, y, w, h) => S.PathBuilder.Make().addRect(S.XYWHRect(x, y, w, h)).build()

// the shoelace area of a sampled contour
function area(pts) {
  let a = 0
  for (let i = 0; i < pts.length; i += 2) {
    const j = (i + 2) % pts.length
    a += pts[i] * pts[j + 1] - pts[j] * pts[i + 1]
  }
  return Math.abs(a) / 2
}

// luminance of a row of RGBA pixels, x0 … x1
function row(px, w, y, x0, x1) {
  const out = []
  for (let x = x0; x < x1; x++) {
    const i = 4 * (y * w + x)
    out.push((0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255)
  }
  return out
}
const spread = (v) => Math.max(...v) - Math.min(...v)

test('an outline is sampled into closed contours that hold the shape it bounds', async () => {
  const S = await skia()
  const [rect] = samplePath(S, rectPath(S, 10, 20, 100, 50), 3)
  assert.ok(Math.abs(area(rect) - 5000) < 5000 * 0.01, `rect area ${area(rect)}`)
  const circle = S.PathBuilder.Make().addCircle(60, 60, 40).build()
  const [round] = samplePath(S, circle, 2)
  assert.ok(Math.abs(area(round) - Math.PI * 1600) < Math.PI * 1600 * 0.01, `circle area ${area(round)}`)
  // two shapes, two contours
  const two = S.PathBuilder.Make().addRect(S.XYWHRect(0, 0, 10, 10)).addRect(S.XYWHRect(20, 0, 10, 10)).build()
  assert.equal(samplePath(S, two, 2).length, 2)
})

test('frost blurs what is drawn under the outline, and nothing outside it', async () => {
  const S = await skia()
  const W = 200
  const H = 80
  const surface = S.Surface.Make(W, H)
  const c = surface.getCanvas()
  c.clear(S.Color([1, 1, 1, 1]))
  // sharp print across the whole sheet: black strokes 2 px wide, every 6 px
  const ink = S.Paint()
  ink.setColor(S.Color([0, 0, 0, 1]))
  for (let x = 1; x < W; x += 6) c.drawRect(S.XYWHRect(x, 0, 2, H), ink)
  // a pane of paper over the left half
  const pane = planeOutline(S, samplePath(S, rectPath(S, 0, 0, W / 2, H), 3), I)
  frostUnder(S, c, pane, 3, 3, null)
  surface.flush()
  const img = surface.makeImageSnapshot()
  const px = img.readPixels(0, 0, { width: W, height: H, colorType: 4, alphaType: 1 })
  const under = spread(row(px, W, H / 2, 12, W / 2 - 12))
  const open = spread(row(px, W, H / 2, W / 2 + 12, W - 12))
  assert.ok(under < 0.12, `under the pane the strokes are a soft grey, not print (spread ${under.toFixed(3)})`)
  assert.ok(open > 0.9, `outside it they're as sharp as they were (spread ${open.toFixed(3)})`)
})

test('a flap’s strips are found the way flapStrips cuts them', () => {
  const len = 110
  const strips = flapStrips(0.8, 0, len, 1)
  assert.equal(strips.length, FLAP.strips)
  strips.forEach((st, i) => {
    assert.equal(stripAt((st.s0 + st.s1) / 2, len), i, `middle of strip ${i}`)
    assert.equal(stripAt(st.s0 + 1e-6 * len, len), i, `start of strip ${i}`)
    assert.equal(stripAt(st.s1 - 1e-6 * len, len), i, `end of strip ${i}`)
  })
  assert.equal(stripAt(-3, len), 0)
  assert.equal(stripAt(len + 3, len), FLAP.strips - 1)
})

test('a bent flap’s outline puts each point where the strip holding it draws it', async () => {
  const S = await skia()
  const len = 110
  // each strip moved on screen by its own amount, so a point placed by the wrong one shows
  const mats = flapStrips(0.8, 0, len, 1).map((_, i) => [1, 0, 0, 0, 1, 40 * i, 0, 0, 1])
  const contours = [[5, 2, 300, 2, 150, 60, 150, 108]]
  const path = stripOutline(S, contours, mats, len)
  const [pts] = samplePath(S, path, 1000)
  // the polygon's first point is the first sample: (5, 2) is in strip 0, unmoved
  assert.ok(Math.abs(pts[0] - 5) < 1e-6 && Math.abs(pts[1] - 2) < 1e-6, `${pts[0]}, ${pts[1]}`)
  const b = path.getBounds()
  // its lowest point is (150, 108), in the last strip: moved down by 40 · (n − 1)
  assert.ok(Math.abs(b.y + b.height - (108 + 40 * (FLAP.strips - 1))) < 1e-3, `bottom ${b.y + b.height}`)
})

test('bounds hold every point, drawn in by the inset', async () => {
  const S = await skia()
  const r = boundsOf(S, [{ x: 10, y: 40 }, { x: 110, y: 20 }, { x: 60, y: 90 }], 1)
  assert.deepEqual([r.x, r.y, r.width, r.height], [11, 21, 98, 68])
})
