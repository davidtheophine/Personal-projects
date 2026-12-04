import { test } from 'node:test'
import assert from 'node:assert/strict'
import { affine, facesViewer, invert3, mapPoint, mirrorU, mul3, pieceMatrix, pieceMatrixY, planeMatrix, project, screenTurn } from './homography.js'

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`)

// Where the paper point (u, v) of a piece really is in 3D, then through the eye directly.
function direct(u, v, x0, y0, z0, theta, v0, ex, ey, P) {
  const X = x0 + u
  const Y = y0 + (v - v0) * Math.cos(theta)
  const Z = z0 + (v - v0) * Math.sin(theta)
  return project(X, Y, Z, ex, ey, P)
}

test('a piece matrix lands every paper point where the pinhole projection does', () => {
  const cases = [
    [26, 300, 0, 0, 0, 201, 437, 900],
    [26, 300, -120, -1.2, 160, 201, 366, 900],
    [26, 520, -80, 1.22, 320, 180, 600, 900],
    [-10, 100, 40, 2.9, 0, 201, 437, 1600],
    [26, 437, 0, Math.PI, 160, 201, 437, 1200],
  ]
  for (const [x0, y0, z0, th, v0, ex, ey, P] of cases) {
    const m = pieceMatrix(x0, y0, z0, th, v0, ex, ey, P)
    for (const [u, dv] of [[0, 0], [350, 0], [0, 40], [175, 80], [350, 160]]) {
      const v = v0 + dv
      const want = direct(u, v, x0, y0, z0, th, v0, ex, ey, P)
      const got = mapPoint(m, u, v)
      close(got.x, want.x, 1e-6)
      close(got.y, want.y, 1e-6)
      close(got.w, want.w, 1e-9)
    }
  }
})

test('flat at z = 0 the matrix is a pure translate, so text is sampled 1:1', () => {
  const m = pieceMatrix(26, 357, 0, 0, 160, 201, 437, 900)
  ;[1, 0, 0, 1, 0, 0, 1].forEach((want, k) => close(m[[0, 1, 3, 4, 6, 7, 8][k]], want, 0))
  close(m[2], 26)
  close(m[5], 357 - 160)
})

test('facing: the side of the piece the eye is on', () => {
  // At the eye's own height, anything short of edge-on still shows its front.
  assert.equal(facesViewer(pieceMatrix(0, 400, 0, 0, 0, 200, 400, 900), 0), true)
  assert.equal(facesViewer(pieceMatrix(0, 400, 0, 1.4, 0, 200, 400, 900), 0), true)
  assert.equal(facesViewer(pieceMatrix(0, 400, 0, -1.4, 0, 200, 400, 900), 0), true)
  assert.equal(facesViewer(pieceMatrix(0, 400, 0, Math.PI, 0, 200, 400, 900), 0), false)
  assert.equal(facesViewer(pieceMatrix(0, 400, 0, -Math.PI * 0.9, 0, 200, 400, 900), 0), false)
  // Far above the eye and tipped toward it, the eye is under the plane: its back shows.
  assert.equal(facesViewer(pieceMatrix(0, 0, 0, 1.4, 0, 200, 400, 900), 0), false)
})

test('a screen turn spins about its centre and then shifts', () => {
  const t = screenTurn(Math.PI / 2, 100, 100, 5, -3)
  const p = mapPoint(t, 110, 100)
  close(p.x, 100 + 5)
  close(p.y, 110 - 3)
  const both = mul3(t, pieceMatrix(0, 0, 0, 0, 0, 0, 0, 900))
  const q = mapPoint(both, 110, 100)
  close(q.x, 105)
  close(q.y, 107)
})

test('an envelope turned about its vertical middle lands where the pinhole projection does', () => {
  const W = 360
  for (const [x0, y0, z0, psi] of [[21, 300, 0, 0], [21, 300, 40, 0.7], [21, 380, 64, Math.PI / 2 - 0.05], [21, 420, 20, 2.4], [21, 437, 0, Math.PI]]) {
    const m = pieceMatrixY(x0, y0, z0, psi, W, 201, 437, 1500)
    for (const [u, v] of [[0, 0], [W, 0], [W / 2, 86], [40, 172], [W, 172]]) {
      const a = u - W / 2
      const want = project(x0 + W / 2 + a * Math.cos(psi), y0 + v, z0 + a * Math.sin(psi), 201, 437, 1500)
      const got = mapPoint(m, u, v)
      close(got.x, want.x, 1e-6)
      close(got.y, want.y, 1e-6)
    }
  }
})

test('turned all the way over, the mirrored back is exactly the flat piece; at rest, a translate', () => {
  const W = 360
  const back = mul3(pieceMatrixY(21, 300, 0, Math.PI, W, 201, 437, 1500), mirrorU(W))
  const flat = pieceMatrix(21, 300, 0, 0, 0, 201, 437, 1500)
  back.forEach((x, i) => close(x, flat[i], 1e-9))
  const rest = pieceMatrixY(21, 300, 0, 0, W, 201, 437, 1500)
  ;[1, 0, 21, 0, 1, 300, 0, 0, 1].forEach((x, i) => close(rest[i], x, 1e-9))
  // the front faces the viewer until edge-on, then the back does
  assert.ok(facesViewer(pieceMatrixY(21, 300, 30, 1.2, W, 201, 437, 1500), 0))
  assert.ok(!facesViewer(pieceMatrixY(21, 300, 30, 1.9, W, 201, 437, 1500), 0))
  assert.ok(facesViewer(mul3(pieceMatrixY(21, 300, 30, 1.9, W, 201, 437, 1500), mirrorU(W)), 0))
})

test('affine() divides out a constant w and leaves real perspective alone', () => {
  const m = pieceMatrix(21, 300, -80, 0, 0, 201, 437, 1500)
  const a = affine(m)
  assert.equal(a[8], 1)
  for (const [u, v] of [[0, 0], [360, 172]]) {
    const p = mapPoint(m, u, v)
    const q = mapPoint(a, u, v)
    close(p.x, q.x, 1e-9)
    close(p.y, q.y, 1e-9)
  }
  const tilted = pieceMatrix(21, 300, -80, 0.4, 0, 201, 437, 1500)
  assert.equal(affine(tilted), tilted)
})

test('invert3 undoes a piece matrix, perspective and all', () => {
  for (const m of [pieceMatrix(21, 300, 40, 1.1, 0, 201, 437, 1500), affine(pieceMatrix(21, 300, -90, 0, 0, 201, 437, 1500)), pieceMatrixY(21, 300, 30, 2.2, 360, 201, 437, 1500)]) {
    const id = mul3(m, invert3(m))
    ;[1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((x, i) => close(id[i] / id[8], x, 1e-9))
  }
  assert.equal(invert3([1, 2, 3, 2, 4, 6, 0, 0, 0]), null)
})

test('planeMatrix is pieceMatrix and pieceMatrixY in their own cases, and projects any plane exactly', () => {
  const same = (m1, m2) => {
    for (const [u, v] of [[0, 0], [360, 0], [180, 86], [40, 172]]) {
      const p = mapPoint(m1, u, v)
      const q = mapPoint(m2, u, v)
      close(p.x, q.x, 1e-6)
      close(p.y, q.y, 1e-6)
    }
  }
  const th = 1.1
  same(planeMatrix([21, 300, 30], [1, 0, 0], [0, Math.cos(th), Math.sin(th)], 201, 437, 1500), pieceMatrix(21, 300, 30, th, 0, 201, 437, 1500))
  const psi = 2.3
  const W = 360
  same(planeMatrix([21 + W / 2 - (W / 2) * Math.cos(psi), 300, 30 - (W / 2) * Math.sin(psi)], [Math.cos(psi), 0, Math.sin(psi)], [0, 1, 0], 201, 437, 1500), pieceMatrixY(21, 300, 30, psi, W, 201, 437, 1500))
  // a tilted, turned plane: every point lands where the pinhole puts it
  const o = [40, 260, -20]
  const a = [0.8, 0.1, -0.59]
  const b = [0.05, 0.9, 0.43]
  const m = planeMatrix(o, a, b, 201, 437, 1500)
  for (const [u, v] of [[0, 0], [100, 50], [300, 160]]) {
    const X = [o[0] + u * a[0] + v * b[0], o[1] + u * a[1] + v * b[1], o[2] + u * a[2] + v * b[2]]
    const want = project(X[0], X[1], X[2], 201, 437, 1500)
    const got = mapPoint(m, u, v)
    close(got.x, want.x, 1e-6)
    close(got.y, want.y, 1e-6)
  }
})
