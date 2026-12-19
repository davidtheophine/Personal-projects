// The Writer's checks. In Node: the record's strand and its frames (groove.js), the row's motion, the
// records' route on the dev server (scratch only), the tape's sound and the audio clock. In headless
// Chrome on the Mac's GPU (a Vite server of its own on a spare port, scratch files, closed after): a
// look's dot share, the page and its framings, recording, and playing a record.
//
//   node scripts/writer-check.mjs              every group
//   node scripts/writer-check.mjs page record  only those
import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const only = process.argv.slice(2)
const groups = []
const group = (name, fn) => groups.push({ name, fn })
const near = (a, b, eps, what) => assert.ok(Math.abs(a - b) <= eps, `${what}: ${a} is not within ${eps} of ${b}`)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')

// The lab's dev server on a spare port, for one group: { url(path), close() }. fresh: the Writer's
// scratch rolls wiped first (a group that records or plays starts with no rolls). bench: the rig's
// scratch pattern is the Bench (one plate, every tone its own clear figure), which the recording and
// playing checks were measured on; the Writer plays the rig's pattern.
async function startLab({ fresh = false, bench = false } = {}) {
  const { mkdirSync, rmSync, writeFileSync } = await import('node:fs')
  if (fresh) for (const d of ['scratch', 'scratch-roll-trash']) rmSync(join(root, '.lab', 'writer', d), { recursive: true, force: true })
  if (bench) {
    const { TEMPLATES } = await import('../src/patterns/design.js')
    const dir = join(root, '.lab', 'patterns', 'scratch')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'state.json'), JSON.stringify({ version: 1, current: TEMPLATES[0].design }))
  }
  const { createServer } = await import('vite')
  const { createServer: netServer } = await import('node:net')
  const port = await new Promise((ok) => {
    const s = netServer()
    s.listen(0, '127.0.0.1', () => {
      const p = s.address().port
      s.close(() => ok(p))
    })
  })
  const server = await createServer({ root, configFile: join(root, 'vite.config.js'), server: { port, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' })
  await server.listen()
  return { url: (path) => `http://127.0.0.1:${port}${path}`, close: () => server.close() }
}

// Headless Chrome on the Mac's GPU (AGENTS.md), muted, a fresh profile: run fn(browser), then close.
// args: more flags (the fake mic's, for a group that records from it).
async function withChrome(fn, { args = [] } = {}) {
  const { default: puppeteer } = await import('puppeteer-core')
  const { rmSync } = await import('node:fs')
  const profile = '/tmp/cymatics-writer-check-profile'
  rmSync(profile, { recursive: true, force: true })
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
    userDataDir: profile,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--window-size=1200,800', ...args],
  })
  try {
    return await fn(browser)
  } finally {
    await browser.close().catch(() => {})
    try {
      browser.process()?.kill('SIGKILL')
    } catch {}
  }
}

// --- the record's strand: one spiral at a constant surface speed (groove.js) ------------------------
group('groove', async () => {
  const G = await import('../src/writer/groove.js')
  near(G.radiusAt(0), G.R_OUT, 1e-12, 'the strand starts at its outer radius')
  near(G.radiusAt(G.LENGTH), G.R_IN, 1e-9, 'and ends at the run-out')
  for (const s of [0, 1.7, 120, 400, G.LENGTH]) near(G.lengthAt(G.radiusAt(s)), s, 1e-9, `lengthAt(radiusAt(${s}))`)
  assert.ok(G.R_OUT + G.LANE / 2 < G.RECORD_R - 0.2, 'the outer turn is clear of the edge')
  assert.ok(G.R_IN - G.LANE / 2 > G.LABEL_R + 0.5, 'the inner turn is clear of the label')
  // a take writes a good part of a record, not a sliver at its rim: a minute fills over a third of it,
  // and it still holds a couple of minutes (it stops by itself when it's full)
  assert.ok(60 / G.CAPACITY >= 0.35, `a minute's take covers ${((60 / G.CAPACITY) * 100).toFixed(0)}% of a record`)
  assert.ok(G.CAPACITY >= 2 * 60, `a record holds ${(G.CAPACITY / 60).toFixed(1)} min`)
  assert.ok(G.TILE >= 0.85, 'a figure is big enough to read in the close view (≥ 0.85 cm)')
  near(G.CAPACITY, G.LENGTH / G.SPEED, 1e-9, 'its capacity is its length at its speed')
  assert.ok(G.TILE < G.LANE, 'a print fits its strand')
  // constant surface speed: an s-step turns the strand by step ÷ r
  for (const s of [0, 200, 500]) {
    const r = G.radiusAt(s)
    near((G.angleAt(s + 0.01) - G.angleAt(s)) * r, 0.01, 1e-5, `the strand at ${s} cm turns by its length over its radius`)
  }
  near(G.angleAt(G.LENGTH), (2 * Math.PI * (G.R_OUT - G.R_IN)) / G.LANE, 1e-9, 'one turn per lane')
  // a point of the record finds its place on the strand (which starts at STRAND_START on the label)
  for (const s of [0.3, 47.2, 180, 333.3, G.LENGTH - 0.5]) {
    const r = G.radiusAt(s)
    const a = G.STRAND_START + G.angleAt(s)
    for (const across of [0, 0.25, -0.3]) {
      const p = G.strandAt((r + across) * Math.cos(a), (r + across) * Math.sin(a))
      near(p.s, s, 1e-6, `strandAt finds s = ${s} (across ${across})`)
      near(p.across, across, 1e-6, `and how far across (${across})`)
    }
    const turn = G.strandAt((r - G.LANE) * Math.cos(a), (r - G.LANE) * Math.sin(a))
    near(turn.across, 0, 1e-6, 'a lane further in is the next turn’s middle')
    near(turn.s, G.lengthAt(r - G.LANE), 1e-6, 'one turn on')
  }
  // the platter puts the strand at s under the head, and turns clockwise (seen from above) at SPEED ÷ r
  for (const s of [0, 90, 410]) {
    const rot = G.platterAngle(s)
    const a = G.STRAND_START + G.angleAt(s) + rot
    near(Math.cos(a), Math.cos(G.HEAD_ANGLE), 1e-9, `the strand at ${s} cm lies under the head (cos)`)
    near(Math.sin(a), Math.sin(G.HEAD_ANGLE), 1e-9, `the strand at ${s} cm lies under the head (sin)`)
    const w = (G.platterAngle(s + G.SPEED * 0.01) - rot) / 0.01
    assert.ok(w < 0, 'clockwise')
    near(-w, G.SPEED / G.radiusAt(s), 1e-4, `its angular speed at ${s} cm`)
  }
  // a record seated at the strand's start stands upright, its label level, as it does in the row (spin 0):
  // the strand starts on the label where the head is
  near(Math.cos(G.platterAngle(0)), 1, 1e-12, 'a record seated at the strand’s start stands upright (cos)')
  near(Math.sin(G.platterAngle(0)), 0, 1e-12, 'a record seated at the strand’s start stands upright (sin)')
  // the strand is a string of frames (David, 2026-12-14: "a ring of the same pattern… actively printing
  // frame by frame"): every PITCH cm holds a print TILE square, one after another with a hairline of
  // groove between, and no sound line
  assert.ok(G.PITCH >= G.TILE && G.PITCH - G.TILE <= 0.15, `frames follow one another (a gap of ${(G.PITCH - G.TILE).toFixed(2)} cm)`)
  assert.ok(G.FRAME_T <= 1 / 3, `at least three frames a second, so the movement shows (${(1 / G.FRAME_T).toFixed(1)})`)
  near(G.FRAME_T, G.PITCH / G.SPEED, 1e-12, 'a frame is its pitch at the speed')
  for (const k of [0, 1, 17, 200]) {
    near(G.tileEnd(k) - G.tileStart(k), G.TILE, 1e-12, `frame ${k} is TILE long`)
    assert.equal(G.tileAt(G.tileStart(k) + G.TILE / 2), k, `the strand in frame ${k}'s middle is frame ${k}`)
    near(G.tileStart(k + 1) - G.tileStart(k), G.PITCH, 1e-12, 'one PITCH to the next')
  }
  assert.equal(G.tilesFor(0), 0, 'nothing printed yet')
  assert.equal(G.tilesFor(G.tileStart(0) / G.SPEED), 0, 'the head at frame 0’s start has printed nothing')
  assert.equal(G.tilesFor(G.tileStart(0) / G.SPEED + 0.01), 1, 'into frame 0')
  assert.equal(G.tilesFor(G.tileEnd(4) / G.SPEED), 5, 'five frames once the head leaves frame 4')
  assert.ok(G.tilesFor(G.CAPACITY) <= G.TILES, 'a full record’s frames all have a place')
  // which picture each frame shows
  const fresh = G.layersFor({ duration: 10, frames: G.tilesFor(10), frameT: G.FRAME_T })
  assert.equal(fresh.length, G.tilesFor(10), 'a frame each')
  assert.ok(fresh.every((j, k) => j === k), 'a take printed frame by frame: frame k is picture k')
  const short = G.layersFor({ duration: 10, frames: 5, frameT: G.FRAME_T })
  assert.ok(short.every((j, k) => j === (k < 5 ? k : -1)), 'a frame with no picture shows none')
  // an older take kept a print a figure (at its cuts): each repeats along the frames its figure held
  const cuts = [0, 1.5, 4.2, 9.9]
  const old = G.layersFor({ duration: 9.9, frames: 3, cuts })
  assert.equal(old.length, G.tilesFor(9.9), 'every frame of its strand')
  old.forEach((j, k) => {
    const t = (G.tileStart(k) + G.TILE / 2) / G.SPEED
    const want = t < 1.5 ? 0 : t < 4.2 ? 1 : 2
    assert.equal(j, want, `frame ${k} (at ${t.toFixed(2)} s) repeats print ${want}`)
  })
  assert.ok([0, 1, 2].every((j) => old.includes(j)), 'every print shows')
  assert.ok(G.layersFor({ duration: 5, frames: 0, cuts: [0, 5] }).every((j) => j === -1), 'no pictures: no prints')
  // a take whose pictures came at another rate maps by time
  const slow = G.layersFor({ duration: 6, frames: 3, frameT: 2 })
  slow.forEach((j, k) => assert.equal(j, Math.min(2, Math.floor((G.tileStart(k) + G.TILE / 2) / G.SPEED / 2)), `frame ${k} at another rate`))
  near(G.timeAt(G.sAt(7.3)), 7.3, 1e-12, 'timeAt(sAt(t))')
})

// --- the row of records: drag, flick, settle (carousel.js) ------------------------------------------
group('row', async () => {
  const { Row, slot, VISIBLE } = await import('../src/writer/carousel.js')
  const run = (R, s) => {
    for (let t = 0; t < s; t += 1 / 120) R.step(1 / 120)
  }
  const R = new Row()
  R.setCount(6)
  assert.equal(R.focus, 0, 'it opens on the blank')
  R.go(3)
  run(R, 1.5)
  near(R.pos, 3, 1e-3, 'go(3) comes to rest on 3')
  near(R.vel, 0, 1e-2, 'and stops')
  // a drag moves it with the hand, a flick carries on and rests on a record
  R.grab()
  R.drag(-0.6)
  near(R.pos, 2.4, 1e-9, 'a drag moves it with the hand')
  R.release(4)
  run(R, 2)
  assert.ok(Math.abs(R.pos - Math.round(R.pos)) < 1e-3 && R.pos > 2.4, `a flick carries it on and rests on a record (${R.pos})`)
  assert.ok(R.pos <= 5 + 1e-6, 'never past the last')
  // past either end it gives a little, then comes back
  R.go(0)
  run(R, 1.5)
  R.grab()
  R.drag(-3)
  assert.ok(R.pos > -0.5 && R.pos < 0, `past the first it gives a little (${R.pos})`)
  R.release(0)
  run(R, 1.5)
  near(R.pos, 0, 1e-3, 'and comes back')
  R.nudge(1)
  run(R, 1.5)
  near(R.pos, 1, 1e-3, 'an arrow steps one')
  R.setCount(2)
  run(R, 1.5)
  near(R.pos, 1, 1e-3, 'fewer records keep it in range')
  R.setCount(1)
  run(R, 1.5)
  near(R.pos, 0, 1e-3, 'down to the blank')
  // where each sits (v11; David: "the one in the center to be the focused one, so it's completely flat,
  // while the other ones are almost stacked and turn vertically… as you move them, the one in focus
  // should always turn to face"): a cover flow
  const { RECORD_R } = await import('../src/writer/groove.js')
  const deg = (r) => (r * 180) / Math.PI
  const a = slot(0)
  near(a.yaw, 0, 1e-12, 'the record in focus faces you square')
  for (const o of [1, 2, 3, 4]) {
    const r = slot(o)
    const l = slot(-o)
    assert.ok(r.yaw < 0 && l.yaw > 0, `the rest turn toward the middle (${o}: ${deg(r.yaw).toFixed(0)}°, ${deg(l.yaw).toFixed(0)}°)`)
    assert.ok(Math.abs(r.yaw) >= (60 * Math.PI) / 180 && Math.abs(r.yaw) <= (75 * Math.PI) / 180, `turned well round, never edge-on (${o}: ${deg(Math.abs(r.yaw)).toFixed(0)}°)`)
    near(r.x, -l.x, 1e-9, 'either side alike')
    near(r.yaw, -l.yaw, 1e-9, 'either side turned alike')
    assert.ok(a.z > r.z + 5, `the record in focus stands well forward of the stacks (${a.z.toFixed(1)} against ${r.z.toFixed(1)} cm)`)
  }
  assert.ok(slot(1).x > 0 && slot(2).x > slot(1).x && slot(3).x > slot(2).x, 'in order along the row')
  // seen from the front, the record in focus stands clear of the stacks (the first stacked one's near
  // rim against its own)
  const clear = slot(1).x - RECORD_R * Math.cos(slot(1).yaw) - RECORD_R
  assert.ok(clear >= 5, `the record in focus stands clear of the stacks (${clear.toFixed(1)} cm between their rims)`)
  const pitch = slot(3).x - slot(2).x
  assert.ok(pitch > 0 && pitch < 0.25 * 2 * RECORD_R, `almost stacked: ${pitch.toFixed(1)} cm apart past the first (a record is ${2 * RECORD_R} cm)`)
  near(slot(4).x - slot(3).x, pitch, 1e-9, 'evenly')
  // as the row moves, the record nearest the middle turns to face you: the further from it, the more
  // turned, up to the stacks' turn
  for (let o = 0.05; o < 1; o += 0.05) assert.ok(Math.abs(slot(o).yaw) > Math.abs(slot(o - 0.05).yaw), `the nearer the middle, the squarer (${o.toFixed(2)})`)
  near(slot(1.5).yaw, slot(1).yaw, 1e-9, 'in the stacks they all turn alike')
  // no stall where a record leaves the stack for the middle: its speed along the row is about the same
  // either side of the stack's edge
  const vIn = (slot(1).x - slot(0.98).x) / 0.02
  const vOut = (slot(1.02).x - slot(1).x) / 0.02
  assert.ok(vIn > 0.75 * vOut && vIn < 1.33 * vOut, `no stall at the stack's edge (${vIn.toFixed(1)} against ${vOut.toFixed(1)} cm a record)`)
  // and no record ever passes through its neighbour, at any place along the row: two discs cross where
  // the line their planes meet on runs through both (a margin for the rim and the float)
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
  const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]
  const scale = (p, k) => [p[0] * k, p[1] * k, p[2] * k]
  const disc = (o) => {
    const s = slot(o)
    return { c: [s.x, 0, s.z], n: [Math.sin(s.yaw), 0, Math.cos(s.yaw)] }
  }
  const crosses = (A, B, R) => {
    const d = cross(A.n, B.n)
    const dd = dot(d, d)
    if (dd < 1e-10) return Math.abs(dot(sub(B.c, A.c), A.n)) < 0.6
    const p = scale(cross(sub(scale(B.n, dot(A.n, A.c)), scale(A.n, dot(B.n, B.c))), d), 1 / dd)
    const u = scale(d, 1 / Math.sqrt(dd))
    const chord = (c) => {
      const w = sub(p, c)
      const b = dot(w, u)
      const q = dot(w, w) - b * b
      if (q > R * R) return null
      const h = Math.sqrt(R * R - q)
      return [-b - h, -b + h]
    }
    const x = chord(A.c)
    const y = chord(B.c)
    return !!(x && y && x[0] < y[1] && y[0] < x[1])
  }
  const through = []
  for (let pos = 0; pos <= 3; pos += 0.005)
    for (let i = 0; i < 5; i++) if (crosses(disc(i - pos), disc(i + 1 - pos), RECORD_R + 0.4)) through.push(`${i}|${i + 1} at ${pos.toFixed(3)}`)
  assert.deepEqual(through.slice(0, 6), [], 'no record ever passes through its neighbour as the row moves')
  assert.ok(slot(VISIBLE + 1.5).hidden && !slot(VISIBLE - 0.5).hidden, 'far ones are out of the picture')
  // and a record leaves the picture, or comes into it, only where nothing of it shows (the review: hidden
  // the moment it passed VISIBLE, it popped out while it still filled 17% of the picture): its last pose
  // before it's hidden is out of view or behind the records in front of it, at 16:10 and at 21:9
  const THREE = await import('three')
  const { WriterScene, rowPose } = await import('../src/writer/scene.js')
  const { RIM, THICK } = await import('../src/writer/record.js')
  const at = (o) => {
    const p = rowPose(o)
    return { c: new THREE.Vector3(p.x, p.y, p.z), n: new THREE.Vector3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), u: new THREE.Vector3(Math.cos(p.yaw), 0, -Math.sin(p.yaw)) }
  }
  const UPV = new THREE.Vector3(0, 1, 0)
  for (const aspect of [1.6, 2.33]) {
    const f = WriterScene.prototype.framing.call({}, 'row', aspect)
    const cam = new THREE.PerspectiveCamera(f.fov, aspect, 1, 5000)
    cam.position.set(f.target.x + f.dist * Math.cos(f.el) * Math.sin(f.az), f.target.y + f.dist * Math.sin(f.el), f.target.z + f.dist * Math.cos(f.el) * Math.cos(f.az))
    cam.lookAt(f.target)
    cam.updateMatrixWorld()
    // the last of each stack in place is whole in the picture: its near edge, turned toward you, isn't
    // cut by the frame (the review: the span was measured in the target plane, so at 16:10 it was)
    let cut = 0
    for (const sign of [1, -1]) {
      const e = at(sign * VISIBLE)
      for (let j = 0; j < 96; j++) {
        const t = (2 * Math.PI * j) / 96
        for (const side of [-1, 1]) {
          const P = e.c.clone().addScaledVector(e.u, RECORD_R * Math.cos(t)).addScaledVector(UPV, RECORD_R * Math.sin(t)).addScaledVector(e.n, (side * THICK) / 2)
          const V = P.project(cam)
          cut = Math.max(cut, Math.abs(V.x) - 0.99)
        }
      }
    }
    assert.ok(cut <= 0, `at ${aspect}:1 the last of each stack is whole in the picture (its edge ${(cut * 50).toFixed(1)}% of the width past the frame’s margin)`)
    for (const sign of [1, -1]) {
      let last = 0
      for (let i = 0; i <= (VISIBLE + 3) * 100; i++) if (!slot((sign * i) / 100).hidden) last = i / 100
      const it = at(sign * last)
      const front = []
      for (let k = 1; last - k > -1e-9; k++) front.push(at(sign * (last - k)))
      const P = new THREE.Vector3()
      const V = new THREE.Vector3()
      const dir = new THREE.Vector3()
      const q = new THREE.Vector3()
      let seen = 0
      let n = 0
      for (const side of [-1, 1])
        for (let i = 1; i <= 12; i++)
          for (let j = 0; j < 48; j++) {
            const r = (RECORD_R * i) / 12 // (out to the rim bead's edge, on both faces' height: a hair generous)
            const t = (2 * Math.PI * j) / 48
            P.copy(it.c).addScaledVector(it.u, r * Math.cos(t)).addScaledVector(UPV, r * Math.sin(t)).addScaledVector(it.n, side * (THICK / 2 + RIM.lip))
            n++
            V.copy(P).project(cam)
            if (Math.abs(V.x) > 1 || Math.abs(V.y) > 1) continue
            dir.copy(P).sub(cam.position)
            const L = dir.length()
            dir.divideScalar(L)
            const hid = front.some((d) => {
              const den = dir.dot(d.n)
              if (Math.abs(den) < 1e-6) return false
              const s = q.copy(d.c).sub(cam.position).dot(d.n) / den
              return s > 0 && s < L - 1e-3 && q.copy(cam.position).addScaledVector(dir, s).distanceTo(d.c) <= RECORD_R
            })
            if (!hid) seen++
          }
      assert.equal(seen, 0, `at ${aspect}:1 the record ${last.toFixed(2)} ${sign > 0 ? 'right' : 'left'} of the focus is hidden while ${((100 * seen) / n).toFixed(0)}% of it still shows`)
    }
  }
})

// --- a record is a solid thing: its edge a rounded bead standing a hair proud of its faces, which
// catches the light all the way round (v11: "be 3D objects"), never over the strand ------------------
group('rim', async () => {
  const THREE = await import('three')
  const { rimGeometry, faceGeometry, THICK, RIM } = await import('../src/writer/record.js')
  const { RECORD_R, R_OUT, LANE } = await import('../src/writer/groove.js')
  const g = rimGeometry()
  const pos = g.getAttribute('position')
  const nor = g.getAttribute('normal')
  // the profile: the lathe's first meridian (its points at angle 0 lie on +x)
  const prof = []
  for (let i = 0; i < pos.count; i++) if (Math.abs(pos.getZ(i)) < 1e-9 && pos.getX(i) > 0) prof.push({ r: pos.getX(i), y: pos.getY(i), nr: nor.getX(i), ny: nor.getY(i) })
  if (prof.length && prof[0].y < prof[prof.length - 1].y) prof.reverse() // read it from the face round to the back
  assert.ok(prof.length >= 12, `the bead is a smooth profile (${prof.length} points)`)
  const rs = prof.map((p) => p.r)
  const ys = prof.map((p) => p.y)
  near(Math.max(...rs), RECORD_R, 1e-6, 'it reaches the record’s edge')
  assert.ok(Math.max(...ys) > 0.02 && Math.min(...ys) < -THICK - 0.02, `it stands proud of both faces (${Math.max(...ys).toFixed(3)} … ${Math.min(...ys).toFixed(3)} cm)`)
  const first = prof[0]
  const last = prof[prof.length - 1]
  assert.ok(Math.abs(first.r - RIM.r0) < 1e-6 && Math.abs(first.y) < 1e-6, `it starts where the face ends (${first.r}, ${first.y})`)
  assert.ok(Math.abs(last.r - RIM.r0) < 1e-6 && Math.abs(last.y + THICK) < 1e-6, `and ends where the back begins (${last.r}, ${last.y})`)
  // its normals turn from up, through outward, to down, without a facet
  const ang = prof.map((p) => Math.atan2(p.ny, p.nr))
  near(ang[0], Math.PI / 2, 0.35, 'it leaves the face turned up')
  near(ang[ang.length - 1], -Math.PI / 2, 0.35, 'and meets the back turned down')
  let worst = 0
  for (let i = 1; i < ang.length; i++) worst = Math.max(worst, Math.abs(ang[i] - ang[i - 1]))
  assert.ok(worst < (30 * Math.PI) / 180, `the light runs round it without a facet (the largest step ${((worst * 180) / Math.PI).toFixed(0)}°)`)
  // the faces meet it, and the strand stays clear of it
  const face = faceGeometry(false)
  face.computeBoundingSphere()
  near(face.boundingSphere.radius, RIM.r0, 1e-3, 'the face runs out to the bead')
  assert.ok(RIM.r0 >= R_OUT + LANE / 2, `the bead lies outside the strand (${RIM.r0} against ${R_OUT + LANE / 2} cm)`)
  assert.ok(g.getAttribute('position').count > 0 && new THREE.Box3().setFromBufferAttribute(pos).max.x <= RECORD_R + 1e-6, 'and nothing of it reaches past the edge')
})

// --- the machine's finishes (v11: "explore some color there. It doesn't just have to be white"): a
// few curated colourways, each whole (the column, the plinth and head, the keys and their symbols, the
// rail), all different, never orange, the symbols readable on their keys -------------------------------
group('finish', async () => {
  const THREE = await import('three')
  const { FINISHES, setFinish, materials } = await import('../src/writer/materials.js')
  assert.ok(FINISHES.length >= 4 && FINISHES.length <= 6, `a few finishes to choose from (${FINISHES.length})`)
  const hsl = (hex) => {
    const c = new THREE.Color(hex)
    const o = {}
    c.getHSL(o, THREE.SRGBColorSpace)
    return o
  }
  const lum = (hex) => {
    const c = new THREE.Color(hex) // linear
    return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b
  }
  for (const f of FINISHES) {
    for (const part of ['body', 'trim', 'keys', 'rail', 'ink']) assert.ok(f[part] !== undefined, `${f.label}: has its ${part}`)
    assert.ok(f.label && f.line && f.key, `${f.key}: a name and a line that says what it is`)
    for (const part of ['body', 'trim', 'keys', 'rail']) {
      const h = hsl(f[part])
      const deg = h.h * 360
      assert.ok(!(deg >= 15 && deg <= 45 && h.s > 0.45), `${f.label}'s ${part} isn't orange (hue ${deg.toFixed(0)}°, S ${h.s.toFixed(2)})`)
    }
    const [a, b] = [lum(f.keys), lum(f.ink)].sort((x, y) => y - x)
    assert.ok((a + 0.05) / (b + 0.05) >= 3, `${f.label}: the keys' symbols read on them (${((a + 0.05) / (b + 0.05)).toFixed(1)}:1)`)
  }
  for (let i = 0; i < FINISHES.length; i++)
    for (let j = i + 1; j < FINISHES.length; j++) {
      // (measured as shown, in sRGB: linear values crowd the dark colours together)
      const p = new THREE.Color(FINISHES[i].body).getRGB({}, THREE.SRGBColorSpace)
      const q = new THREE.Color(FINISHES[j].body).getRGB({}, THREE.SRGBColorSpace)
      const d = Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b)
      assert.ok(d > 0.08, `${FINISHES[i].label} and ${FINISHES[j].label} look different (${d.toFixed(3)})`)
    }
  assert.equal(FINISHES[0].key, 'silver', 'Silver first: the machine as it was')
  // setting one recolours the shared materials: the column, the plinth and head, the keys, the rail
  const M = materials()
  for (const f of FINISHES) {
    setFinish(f.key)
    assert.equal(M.brushed.color.getHex(), new THREE.Color(f.body).getHex(), `${f.label}: the column`)
    assert.equal(M.graphite.color.getHex(), new THREE.Color(f.trim).getHex(), `${f.label}: the plinth and the head`)
    assert.equal(M.keys.color.getHex(), new THREE.Color(f.keys).getHex(), `${f.label}: the keys`)
    assert.equal(M.satin.color.getHex(), new THREE.Color(f.rail).getHex(), `${f.label}: the rail`)
  }
  setFinish('nonsense')
  assert.equal(M.brushed.color.getHex(), new THREE.Color(FINISHES[0].body).getHex(), 'an unknown finish falls back to Silver')
})

// --- the head on the record (v11b, David: "make the head that prints onto the vinyl actually overlap
// the vinyl… at one point, and then we can focus on that, perhaps to show it being printed"): the print
// point at its top edge, inside its width, nothing of it over the point (the frames rise from it in
// view); its screen under that edge; its travel clear of the column; parked off the record ------------
group('head', async () => {
  const { DECK, HUB, HEAD_PARK } = await import('../src/writer/turntable.js')
  const { HEAD_ANGLE, R_IN, R_OUT, RECORD_R } = await import('../src/writer/groove.js')
  const H = DECK.head // its edges in cm from the print point: left, right (x), y0, y1 (y)
  const S = DECK.screen
  assert.ok(H.left < -0.3 && H.right > 0.3, `the head overlaps the strand at the print point (from ${H.left} to ${H.right} cm across it)`)
  assert.ok(H.y1 <= 0 && H.y1 >= -0.2, `the print point is at the head’s top edge (${H.y1} cm): nothing of the head over it, so what it prints rises in view`)
  assert.ok(H.right >= H.r, `the print point is on the straight of that edge, not its rounded corner (${H.right} cm from the head’s end, corners ${H.r})`)
  const half = S.s / 2 + S.bezel
  assert.ok(S.x - half >= H.left + 0.15 && S.x + half <= H.right - 0.15 && S.y - half >= H.y0 + 0.15 && S.y + half <= H.y1 - 0.15, 'the screen sits on the head’s face, under the print point’s edge, with room round it')
  const x = (r) => HUB.x + r * Math.cos(HEAD_ANGLE)
  for (const r of [R_OUT, (R_OUT + R_IN) / 2, R_IN]) assert.ok(x(r) + H.right <= HUB.x - DECK.column.w / 2 - 0.25, `at ${r.toFixed(1)} cm the head clears the column (its end at ${(x(r) + H.right).toFixed(2)} cm)`)
  // David (v11b): the head should "actually overlap the vinyl", not sit "toward the side". His takes
  // run 22–67 s, on the outermost turns, so at least half its face is over the disc at every radius of
  // a take, the first turn included (from the spindle: the print point at r along the head's line, the
  // head's edges from it)
  const over = (r) => {
    const cx = r * Math.cos(HEAD_ANGLE)
    const cy = r * Math.sin(HEAD_ANGLE)
    let n = 0
    for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) {
      const px = cx + H.left + ((H.right - H.left) * (i + 0.5)) / 64
      const py = cy + H.y0 + ((H.y1 - H.y0) * (j + 0.5)) / 64
      if (Math.hypot(px, py) <= RECORD_R) n++
    }
    return n / 64 ** 2
  }
  for (let k = 0; k <= 12; k++) {
    const r = R_OUT - ((R_OUT - R_IN) * k) / 12
    assert.ok(over(r) >= 0.5, `at ${r.toFixed(2)} cm only ${(100 * over(r)).toFixed(0)}% of the head is over the record: it sits beside it, not on it`)
  }
  assert.ok(x(HEAD_PARK) + H.right <= -RECORD_R - 0.25, `parked, the head is off the record (its end at ${(x(HEAD_PARK) + H.right).toFixed(2)} cm)`)
  assert.ok(x(HEAD_PARK) + H.left >= DECK.boom.x0, 'and still on its rail')
  const rail = DECK.boom.y - HUB.y
  assert.ok(rail - DECK.boom.h / 2 >= H.y0 + 0.2 && rail + DECK.boom.h / 2 <= H.y1 - 0.2, `the rail runs through the head (at ${rail.toFixed(2)} cm)`)
})

// --- the sparks: kept to the record's face inside the machine, never thrown into it ---------------
group('sparks', async () => {
  const THREE = await import('three')
  const { Sparks } = await import('../src/writer/sparks.js')
  const S = new Sparks()
  const N = S.p0.count
  const face = new THREE.Vector3(0, 0, 1)
  const at = new THREE.Vector3(1.5, 14.3, 0.2)
  const along = new THREE.Vector3(-1, 0, 0)
  // the aim deck.js uses (v10: out of the face, along the strand straight up past the head, no face
  // given), then one along the face, one across it
  const aims = [
    { normal: face, along: new THREE.Vector3(0, 1, 0) },
    { normal: new THREE.Vector3(-0.9, 0.42, 0).normalize(), along, face },
    { normal: new THREE.Vector3(1, 0, 0), along, face },
  ]
  for (const [i, aim] of aims.entries()) {
    const { normal } = aim
    const start = S.next
    const count = 300
    S.burst(at, 0, { count, seed: i + 1, ...aim })
    let behind = 0
    let into = 0
    let out = 0
    for (let j = 0; j < count; j++) {
      const q = (start + j) % N
      const p = new THREE.Vector3(S.p0.getX(q), S.p0.getY(q), S.p0.getZ(q)).sub(at)
      const v = new THREE.Vector3(S.v0.getX(q), S.v0.getY(q), S.v0.getZ(q))
      if (p.dot(face) <= 0) behind++
      if (v.dot(face) < 0) into++
      out += v.dot(face) / v.length()
    }
    assert.equal(behind, 0, `every spark starts in front of the face (aim ${i}: ${behind} of ${count} behind it)`)
    assert.equal(into, 0, `and none flies into it (aim ${i}: ${into} of ${count})`)
    // aimed along the face (as the deck aims them), they skate along it
    if (Math.abs(normal.dot(face)) < 0.1) assert.ok(out / count <= 0.2, `they fly along it, hardly out of it (aim ${i}: ${(out / count).toFixed(2)} of their speed out)`)
  }
  // the head sits on the record under the spot (v11b): no spark flies into it, through the gap behind it
  // or out of its front (the review: 44% went through it, 21% came out over its face), and the burst
  // still reads as one, most of its sparks living a tenth of a second or more
  const { HUB, headBox } = await import('../src/writer/turntable.js')
  const { HEAD_ANGLE, R_IN, R_OUT } = await import('../src/writer/groove.js')
  const up = new THREE.Vector3(Math.sin(HEAD_ANGLE), -Math.cos(HEAD_ANGLE), 0) // deck.js ALONG
  for (const r of [R_OUT, R_IN]) {
    const spot = new THREE.Vector3(HUB.x + r * Math.cos(HEAD_ANGLE), HUB.y + r * Math.sin(HEAD_ANGLE), HUB.z)
    const box = headBox(spot)
    assert.ok(box.max.y < spot.y && box.max.y > spot.y - 0.2 && box.min.z <= HUB.z, 'the head’s box is under the spot, from the record’s face out')
    const start = S.next
    const count = 300
    S.burst(spot, 0, { count, seed: 11, normal: face, along: up, avoid: box })
    const p = new THREE.Vector3()
    let inside = 0
    let lived = 0
    for (let j = 0; j < count; j++) {
      const q = (start + j) % N
      const life = S.life.getY(q)
      if (life >= 0.1) lived++
      for (let a = 0; a <= life; a += 1 / 480) {
        if (box.containsPoint(S.at(q, a, p))) {
          inside++
          break
        }
      }
    }
    assert.equal(inside, 0, `at ${r.toFixed(1)} cm no spark flies into the head (${inside} of ${count} did)`)
    assert.ok(lived / count >= 0.5, `and it still reads as a burst (${((100 * lived) / count).toFixed(0)}% live 0.1 s or more)`)
  }
})

// --- the tall window's waveform (scope.js): the sound runs up the glass as it comes, holds when
// nothing plays, a quiet sound still fills it -------------------------------------------------------
group('scope', async () => {
  const { Scope, SCOPE } = await import('../src/writer/scope.js')
  const sr = 48000
  const buf = new Float32Array(8192)
  const S = new Scope(4, 7)
  const sing = (amp, f, t0) => {
    for (let i = 0; i < buf.length; i++) buf[i] = amp * Math.sin((2 * Math.PI * f * (t0 * sr + i - buf.length)) / sr)
  }
  let t = 0
  for (let k = 0; k < 60; k++) {
    t += 1 / 60
    sing(0.5, 220, t)
    S.feed(buf, sr, 1 / 60, true)
  }
  const pushed = S.rows.reduce((n, v, i) => n + (i % 2 === 1 && v > 0.5 ? 1 : 0), 0)
  assert.ok(Math.abs(pushed - SCOPE.rate) <= 1, `a second of sound is ${SCOPE.rate} rows up the glass (${pushed})`)
  assert.ok(S.rows[0] < -0.8 && S.rows[1] > 0.8, `a steady tone swings nearly the glass's width (${S.rows[0].toFixed(2)} … ${S.rows[1].toFixed(2)})`)
  near(S.rows[2 * (SCOPE.rate + 4)], 0, 1e-9, 'rows from before the sound are still empty')
  const held = S.rows.slice()
  for (let k = 0; k < 30; k++) S.feed(buf, sr, 1 / 60, false)
  assert.deepEqual([...S.rows], [...held], 'while nothing plays it holds still')
  buf.fill(0)
  for (let k = 0; k < 12; k++) S.feed(buf, sr, 1 / 60, true)
  assert.ok(Math.abs(S.rows[0]) < 1e-6 && Math.abs(S.rows[1]) < 1e-6, 'silence draws nothing but the spine')
  assert.ok(S.rows[2 * 8 + 1] > 0.8, 'and the sound before it rises on up the glass')
  const quiet = new Scope(4, 7)
  t = 0
  for (let k = 0; k < 360; k++) {
    t += 1 / 60
    sing(0.01, 330, t)
    quiet.feed(buf, sr, 1 / 60, true)
  }
  assert.ok(quiet.rows[1] > 0.4, `a quiet room still draws a waveform you can read (${quiet.rows[1].toFixed(2)})`)
  assert.ok(S.shift >= 0 && S.shift < 1, 'the newest row is on its way into its place')
  // derivatives are undefined in divergent flow (Apple GPUs return garbage at a branch's edge)
  const main = S.mesh.material.fragmentShader.slice(S.mesh.material.fragmentShader.indexOf('void main'))
  assert.ok(main.lastIndexOf('fwidth(') < main.indexOf('if ('), 'the glass’s shader takes every derivative before its first branch')
  // and the dock's words for the whole machine say what its glass shows: the sound alone (v11: the plate
  // is on the head's screen; the review found the hint still promising the plate there)
  const { readFileSync } = await import('node:fs')
  const jsx = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../src/writer/Writer.jsx'), 'utf8')
  const wide = /\bwide: '([^']*)'/.exec(jsx)?.[1] ?? ''
  assert.ok(/tall glass/.test(wide) && !/plate/.test(wide), `the Whole machine hint names only the sound on the tall glass ("${wide}")`)
})

// --- the saved rolls, on the dev server (scratch only) -------------------------------------------
group('rolls', async () => {
  const { existsSync, readdirSync, rmSync } = await import('node:fs')
  const scratch = join(root, '.lab', 'writer', 'scratch')
  const trash = join(root, '.lab', 'writer', 'scratch-roll-trash')
  rmSync(scratch, { recursive: true, force: true })
  rmSync(trash, { recursive: true, force: true })
  const server = await startLab()
  const url = (path) => server.url(`/__lab/writer/rolls${path}?scratch=1`)
  const json = async (r) => {
    assert.ok(r.ok, `${r.url}: ${r.status} ${await r.clone().text()}`)
    return r.json()
  }
  try {
    const entry = { id: 'test-roll-1', name: 'Test', frames: 2, recordedAt: '2026-12-10T12:00:00.000Z' }
    await json(await fetch(url(''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ add: entry }) }))
    let list = await json(await fetch(url('')))
    assert.equal(list.items[0]?.id, 'test-roll-1', 'the new roll is first')
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64')
    const wav = Buffer.alloc(52)
    wav.write('RIFF', 0)
    wav.write('WAVE', 8)
    for (const [file, body, type] of [
      ['f0000.png', png, 'image/png'],
      ['m0000.png', png, 'image/png'],
      ['figure.png', png, 'image/png'],
      ['audio.wav', wav, 'audio/wav'],
    ]) {
      const put = await fetch(url(`/test-roll-1/${file}`), { method: 'PUT', headers: { 'Content-Type': type }, body })
      assert.ok(put.ok, `PUT ${file}: ${put.status}`)
      const got = Buffer.from(await (await fetch(url(`/test-roll-1/${file}`))).arrayBuffer())
      assert.ok(got.equals(body), `${file} comes back as it went`)
    }
    const notPng = await fetch(url('/test-roll-1/f0001.png'), { method: 'PUT', body: Buffer.from('hello') })
    assert.equal(notPng.status, 400, 'a .png that is not a PNG is refused')
    const badFile = await fetch(url('/test-roll-1/evil.js'), { method: 'PUT', body: Buffer.from('x') })
    assert.equal(badFile.status, 400, 'only pictures, masks, the figure and audio')
    const badId = await fetch(url('/Bad%20Id/f0000.png'), { method: 'PUT', body: png })
    assert.equal(badId.status, 400, 'a bad id is refused')
    await json(await fetch(url(''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ update: { id: 'test-roll-1', clips: [1] } }) }))
    list = await json(await fetch(url('')))
    assert.deepEqual(list.items[0].clips, [1], 'an update merges into the entry')
    assert.equal(list.items[0].name, 'Test', 'and keeps the rest')
    const del = await fetch(url('/test-roll-1'), { method: 'DELETE' })
    assert.ok(del.ok, `DELETE: ${del.status}`)
    list = await json(await fetch(url('')))
    assert.equal(list.items.length, 0, 'deleted from the index')
    assert.ok(existsSync(trash) && readdirSync(trash).some((n) => n.startsWith('test-roll-1-')), 'its folder is in the trash')
    await json(await fetch(url(''), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ restore: list.items[0] ?? { ...entry, clips: [1] } }) }))
    list = await json(await fetch(url('')))
    assert.equal(list.items[0]?.id, 'test-roll-1', 'restored')
    const back = await fetch(url('/test-roll-1/f0000.png'))
    assert.ok(back.ok, 'its files came back from the trash')
  } finally {
    await server.close()
    rmSync(scratch, { recursive: true, force: true })
    rmSync(trash, { recursive: true, force: true })
  }
})

// --- the tape's sound: play, play backwards, follow the hand, stop -------------------------------
group('tape', async () => {
  const { TapeCore } = await import('../src/writer/tapeCore.js')
  const fs = 8000
  const x = new Float32Array(fs * 4)
  for (let i = 0; i < x.length; i++) x[i] = i / fs // a ramp: the sample read is the time read
  const core = new TapeCore([x], fs)
  const out = [new Float32Array(8000)]
  core.play(1)
  core.render(out, 8000)
  near(core.position, 1.0, 1e-3, 'a second played')
  near(out[0][7999], 1.0, 0.01, 'reading where it is')
  const back = [new Float32Array(800)]
  core.play(-1)
  core.render(back, 800)
  near(core.position, 0.9, 1e-3, 'a tenth of a second backwards')
  assert.ok(back[0][799] < back[0][100], 'backwards, the ramp reads down')
  near(back[0][799], 0.9, 0.01, 'reading where it is, backwards')
  // follow the hand to 0.5 s: critically damped, so it never overshoots
  const step = [new Float32Array(100)]
  let last = core.position
  for (let i = 0; i < 40; i++) {
    core.follow(0.5)
    core.render(step, 100)
    assert.ok(core.position <= last + 1e-9, `following back to 0.5 never turns round (${core.position})`)
    last = core.position
  }
  near(core.position, 0.5, 0.01, 'it got there')
  // let go and spin up to play speed over a quarter second
  core.play(1, 0.25)
  core.render([new Float32Array(1000)], 1000)
  assert.ok(core.speed > 0.2 && core.speed < 0.8, `half way through the spin-up the speed is between (${core.speed})`)
  core.render([new Float32Array(2000)], 2000)
  near(core.speed, 1, 1e-6, 'then plays at speed')
  // stopped: the tape holds still and falls silent (a still tape makes no sound)
  const held = core.position
  const quiet = [new Float32Array(1000)]
  core.hold()
  core.render(quiet, 1000)
  near(core.position, held, 1e-4, 'holding still')
  for (let i = 500; i < 1000; i++) assert.equal(quiet[0][i], 0, 'silent once stopped')
  // past the end: it stops there
  core.seek(3.99)
  core.play(1)
  const end = [new Float32Array(800)]
  core.render(end, 800)
  near(core.position, 4, 1e-9, 'stops at the end')
  assert.ok(core.ended, 'and says so')
  assert.equal(end[0][799], 0, 'silent past the end')
  // stereo out of a mono tape: both channels
  const two = [new Float32Array(10), new Float32Array(10)]
  core.seek(1)
  core.play(1)
  core.render(two, 10)
  assert.equal(two[1][9], two[0][9], 'a mono tape plays on both channels')
})

// --- a dot look drawn with share s draws that share of its dots (Particles.render({ share })) ------
// In the rig, on its own figure held still: a sparse dot look (one grain in 64, each dot a pixel, on
// a 2048 px square, so the dots barely touch), by the pixels it lights. The default draws exactly as
// share 1 (the rig and the Look Lab don't change).
// --- the audio clock between its steps: currentTime moves a block (8 quanta, 21 ms) at a time, and a
// read while the audio thread renders a block's quanta sees it part-way through them; the output's
// timestamp moves as one -----------------------------------------------------------------------------
group('clock', async () => {
  const { AudioClock } = await import('../src/writer/clock.js')
  const SR = 48000
  const Q = 128 / SR
  const BLOCK_MS = (8 * 128 * 1000) / SR
  const AHEAD = 12 // quanta currentTime runs ahead of the frame being heard
  let P = 1000 // performance.now(), ms
  let stall = Infinity // blocks stop coming then
  const ctx = {
    state: 'running',
    // block n is asked for at n·BLOCK_MS and its quanta rendered over the next 0.8 ms
    get currentTime() {
      const n = Math.floor(Math.min(P, stall) / BLOCK_MS)
      const k = Math.min(8, Math.floor((Math.min(P, stall) - n * BLOCK_MS) / 0.1))
      return (n * 8 + k) * Q
    },
    getOutputTimestamp() {
      const n = Math.floor(Math.min(P, stall) / BLOCK_MS)
      return { contextTime: (n * 8 + 8 - AHEAD) * Q, performanceTime: n * BLOCK_MS }
    },
  }
  const real = Object.getOwnPropertyDescriptor(performance, 'now')
  Object.defineProperty(performance, 'now', { value: () => P, configurable: true, writable: true })
  try {
    const clock = new AudioClock(ctx)
    // reads all through the blocks, mid-burst included (a pseudo-random spread, seeded)
    let seed = 7
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648)
    const reads = []
    for (let i = 0; i < 600; i++) {
      P += 2 + 14 * rnd()
      const ct = ctx.currentTime
      reads.push({ c: clock.now(), ct, p: P })
    }
    const warm = reads.filter((r) => r.p > 1600) // (its offset learnt)
    const lead = warm.map((r) => r.c - r.p / 1000)
    const spread = Math.max(...lead) - Math.min(...lead)
    const short = reads.filter((r) => r.ct < (Math.floor(r.p / BLOCK_MS) * 8 + 8) * Q - 1e-9).length
    assert.ok(short > 10, `(${short} of the reads land mid-burst)`)
    assert.ok(spread < 1e-6, `it runs on with real time, mid-burst too (spread ${(spread * 1000).toFixed(3)} ms)`)
    assert.ok(reads.every((r) => r.c >= r.ct - 1e-12), 'never behind currentTime')
    // a stalled context stops it, at most 50 ms past currentTime
    stall = P
    const ct = ctx.currentTime
    P += 300
    near(clock.now(), ct + 0.05, 1e-9, 'stalled, it stops 50 ms on')
    // not running: currentTime as it is
    ctx.state = 'suspended'
    near(clock.now(), ctx.currentTime, 1e-12, 'suspended, currentTime')
  } finally {
    if (real) Object.defineProperty(performance, 'now', real)
    else delete performance.now
  }
})

// --- a clip's analysis (clipAnalysis.js), run as a file starts recording while the camera comes in:
// it works in slices of a few ms, so the page keeps its frames ---------------------------------------
group('clip', async () => {
  const { analyseClip, LANE_BINS } = await import('../src/patterns/clipAnalysis.js')
  const { bestMoment, momentAt } = await import('../src/engine/twin.js')
  const fs = 48000
  const x = new Float32Array(12 * fs)
  // a line that steps to a new note every half second, with a click on each step
  for (let i = 0; i < x.length; i++) {
    const t = i / fs
    const n = Math.floor(t * 2)
    const f = 220 * 2 ** (((n * 5) % 12) / 12)
    x[i] = 0.3 * Math.sin(2 * Math.PI * f * t) + 0.1 * Math.sin(4 * Math.PI * f * t) + (t - n / 2 < 0.004 ? 0.5 : 0)
  }
  // a slice is the time from one yield (a setTimeout) to the next
  const real = globalThis.setTimeout
  let mark = performance.now()
  let longest = 0
  let slices = 0
  globalThis.setTimeout = (fn, ms, ...rest) => {
    longest = Math.max(longest, performance.now() - mark)
    slices++
    return real(() => {
      mark = performance.now()
      fn(...rest)
    }, ms)
  }
  let a
  try {
    a = await analyseClip(x, fs)
  } finally {
    globalThis.setTimeout = real
  }
  longest = Math.max(longest, performance.now() - mark)
  assert.equal(a.bins, LANE_BINS, 'a column for each of the timeline’s bins')
  near(a.duration, 12, 1e-9, 'its length')
  assert.ok(a.beats.length >= 18, `it hears a beat at the steps (${a.beats.length})`)
  const pitched = a.pitch.filter((f) => f > 0).length / a.bins
  assert.ok(pitched > 0.7, `and their pitch (${(pitched * 100).toFixed(0)}% of the columns)`)
  assert.deepEqual(a.moment, momentAt(x, fs, bestMoment(x, fs)), 'the thumbnails’ moment is the one the twin picks')
  assert.ok(longest < 12, `it works in slices of a few ms, never a frame’s worth at once (the longest ${longest.toFixed(1)} ms of ${slices + 1})`)
  console.log(`  ${slices + 1} slices, the longest ${longest.toFixed(1)} ms; ${a.beats.length} beats; ${(pitched * 100).toFixed(0)}% pitched`)
})

group('share', async () => {
  const lab = await startLab()
  try {
    const lit = await withChrome(async (browser) => {
      const page = await browser.newPage()
      await page.setViewport({ width: 1200, height: 800, deviceScaleFactor: 1 })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(lab.url('/rig.html?scratch=1'), { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction('window.__rigView?.particles && window.__rigView.frames > 30', { timeout: 60000 })
      assert.deepEqual(errors, [], 'the rig runs without errors')
      return page.evaluate(async () => {
        const E = await import('/src/render/Engine.js')
        const { lookDesign } = await import('/src/patterns/look.js')
        const { lookOf } = await import('/src/looks/design.js')
        const v = window.__rigView
        v.hold = true // the sand stands still: every picture is of the same grains
        const look = lookOf(lookDesign('inks'))
        Object.assign(look, { shine: 0, stride: 64, size: 0.001, ground: [0, 0, 0] })
        const N = 2048
        v.sand.prepare()
        const count = async (opts) => {
          const img = await E.snapshot((target, size) => v.particles.render({ look, target, rect: { x: 0, y: 0, ...size }, fit: 0.9, time: 0, plates: Math.max(1, v.nPlates), ...opts }), { width: N, height: N, as: 'imageData' })
          let n = 0
          for (let i = 0; i < img.data.length; i += 4) if (img.data[i] | img.data[i + 1] | img.data[i + 2]) n++
          return n
        }
        const out = { plain: await count({}), one: await count({ share: 1 }), part: await count({ share: 0.32 }), none: await count({ share: 0 }), place: v.particles.u.uPlace.value }
        v.hold = false
        return out
      })
    })
    assert.equal(lit.place, 0, 'the look places a dot at each grain')
    assert.ok(lit.one > 2000, `the dots light pixels (${lit.one})`)
    assert.equal(lit.plain, lit.one, 'no share draws exactly as share 1')
    near(lit.part / lit.one, 0.32, 0.03, 'share 0.32 lights about 0.32 of the pixels')
    assert.equal(lit.none, 0, 'share 0 draws nothing')
    console.log(`  share 0.32 lit ${lit.part} of ${lit.one} pixels (${(lit.part / lit.one).toFixed(3)})`)
  } finally {
    await lab.close()
  }
})

// --- the page: the row at rest with the machine whole under it, the deck and close framings (the
// record's curve across half the picture), the live plate in every look, and every label's name whole
group('page', async () => {
  // no pattern in the rig's scratch state either (a rig page opened on scratch saves its own there)
  const { rmSync } = await import('node:fs')
  rmSync(join(root, '.lab', 'patterns', 'scratch', 'state.json'), { force: true })
  const lab = await startLab({ fresh: true })
  try {
    const r = await withChrome(async (browser) => {
      const page = await browser.newPage()
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 })
      const errors = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
      await page.goto(lab.url('/writer.html?scratch=1'), { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction('window.__writer && window.__writerView?.frames > 30 && window.__writer.deck.loaded', { timeout: 60000 })
      const out = await page.evaluate(async () => {
        const E = await import('/src/render/Engine.js')
        const { LOOK_KEYS } = await import('/src/patterns/look.js')
        const { DECK, HUB } = await import('/src/writer/turntable.js')
        const groove = await import('/src/writer/groove.js')
        const { RECORD_R, R_OUT } = groove
        const { GROOVE_GLSL, LABEL_NAME, fitArc, nameFace } = await import('/src/writer/record.js')
        const W = window.__writer
        const D = W.deck
        const v = window.__writerView
        const sc = v.scene
        const V = sc.camera.position.constructor
        const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
        const until = async (fn, what, ms = 12000) => {
          const t0 = performance.now()
          while (!fn()) {
            if (performance.now() - t0 > ms) throw new Error(`timed out waiting for ${what} (state ${W.state()}, view ${sc.view} ${sc.viewAt})`)
            await wait(30)
          }
        }
        const settled = (name) => until(() => sc.view === name && sc.viewAt >= 1, `the ${name} framing`)
        // the record's shader finds the strand where groove.js does: 48 points over the face, through its
        // GLSL strandAt on a float target, against the JS one (points near a turn's edge are left out)
        const strands = (() => {
          const G = groove
          const pts = []
          const angles = [...Array.from({ length: 12 }, (_, i) => (i / 12) * 2 * Math.PI + 0.13), G.STRAND_START - 0.02, G.STRAND_START + 0.02] // and either side of the strand's start
          for (const a of angles)
            for (const r of [G.R_IN + 0.3, 8.9, 11.6, G.R_OUT - 0.2]) {
              const js = G.strandAt(r * Math.cos(a), r * Math.sin(a))
              if (Math.abs(js.across) < 0.4) pts.push({ x: r * Math.cos(a), y: r * Math.sin(a), js })
            }
          const cv = new OffscreenCanvas(pts.length, 1)
          const gl = cv.getContext('webgl2')
          gl.getExtension('EXT_color_buffer_float')
          const sh = (type, src) => {
            const o = gl.createShader(type)
            gl.shaderSource(o, src)
            gl.compileShader(o)
            if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o))
            return o
          }
          const prog = gl.createProgram()
          gl.attachShader(prog, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { vec2 q = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0); }'))
          gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float;\nprecision highp int;\n${GROOVE_GLSL}\nuniform vec2 uP[${pts.length}];\nout vec4 o;\nvoid main() { o = vec4(strandAt(uP[int(gl_FragCoord.x)]), 1.0); }`))
          gl.linkProgram(prog)
          gl.useProgram(prog)
          gl.uniform2fv(gl.getUniformLocation(prog, 'uP'), pts.flatMap((p) => [p.x, p.y]))
          const tex = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, pts.length, 1)
          gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
          gl.viewport(0, 0, pts.length, 1)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          const px = new Float32Array(pts.length * 4)
          gl.readPixels(0, 0, pts.length, 1, gl.RGBA, gl.FLOAT, px)
          return pts.map((p, i) => ({ js: [p.js.s, p.js.across], glsl: [px[i * 4], px[i * 4 + 1]] }))
        })()
        const box = (pts) => {
          const q = pts.map((p) => sc.project(p))
          return { x0: Math.min(...q.map((p) => p[0])), x1: Math.max(...q.map((p) => p[0])), y0: Math.min(...q.map((p) => p[1])), y1: Math.max(...q.map((p) => p[1])) }
        }
        // the machine's bounding box (the upright turntable, base to arch)
        const B = DECK.bounds
        const machine = () => box([0, 1, 2, 3, 4, 5, 6, 7].map((i) => new V(i & 1 ? B.x1 : B.x0, i & 2 ? B.y1 : B.y0, i & 4 ? B.z1 : B.z0)))
        const rimOf = (rec) => {
          rec.group.updateWorldMatrix(true, true)
          return box(Array.from({ length: 64 }, (_, i) => new V(RECORD_R * Math.cos((i / 64) * 2 * Math.PI), 0, RECORD_R * Math.sin((i / 64) * 2 * Math.PI)).applyMatrix4(rec.group.matrixWorld)))
        }
        // the share of the page the record covers (a grid of picks)
        const cover = () => {
          let n = 0
          let hit = 0
          for (let y = 15; y < innerHeight; y += 30)
            for (let x = 15; x < innerWidth; x += 30) {
              n++
              if (sc.pick(x, y)?.kind === 'record') hit++
            }
          return hit / n
        }
        await settled('row')
        await wait(300)
        const out = { state: W.state(), pattern: window.__rig.design?.pitch, size: [innerWidth, innerHeight], strands }
        out.row = { machine: machine(), focus: rimOf(D.focused.record), blank: D.focused.entry === null }
        // the record in focus faces the camera square (its face's normal against the way to the camera)
        const facing = (it) => {
          const g = it.record.group
          g.updateWorldMatrix(true, false)
          const n = new V(0, 1, 0).transformDirection(g.matrixWorld)
          return n.dot(sc.camera.position.clone().sub(new V().setFromMatrixPosition(g.matrixWorld)).normalize())
        }
        out.row.facing = facing(D.focused)
        // the blank onto the platter: the turntable face on
        out.loaded = await D.open(D.items[0])
        await settled('deck')
        out.deck = { state: W.state(), machine: machine(), rim: box(Array.from({ length: 64 }, (_, i) => new V(HUB.x + RECORD_R * Math.cos((i / 64) * 2 * Math.PI), HUB.y + RECORD_R * Math.sin((i / 64) * 2 * Math.PI), HUB.z))), spin: D.deckSpin }
        // the keys on its face pick as themselves
        out.picks = Object.fromEntries(['key', 'play', 'eject'].map((k) => [k, sc.pick(...W.point(k))?.kind ?? null]))
        // the pattern once, on the head; the tall glass all waveform (v11: "we're seeing the pattern twice")
        const T = sc.turntable
        const sm = T.scope.mesh
        sm.updateWorldMatrix(true, false)
        sm.geometry.computeBoundingBox()
        const scopeBox = sm.geometry.boundingBox.clone().applyMatrix4(sm.matrixWorld).getSize(new V())
        out.glassShow = { monitor: !!T.monitor, scopeH: scopeBox.y, stripH: DECK.strip.y1 - DECK.strip.y0, head: sc.glassRect().height }
        // in at the head on the first turn, as it writes: the screen, the head, the record's lower half
        await D.moveHead(R_OUT, 0.01)
        sc.setView('close', 0.01)
        await settled('close')
        await wait(200)
        const [sx, sy] = sc.project(sc.turntable.spot)
        out.close = { spot: { x: sx, y: sy }, glass: sc.glassRect(), cover: cover() }
        // the head sits on the record at the print point: the spot in view, the head over the strand just
        // under it, the record (what's printed, rising) just over it
        const Sp = sc.turntable.spot
        const kindAt = (dy) => sc.pick(...sc.project(new V(Sp.x, Sp.y + dy, Sp.z)))?.kind ?? null
        out.close.on = { at: kindAt(0.15), under: kindAt(-1.6), over: kindAt(1.6) }
        // and the dock, awake, sits clear of the head's screen (the review measured 1–23 px; the screen,
        // centred under the point, sits lower)
        window.__writer.wake()
        await wait(600)
        out.close.dockTop = document.querySelector('.writer-dock')?.getBoundingClientRect().top ?? 0
        // nothing that casts a shadow stands between the frame under the head and the key light
        const { KEY } = await import('/src/writer/space.js')
        const shown = (o) => {
          for (let q = o; q; q = q.parent) if (!q.visible) return false
          return true
        }
        const onRecord = (o) => {
          for (let q = o; q; q = q.parent) if (q.userData?.record) return true
          return false
        }
        const casters = []
        sc.scene.traverse((o) => o.isMesh && o.castShadow && shown(o) && !onRecord(o) && casters.push(o))
        const rc = sc.ray(innerWidth / 2, innerHeight / 2)
        const S = sc.turntable.spot
        out.shaded = []
        // (the frame as it comes out from under the head's edge: its part under the edge is out of
        // sight, behind the head, which casts its shadow down and away from it)
        for (const dx of [-0.4, 0, 0.4])
          for (const dy of [0, 0.2, 0.4]) {
            rc.set(new V(S.x + dx, S.y + dy, S.z + 0.01), KEY)
            const hit = rc.intersectObjects(casters, false)[0]
            if (hit) out.shaded.push([dx, dy, hit.object.parent?.name || hit.object.name || '?'])
          }
        // every look draws a figure in the head's glass (the live picture's mean light, read back)
        out.light = {}
        const buf = new Uint8Array(1024 * 1024 * 4)
        for (const k of LOOK_KEYS) {
          W.look(k)
          const f0 = v.frames
          await until(() => v.frames > f0 + 12, `${k} to draw`)
          await E.getRenderer().readRenderTargetPixelsAsync(v.plateTarget, 0, 0, 1024, 1024, buf)
          let sum = 0
          for (let i = 0; i < buf.length; i += 16) sum += buf[i] + buf[i + 1] + buf[i + 2]
          out.light[k] = sum / (3 * 255 * (buf.length / 16))
        }
        out.lamp = sc.turntable.lit
        await D.back()
        await until(() => W.state() === 'row', 'the row again')
        // a label's name: whole, on its arc, as big as fits
        await document.fonts.load(nameFace(60))
        const g = new OffscreenCanvas(8, 8).getContext('2d')
        const pxcm = 1024 / 10
        const room = LABEL_NAME.arc * LABEL_NAME.r * pxcm
        out.labels = ['Song', 'Mic 15:19', 'writer-song', 'A very long recording from the kitchen table', 'IMG_20261210_194233_take_two', 'Bonobo - Kerala (Official Video) [HD] remastered 2026 extended mix'].map((t) => {
          const size = fitArc(g, t, nameFace, LABEL_NAME.r * pxcm, LABEL_NAME.arc, LABEL_NAME.big * pxcm, LABEL_NAME.min * pxcm)
          g.font = nameFace(size)
          return { t, size, width: g.measureText(t).width, room, big: LABEL_NAME.big * pxcm }
        })
        return out
      })
      // the machine's finishes in the dock (v11: "explore some color there"): a swatch each; the pointer on
      // one shows it on the machine and says what it is, off the swatches the kept one comes back, a click keeps it
      const pause = (ms) => new Promise((ok) => setTimeout(ok, ms))
      const now = () =>
        page.evaluate(() => ({
          kept: window.__writer.finish(),
          shown: window.__writerView.scene.turntable.finish,
          hint: document.querySelector('.writer-hint')?.textContent ?? '',
          checked: [...document.querySelectorAll('.writer-swatch[aria-checked="true"]')].map((e) => e.getAttribute('aria-label')),
        }))
      await page.evaluate(() => window.__writer.wake())
      await pause(500)
      out.finish = { labels: await page.$$eval('.writer-swatch', (els) => els.map((e) => e.getAttribute('aria-label'))) }
      const sw = await page.$$('.writer-swatch')
      if (sw.length >= 5) {
        out.finish.start = await now()
        await sw[2].hover()
        await pause(150)
        out.finish.hover = await now()
        await page.mouse.move(720, 160) // off the dock, over the row
        await pause(150)
        out.finish.left = await now()
        await sw[4].click()
        await pause(150)
        out.finish.clicked = await now()
        // the swatches go while the pointer rests on one (the blank opened with Enter): the kept one comes back
        await sw[2].hover()
        await pause(150)
        await page.keyboard.press('Enter')
        await page.waitForFunction(() => window.__writer.state() !== 'row', { timeout: 5000 })
        await pause(150)
        out.finish.gone = await now()
        await page.evaluate(() => window.__writer.finish('silver'))
      }
      return { ...out, errors }
    })
    const [W, H] = r.size
    assert.deepEqual(r.errors, [], 'the Writer runs without errors')
    assert.ok(r.strands.length >= 36, `the strand compared at ${r.strands.length} points`)
    const off = r.strands.filter((q) => Math.abs(q.glsl[0] - q.js[0]) > 2e-3 || Math.abs(q.glsl[1] - q.js[1]) > 1e-3)
    assert.deepEqual(off, [], 'the record’s shader finds the strand where groove.js does (its s and how far across)')
    assert.equal(r.state, 'row', 'it opens on the row')
    assert.ok(['snap', 'fold', 'foldSnap'].includes(r.pattern), `with no pattern in the rig, it plays the first preset (pitch ${r.pattern}), not the Bench`)
    assert.ok(r.row.blank, 'the blank is in focus')
    const p = r.row.machine
    assert.ok(p.x0 >= 8 && p.x1 <= W - 8 && p.y0 >= 8 && p.y0 < H - 8, `the machine stands under the row, side to side on the page, its arch in view (${JSON.stringify(p)})`)
    const f = r.row.focus
    assert.ok(f.x0 >= 0 && f.x1 <= W && f.y0 >= 0, `the record in focus is whole on the page (${JSON.stringify(f)})`)
    assert.ok(f.y1 < p.y0, `and over the machine (its foot at ${f.y1.toFixed(0)} px, the machine's top at ${p.y0.toFixed(0)})`)
    assert.ok(r.loaded, 'the blank comes onto the platter')
    assert.ok(r.row.facing > 0.99, `the record in focus faces you square (${r.row.facing.toFixed(4)})`)
    assert.equal(r.deck.state, 'ready', 'ready to record')
    const d = r.deck.rim
    assert.ok(d.x0 >= 0 && d.x1 <= W && d.y0 >= 0 && d.y1 <= H, `the record on the platter is whole on the page (${JSON.stringify(d)})`)
    const m = r.deck.machine
    assert.ok(m.x0 >= 0 && m.x1 <= W && m.y0 >= 0 && m.y1 <= H, `and so is the whole machine (${JSON.stringify(m)})`)
    assert.deepEqual(r.picks, { key: 'key', play: 'play', eject: 'eject' }, 'the record, play and eject keys pick as themselves')
    assert.equal(r.glassShow.monitor, false, 'the pattern isn’t shown twice: no plate on the tall glass')
    assert.ok(r.glassShow.scopeH >= 0.88 * r.glassShow.stripH, `the waveform runs the tall glass’s whole height (${r.glassShow.scopeH.toFixed(1)} of ${r.glassShow.stripH.toFixed(1)} cm)`)
    assert.ok(r.glassShow.head >= 0.075 * H, `the head’s screen is the pattern in focus, even on the whole machine (${r.glassShow.head.toFixed(0)} of ${H} px)`)
    near(Math.cos(r.deck.spin), 1, 1e-6, `a blank seated at the strand’s start stands upright, its label level (spin ${r.deck.spin.toFixed(3)})`)
    const s = r.close.spot
    assert.ok(s.x > 0.1 * W && s.x < 0.9 * W && s.y > 0.1 * H && s.y < 0.9 * H, `close in, the laser's spot is well inside the picture (${s.x.toFixed(0)}, ${s.y.toFixed(0)})`)
    const g = r.close.glass
    assert.ok(g.x >= 0 && g.y >= 0 && g.x + g.width <= W && g.y + g.height <= H, `and the head's glass is whole (${JSON.stringify(g)})`)
    assert.deepEqual(r.close.on, { at: 'record', under: 'head', over: 'record' }, 'the head sits on the record at the print point: the strand under it behind the head, the point and what rises from it in view')
    assert.deepEqual(r.shaded, [], 'nothing casts a shadow on the frame under the head: the key light reaches it')
    assert.ok(r.close.cover >= 0.3, `the record's lower half fills a good part of the picture (${(r.close.cover * 100).toFixed(0)}%)`)
    assert.ok(g.height >= 0.12 * H, `and the screen is big enough to read (${g.height.toFixed(0)} of ${H} px)`)
    assert.ok(r.close.dockTop >= g.y + g.height + 6, `and the dock, awake, sits clear of it (its top at ${r.close.dockTop.toFixed(0)} px, the screen's foot at ${(g.y + g.height).toFixed(0)})`)
    for (const [k, l] of Object.entries(r.light)) assert.ok(l > 0.02, `${k} draws a figure in the glass (mean ${l.toFixed(3)})`)
    const { FINISHES } = await import('../src/writer/materials.js')
    assert.deepEqual(r.finish.labels, FINISHES.map((f) => f.label), 'the dock in the row shows a swatch for each of the machine’s finishes')
    assert.deepEqual([r.finish.start.kept, r.finish.start.shown, r.finish.start.checked], ['silver', 'silver', ['Silver']], 'it starts in Silver, its swatch ringed')
    assert.deepEqual([r.finish.hover.shown, r.finish.hover.kept], ['cobalt', 'silver'], 'the pointer on a swatch shows that finish on the machine, without keeping it')
    assert.ok(r.finish.hover.hint.startsWith('Cobalt.'), `and says what it is (“${r.finish.hover.hint}”)`)
    assert.equal(r.finish.left.shown, 'silver', 'off the swatches, the kept finish comes back')
    assert.deepEqual([r.finish.clicked.kept, r.finish.clicked.shown, r.finish.clicked.checked], ['oxblood', 'oxblood', ['Oxblood']], 'a click keeps it, and rings its swatch')
    assert.deepEqual([r.finish.gone.shown, r.finish.gone.hint.includes('Cobalt')], ['oxblood', false], `the swatches gone from under the pointer, the kept finish comes back and its words go (shown ${r.finish.gone.shown}, “${r.finish.gone.hint}”)`)
    assert.equal(r.lamp, false, 'the key’s light is out when nothing records')
    for (const l of r.labels) {
      assert.ok(l.width <= l.room + 0.5, `“${l.t}” stays on its arc (${l.width.toFixed(0)} of ${l.room.toFixed(0)} px at ${l.size} px)`)
      if (l.t.length <= 12) assert.ok(l.size >= l.big - 0.5, `a short name as big as it goes (“${l.t}” at ${l.size} px)`)
    }
    console.log(`  close: the record covers ${(r.close.cover * 100).toFixed(0)}% of the picture`)
  } finally {
    await lab.close()
  }
})

// --- recording: the strand written frame by frame from a file, each frame burned in with a spark,
// the take kept (its frames, its label's figure, its sound) and flown home; Delete and Undo; a take
// under 2 s thrown away ----------------------------------------------------------------------------
group('record', async () => {
  const lab = await startLab({ fresh: true, bench: true })
  try {
    const r = await withChrome(async (browser) => {
      const page = await browser.newPage()
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
      const errors = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
      await page.goto(lab.url('/writer.html?scratch=1'), { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction('window.__writer && window.__writerView?.frames > 30 && window.__writer.deck.loaded', { timeout: 60000 })
      const out = await page.evaluate(async () => {
        const { wavBlob } = await import('/src/audio/AudioIn.js')
        const G = await import('/src/writer/groove.js')
        const { TOO_SHORT } = await import('/src/writer/recorder.js')
        const { frameFile, listRolls, rollFileUrl } = await import('/src/writer/rolls.js')
        const W = window.__writer
        const D = W.deck
        const v = window.__writerView
        const sc = v.scene
        const R = W.recorder
        const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
        const until = async (fn, what, ms = 20000) => {
          const t0 = performance.now()
          while (!(await fn())) {
            if (performance.now() - t0 > ms) throw new Error(`timed out waiting for ${what} (state ${W.state()}, recorder ${R.state})`)
            await wait(25)
          }
        }
        // a tone, quiet but for a loud burst (from a to b s)
        const tone = (secs, [a, b] = [1.5, 3]) => {
          const fs = 48000
          const x = new Float32Array(Math.round(secs * fs))
          for (let i = 0; i < x.length; i++) {
            const t = i / fs
            x[i] = (t >= a && t < b ? 0.6 : 0.02) * Math.sin(2 * Math.PI * 330 * t)
          }
          return URL.createObjectURL(wavBlob(x, fs))
        }
        const bursts = []
        const burst = sc.sparks.burst.bind(sc.sparks)
        // and each spark's path against the head's box where it was thrown (v11b: the head is under the
        // spot; none flies into it)
        const into = { n: 0, of: 0 }
        sc.sparks.burst = (at, t, o) => {
          bursts.push({ rec: R.state, k: R.k, count: o.count })
          const S = sc.sparks
          const start = S.next
          const res = burst(at, t, o)
          const box = sc.turntable.headBox
          const p = new box.min.constructor()
          for (let j = 0; j < o.count; j++) {
            const q = (start + j) % S.p0.count
            into.of++
            for (let a = 0; a <= S.life.getY(q); a += 1 / 480) {
              if (!box.containsPoint(S.at(q, a, p))) continue
              into.n++
              break
            }
          }
          return res
        }
        const out = { TOO_SHORT }
        // every display frame's length and the state on each side of it, from Record to 2.4 s into
        // the take: the moves in never stall (the audio device was once opened mid-zoom, a third of a
        // second)
        const gaps = []
        let gapsOn = true
        {
          let lt = performance.now()
          let ls = W.state()
          const f = () => {
            const t = performance.now()
            const s = W.state()
            gaps.push([t - lt, ls, s])
            lt = t
            ls = s
            if (gapsOn) requestAnimationFrame(f)
          }
          requestAnimationFrame(f)
        }
        out.started = await W.recordFile(tone(6.2), 'tone.wav')
        out.state = W.state()
        out.laser = D.laser
        out.view = sc.view
        out.lamp = sc.turntable.lit
        out.second = await W.record() // Record again while recording: ignored
        // the whole machine is a scroll away in a take: the tall glass in the picture, the waveform
        // rising up it as it records; a scroll in goes back to the head
        out.size = [innerWidth, innerHeight]
        const host = document.querySelector('.writer-canvas')
        const wheel = (dy) => host.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: innerWidth / 2, clientY: innerHeight / 2, bubbles: true, cancelable: true }))
        const dockWords = () => [...document.querySelectorAll('.writer-dock button')].map((b) => b.textContent.trim())
        const T = sc.turntable
        let pushes = 0
        const push0 = T.scope.push.bind(T.scope)
        T.scope.push = (a, b) => {
          pushes++
          return push0(a, b)
        }
        await until(() => sc.view === 'close' && sc.viewAt >= 1, 'the close framing')
        await wait(50)
        out.dockClose = dockWords()
        wheel(240)
        await until(() => sc.view === 'deck' && sc.viewAt >= 1, 'the whole machine, mid-take')
        const p0 = pushes
        await wait(600)
        out.machine = { view: sc.view, state: W.state(), pushes: pushes - p0, scope: sc.glassRect(T.scope.mesh), dock: dockWords() }
        wheel(-240)
        await until(() => sc.view === 'close' && sc.viewAt >= 1, 'back in at the head')
        out.machine.back = sc.view
        T.scope.push = push0
        await until(() => R.time > 2.4, 'the recording to pass 2.4 s')
        gapsOn = false
        // the frames once something was moving: the flight down, the zoom in, the take
        out.moving = gaps.filter(([, before]) => ['loading', 'ready', 'arming', 'recording'].includes(before)).map(([dt, before, after]) => [Math.round(dt), before, after])
        const rec = D.deckItem.record
        out.mid = { k: R.k, s: R.s, left: Array.from({ length: 64 }, (_, k) => k).filter((k) => G.tileEnd(k) <= R.s).length, live: rec.faceMat.uniforms.uLive.value, scan: rec.faceMat.uniforms.uScanMode.value, screen: D.screen().time, time: R.time }
        // the recording clock moves on every display frame by that frame's own time (clock.js)
        out.clock = await new Promise((ok) => {
          const a = []
          let lt = performance.now()
          let lc = R.clock()
          const f = () => {
            const t = performance.now()
            const c = R.clock()
            a.push([t - lt, (c - lc) * 1000])
            lt = t
            lc = c
            if (a.length < 40) requestAnimationFrame(f)
            else ok(a.slice(1))
          }
          requestAnimationFrame(f)
        })
        // the file's end stops it by itself
        await until(() => R.state === 'idle' && W.take(), 'the take')
        const take = W.take()
        out.take = { duration: take.duration, frames: take.frames, frameT: take.frameT, pictures: take.pictures.map((b) => [b.type, b.size]), figure: [take.figure?.type, take.figure?.size], clear: take.clear.length, set: take.set?.n, look: take.look, name: take.name, source: take.source }
        // the frames differ as the plate moves: quiet, then the burst, then quiet again
        const pixels = async (blob) => {
          const c = new OffscreenCanvas(64, 64)
          const g = c.getContext('2d')
          g.drawImage(await createImageBitmap(blob), 0, 0, 64, 64)
          return g.getImageData(0, 0, 64, 64).data
        }
        const at = (t) => Math.min(take.frames - 1, G.tileAt(G.sAt(t)))
        const px = await Promise.all([1.0, 1.25, 2.6, 5.5].map((t) => pixels(take.pictures[at(t)])))
        const diff = (a, b) => {
          let d = 0
          for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
          return d / (a.length / 4) / 3
        }
        out.diff = { calm: diff(px[0], px[1]), burst: diff(px[1], px[2]), after: diff(px[2], px[3]) }
        out.sparks = { printing: bursts.filter((b) => b.rec === 'recording').length, into }
        // home: the newest in the row, after a fresh blank
        await until(() => W.state() === 'row', 'the row again')
        const it = D.items[1]
        out.row = { n: D.items.length, blank: D.items[0].entry === null, name: it?.entry?.name, layers: Array.from(it?.layers ?? []), count: it?.record.count, written: it?.record.written, set: it?.set?.n }
        // kept: the index and its files
        let list = []
        await until(async () => (list = await listRolls()).length > 0, 'the take to be saved')
        const e = list[0]
        out.saved = { frames: e.frames, frameT: e.frameT, figure: e.figure, framePx: e.framePx, duration: e.duration, clear: e.clear?.length, cuts: 'cuts' in e }
        const status = async (f) => (await fetch(rollFileUrl(e.id, f), { cache: 'no-store' })).status
        out.files = { first: await status(frameFile(0)), last: await status(frameFile(e.frames - 1)), figure: await status('figure.png'), audio: await status(e.audio) }
        // Delete, then Undo
        out.removed = await W.remove(e.id)
        out.afterRemove = W.records().length
        out.undone = await W.undo()
        out.afterUndo = W.records().map((x) => x.id)
        // a take under 2 s is thrown away: the blank stays blank
        out.shortStarted = await W.recordFile(tone(1.4, [0, 0]), 'short.wav')
        await until(() => R.state === 'idle' && W.state() === 'ready' && D.error, 'the short take to end')
        out.short = { error: D.error, take: W.take(), count: D.deckItem?.record.count, written: D.deckItem?.record.written, records: W.records().length }
        return out
      })
      return { ...out, errors }
    })
    assert.deepEqual(r.errors, [], 'it records without errors')
    assert.ok(r.started, 'a file starts recording')
    assert.equal(r.state, 'recording', 'recording')
    assert.equal(r.laser, 'write', 'the laser writes')
    assert.equal(r.view, 'close', 'the camera comes in at the head')
    assert.equal(r.lamp, true, 'the key’s light is on')
    assert.equal(r.second, false, 'Record again while recording is ignored')
    const [vw, vh] = r.size
    assert.ok(r.dockClose.includes('Whole machine'), `in a take, the dock offers the whole machine (${r.dockClose.join(' · ')})`)
    assert.equal(r.machine.view, 'deck', 'a scroll out shows the whole machine mid-take')
    assert.equal(r.machine.state, 'recording', 'and it goes on recording')
    assert.ok(r.machine.pushes >= 8, `the waveform rises up the tall glass as it records (${r.machine.pushes} rows in 0.6 s)`)
    const sg = r.machine.scope
    assert.ok(sg.x >= 0 && sg.y >= 0 && sg.x + sg.width <= vw && sg.y + sg.height <= vh && sg.height >= 0.1 * vh, `the tall glass's waveform is in the picture (${JSON.stringify(sg)})`)
    assert.ok(r.machine.dock.includes('Close in'), `and the dock offers the way back in (${r.machine.dock.join(' · ')})`)
    assert.equal(r.machine.back, 'close', 'a scroll in goes back to the head')
    const worst = r.moving.reduce((m, g) => (g[0] > m[0] ? g : m), [0, '', ''])
    assert.ok(r.moving.length > 60, `the moves in were timed (${r.moving.length} frames)`)
    assert.ok(worst[0] < 100, `the moves in to record never stall (a ${worst[0]} ms frame, ${worst[1]} → ${worst[2]})`)
    assert.equal(r.mid.k, r.mid.left, `every frame the head has left is printed (${r.mid.k} of ${r.mid.left} at ${r.mid.s.toFixed(2)} cm)`)
    assert.equal(r.mid.live, r.mid.k, 'the frame it is in is live')
    assert.equal(r.mid.scan, 1, 'the strand under the head is hot')
    near(r.mid.screen, r.mid.time, 0.3, 'the dock shows the recording’s time')
    const steps = r.clock.filter(([dt]) => dt > 4 && dt < 40)
    assert.ok(steps.length >= 30, `the clock was read on display frames (${steps.length})`)
    for (const [dt, dc] of steps) assert.ok(Math.abs(dc - dt) < 6, `the clock moves on with each frame (${dc.toFixed(1)} ms in a ${dt.toFixed(1)} ms frame)`)
    near(r.take.duration, 6.2, 0.05, 'the take is the file’s length')
    const want = Math.ceil((6.2 * 3.4 - 0.05) / 1.0 - 1e-9)
    assert.equal(r.take.frames, want, `a frame every ${r.take.frameT.toFixed(3)} s along the strand (${r.take.frames})`)
    assert.equal(r.take.pictures.length, r.take.frames, 'a picture each')
    assert.ok(r.take.pictures.every(([type, size]) => type === 'image/png' && size > 200), 'each a PNG')
    assert.equal(r.take.figure[0], 'image/png', 'and the label’s figure')
    assert.equal(r.take.clear, r.take.frames, 'each frame’s clearness kept')
    assert.equal(r.take.set, r.take.frames, 'the take’s own frames, cut to size')
    assert.equal(r.take.source, 'file', 'from a file')
    assert.ok(r.diff.burst > r.diff.calm + 0.5, `the strand carries the plate’s movement: the burst changes the frames (${r.diff.burst.toFixed(2)} against ${r.diff.calm.toFixed(2)} in the calm)`)
    assert.ok(r.sparks.printing >= r.take.frames - 2, `a spark for every frame printed (${r.sparks.printing} for ${r.take.frames})`)
    assert.ok(r.sparks.into.of > 100 && r.sparks.into.n === 0, `none of the take’s sparks flies into the head (${r.sparks.into.n} of ${r.sparks.into.of})`)
    assert.equal(r.row.n, 2, 'home: the take and a fresh blank')
    assert.ok(r.row.blank, 'the blank first')
    assert.equal(r.row.name, 'tone', 'the take next, named for its file')
    assert.deepEqual(r.row.layers, Array.from({ length: r.take.frames }, (_, k) => k), 'its strand shows a picture a frame')
    assert.equal(r.row.count, r.take.frames, 'all of them')
    near(r.row.written, 6.2 * 3.4, 1e-6, 'written as far as the take went')
    assert.deepEqual(r.saved, { frames: r.take.frames, frameT: r.take.frameT, figure: 'figure.png', framePx: 256, duration: r.take.duration, clear: r.take.frames, cuts: false }, 'its entry')
    assert.deepEqual(r.files, { first: 200, last: 200, figure: 200, audio: 200 }, 'and its files')
    assert.equal(r.afterRemove, 0, 'Delete takes it out of the row')
    assert.equal(r.undone, true, 'Undo')
    assert.equal(r.afterUndo.length, 1, 'brings it back')
    assert.ok(r.shortStarted, 'a short file starts too')
    assert.equal(r.short.error, r.TOO_SHORT, 'but under 2 s it is thrown away, and says so')
    assert.equal(r.short.take, null, 'no take')
    assert.equal(r.short.count, 0, 'the blank has no frames')
    assert.equal(r.short.written, 0, 'and is blank again')
    assert.equal(r.short.records, 1, 'no record is added')
    console.log(`  ${r.take.frames} frames in ${r.take.duration.toFixed(1)} s; burst ${r.diff.burst.toFixed(1)} vs calm ${r.diff.calm.toFixed(1)}; ${r.sparks.printing} sparks; the longest frame moving in ${worst[0]} ms (${worst[1]} → ${worst[2]}), ${r.moving.filter((g) => g[0] > 34).length} over 34 ms`)
  } finally {
    await lab.close()
  }
})

// --- playing: a record printed frame by frame and an older one (a print a figure), each played in
// its own look, the head reading its strand while the plate re-performs its sound; pause, the end,
// Back (the page's look again) ---------------------------------------------------------------------
group('play', async () => {
  const lab = await startLab({ fresh: true, bench: true })
  try {
    const r = await withChrome(async (browser) => {
      const page = await browser.newPage()
      await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })
      const errors = []
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
      page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
      const ready = 'window.__writer && window.__writerView?.frames > 30 && window.__writer.deck.loaded'
      await page.goto(lab.url('/writer.html?scratch=1'), { waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction(ready, { timeout: 60000 })
      await page.evaluate(async () => {
        const { wavBlob } = await import('/src/audio/AudioIn.js')
        const G = await import('/src/writer/groove.js')
        const { addRoll, frameFile, putRollFile } = await import('/src/writer/rolls.js')
        const png = (k, n) => {
          const c = new OffscreenCanvas(256, 256)
          const g = c.getContext('2d')
          g.fillStyle = '#000'
          g.fillRect(0, 0, 256, 256)
          g.fillStyle = `hsl(${Math.round((k * 300) / n)}, 80%, 60%)`
          g.fillRect(64, 64, 128, 128)
          return c.convertToBlob({ type: 'image/png' })
        }
        const fs = 48000
        const x = new Float32Array(4 * fs)
        for (let i = 0; i < x.length; i++) x[i] = 0.4 * Math.sin((2 * Math.PI * 440 * i) / fs)
        const add = async (entry, n) => {
          for (let k = 0; k < n; k++) await putRollFile(entry.id, frameFile(k), await png(k, n))
          await putRollFile(entry.id, 'audio.wav', wavBlob(x, fs))
          await addRoll(entry)
        }
        await add({ id: 'r-20261211-100000-olda', name: 'Old', recordedAt: '2026-12-11T10:00:00.000Z', duration: 4, frameS: 1.5, frames: 3, framePx: 1024, cuts: [0, 1.5, 3, 4], look: 'night', source: 'mic', audio: 'audio.wav', clips: [] }, 3)
        await add({ id: 'r-20261214-110000-newb', name: 'New', recordedAt: '2026-12-14T11:00:00.000Z', duration: 4, frames: G.tilesFor(4), frameT: G.FRAME_T, framePx: 256, look: 'salt', source: 'file', audio: 'audio.wav', clips: [] }, G.tilesFor(4))
      })
      await page.reload({ waitUntil: 'load', timeout: 60000 })
      await page.waitForFunction(ready, { timeout: 60000 })
      const out = await page.evaluate(async () => {
        const G = await import('/src/writer/groove.js')
        const { session } = await import('/src/patterns/session.js')
        const W = window.__writer
        const D = W.deck
        const wait = (ms) => new Promise((ok) => setTimeout(ok, ms))
        const until = async (fn, what, ms = 20000) => {
          const t0 = performance.now()
          while (!fn()) {
            if (performance.now() - t0 > ms) throw new Error(`timed out waiting for ${what} (state ${W.state()})`)
            await wait(25)
          }
        }
        const byName = (n) => D.items.find((it) => it.entry?.name === n)
        await wait(1500) // their frames onto the GPU
        const out = { order: D.items.map((it) => it.entry?.name ?? null), layers: { New: Array.from(byName('New').layers), Old: Array.from(byName('Old').layers) } }
        W.look('inks')
        out.look0 = session.design.look
        const play = async (name) => {
          const it = byName(name)
          D.row.go(D.items.indexOf(it))
          await wait(700)
          const o = { opened: await D.open(it) }
          await until(() => W.state() === 'playing', `${name} to play`)
          o.look = session.design.look
          await until(() => D.time > 1.3, `${name} past 1.3 s`)
          const u = it.record.faceMat.uniforms
          o.mid = { time: D.time, source: session.source?.kind, playing: session.playing, laser: D.laser, scan: u.uScanMode.value, scanS: u.uScanS.value, live: u.uLive.value, tile: G.tileAt(G.sAt(D.time)), spin: D.deckSpin - D.spin0, want: G.platterAngle(G.sAt(D.time)), gammas: session.plateLive.map((p) => p.gamma || 0) }
          W.toggle()
          o.paused = W.state()
          const t1 = D.time
          await wait(500)
          o.held = D.time - t1
          W.toggle()
          o.resumed = W.state()
          await until(() => W.state() === 'ended', `${name} to end`, 10000)
          o.end = D.time
          await W.back()
          await until(() => W.state() === 'row' && !D.deckItem, `${name} home`)
          o.after = session.design.look
          return o
        }
        out.New = await play('New')
        out.Old = await play('Old')
        // a written record seated but not playing (as after a play that failed): space plays it, as
        // its key does
        const it = byName('New')
        D.row.go(D.items.indexOf(it))
        await wait(700)
        await D.load(it)
        await until(() => W.state() === 'ready', 'New seated')
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true }))
        await until(() => ['opening', 'playing'].includes(W.state()), 'space to play it', 4000).catch(() => {})
        out.spaceReady = W.state()
        await until(() => ['playing', 'ended'].includes(W.state()), 'New to play', 8000).catch(() => {})
        await W.back()
        await until(() => W.state() === 'row' && !D.deckItem, 'New home')
        return out
      })
      return { ...out, errors }
    })
    const G = await import('../src/writer/groove.js')
    assert.deepEqual(r.errors, [], 'it plays without errors')
    assert.deepEqual(r.order, [null, 'New', 'Old'], 'the blank first, then the records newest first')
    const n = G.tilesFor(4)
    assert.deepEqual(r.layers.New, Array.from({ length: n }, (_, k) => k), 'a record printed frame by frame shows a picture a frame')
    assert.deepEqual(r.layers.Old, G.layersFor({ duration: 4, frames: 3, cuts: [0, 1.5, 3, 4] }).reduce((a, x) => [...a, x], []), 'an older one repeats each print along the frames its figure held')
    assert.ok(new Set(r.layers.Old).size === 3 && r.layers.Old.length === n, 'all three prints, round the whole strand')
    for (const [name, look] of [['New', 'salt'], ['Old', 'night']]) {
      const o = r[name]
      assert.ok(o.opened, `${name} opens`)
      assert.equal(o.look, look, `${name} plays in the look it was written in`)
      assert.equal(o.mid.source, 'tape', `${name}: the plate hears its sound`)
      assert.ok(o.mid.playing, `${name}: playing`)
      assert.ok(o.mid.gammas.length > 0 && o.mid.gammas.every((g) => g > 0), `${name}: it drives every plate (${o.mid.gammas.map((g) => g.toFixed(2))})`)
      assert.equal(o.mid.laser, 'read', `${name}: the laser reads`)
      assert.equal(o.mid.scan, 2, `${name}: a scan line on the strand`)
      near(o.mid.scanS, G.sAt(o.mid.time), 1e-6, `${name}: where the head is`)
      assert.equal(o.mid.live, o.mid.tile, `${name}: the frame under the head is live`)
      near(o.mid.spin, o.mid.want, 1e-9, `${name}: the record turns as it was written`)
      assert.equal(o.paused, 'paused', `${name} pauses`)
      assert.ok(Math.abs(o.held) < 0.03, `${name}: paused, its time holds (${o.held.toFixed(3)} s)`)
      assert.equal(o.resumed, 'playing', `${name} plays on`)
      near(o.end, 4, 0.1, `${name} ends at its end`)
      assert.equal(o.after, r.look0, `${name}: Back brings the page's look back`)
    }
    assert.ok(['opening', 'playing'].includes(r.spaceReady), `space plays a record seated on the turntable (state ${r.spaceReady})`)
  } finally {
    await lab.close()
  }
})

// --- run ----------------------------------------------------------------------------------------
let failed = 0
for (const g of groups) {
  if (only.length && !only.includes(g.name)) continue
  try {
    await g.fn()
    console.log(`${g.name} ✓`)
  } catch (e) {
    failed++
    console.log(`${g.name} ✗ ${e?.message || e}`)
  }
}
if (failed) {
  console.log(`${failed} failed`)
  process.exit(1)
}
console.log('all passed')
