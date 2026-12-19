// Turns finger samples into stamp primitives for the GPU (see shaders/stamp.glsl.js).
//
//   SEGMENT  a capsule from (x0,y0) to (x1,y1): carves the groove (MIN into R) and lays a ridge
//            of pushed-up sand along both sides (ADD into A). The ridge uses a window that
//            telescopes across consecutive segments, so a polyline's berm is seamless.
//   PRESS    a fingertip dimple at (x0,y0) with a radial ring of pushed-up sand.
//   MOUND    a soft heap of sand (ADD only), dropped ahead of the finger when it lifts.
//
// Units are pt and seconds. Every primitive carries its own radius, depth and berm amount, so
// changing the sliders mid-stroke only affects what's drawn next.

export const MODE_SEGMENT = 0
export const MODE_PRESS = 1
export const MODE_MOUND = 2

// spacing between segment joints, as a fraction of the brush radius
export const SPACING = 0.35

// How much sand piles up beside a groove. The ridge is PILE x depth high at Pile-up 100%; at the
// default 40% that's about the volume actually dug out of the groove (a little compacts).
export const PILE = 1.6

// faster drags skim the surface a little, slow ones dig in
export function speedDepth(speed) {
  return 1 - 0.28 * Math.min(1, Math.max(0, (speed - 120) / 900))
}

// Phones can't tell how hard a finger presses (no 3D Touch), so pressure is read from time and
// speed instead: it builds while the finger rests or moves slowly and drops on a quick flick.
// Pressure widens and deepens the groove; "Press → size" (pressSize) sets how much.
export const radiusFor = (p, pressure) => (p.brushSize / 2) * (1 + p.pressSize * (0.45 + 0.85 * pressure - 1))
export const depthFor = (p, pressure) => p.depth * (1 + p.pressSize * (0.5 + 0.75 * pressure - 1))
const pressureTarget = (speed) => Math.min(1, Math.max(0.12, 1.05 - (speed - 80) / 650))

export class StrokeBuilder {
  constructor() {
    this.active = null
    this.queue = []
    this.ended = false // a stroke finished since the last drain (the engine collapses then)
  }

  begin(x, y, t, p) {
    const pressure = 0.28 // a first touch is light
    const r = radiusFor(p, pressure)
    const depth = depthFor(p, pressure) * 0.6
    this.active = {
      x, y, lastX: x, lastY: y, lastT: t,
      stillSince: t,
      pressDepth: depth,
      pressure,
      speed: 0, dirX: 0, dirY: 1, moved: 0,
    }
    // the first touch presses a shallow dimple; the stroke's own groove takes over from here
    this.queue.push({ mode: MODE_PRESS, x0: x, y0: y, x1: x, y1: y, r: r * 0.92, depth, berm: p.berm * depth * 0.9 })
  }

  move(x, y, t, p) {
    const s = this.active
    if (!s) return
    const r = radiusFor(p, s.pressure)
    const dx = x - s.lastX
    const dy = y - s.lastY
    const dist = Math.hypot(dx, dy)
    const spacing = Math.max(1.5, r * SPACING)
    s.curX = x
    s.curY = y
    if (dist < spacing) return // wait for enough travel to lay a segment

    const dt = Math.max(1 / 240, t - s.lastT)
    s.speed = s.speed * 0.5 + (dist / dt) * 0.5
    s.dirX = dx / dist
    s.dirY = dy / dist
    // pressure eases toward what this speed suggests: up slowly, down fast
    const target = pressureTarget(s.speed)
    const rate = target > s.pressure ? 2.2 : 8
    s.pressure += (target - s.pressure) * (1 - Math.exp(-rate * dt))
    const depth = depthFor(p, s.pressure) * speedDepth(s.speed)
    const berm = p.berm * depth * PILE
    const n = Math.ceil(dist / spacing)
    for (let i = 0; i < n; i++) {
      const a = i / n
      const b = (i + 1) / n
      this.queue.push({
        mode: MODE_SEGMENT,
        x0: s.lastX + dx * a, y0: s.lastY + dy * a,
        x1: s.lastX + dx * b, y1: s.lastY + dy * b,
        r, depth, berm,
      })
    }
    // the finger bulldozes a heap of sand ahead of itself; the next stretch of groove carves most
    // of it away again, so it rides in front of the finger and is left as the end mound
    const ahead = r * 0.95
    this.queue.push({
      mode: MODE_MOUND,
      x0: x + s.dirX * ahead, y0: y + s.dirY * ahead, x1: 0, y1: 0,
      r: r * 0.62,
      depth: 0,
      berm: p.berm * depth * 0.1 * n,
    })
    s.lastX = x
    s.lastY = y
    s.lastT = t
    s.stillSince = t
    s.moved += dist
    s.pressDepth = depth
  }

  // while the finger rests, it keeps sinking (up to a limit) and pushes a ring of sand outward
  tick(t, dt, p) {
    const s = this.active
    if (!s) return
    if (t - s.stillSince < 0.12) return
    // a resting finger presses harder and harder: the dent widens, and sinks (Press sink)
    const before = s.pressure
    s.pressure = Math.min(1, s.pressure + dt * 1.1)
    const max = depthFor(p, 1) * (1 + 0.9 * p.pressDeepen)
    const inc = Math.max(0, Math.min(max - s.pressDepth, dt * p.depth * (0.4 + 0.9 * p.pressDeepen)))
    if (inc <= 0 && s.pressure === before) return
    s.pressDepth += inc
    this.queue.push({
      mode: MODE_PRESS,
      x0: s.lastX, y0: s.lastY, x1: s.lastX, y1: s.lastY,
      r: radiusFor(p, s.pressure) * 0.95,
      depth: s.pressDepth,
      berm: p.berm * (inc + (s.pressure - before) * p.depth * 0.5) * 1.6,
    })
  }

  end(t, p) {
    const s = this.active
    if (!s) return
    const r = radiusFor(p, s.pressure)
    // finish the last bit of travel that was shorter than one segment
    if (s.curX !== undefined) {
      const dx = s.curX - s.lastX
      const dy = s.curY - s.lastY
      const d = Math.hypot(dx, dy)
      if (d > 0.75) {
        const depth = depthFor(p, s.pressure) * speedDepth(s.speed)
        this.queue.push({ mode: MODE_SEGMENT, x0: s.lastX, y0: s.lastY, x1: s.curX, y1: s.curY, r, depth, berm: p.berm * depth * PILE })
        s.dirX = dx / d
        s.dirY = dy / d
        s.lastX = s.curX
        s.lastY = s.curY
        s.moved += d
      }
    }
    if (s.moved > r * 0.8) {
      // the finger shoves a little heap of sand ahead of itself as it lifts
      const push = Math.min(1, Math.max(0.35, s.speed / 500))
      this.queue.push({
        mode: MODE_MOUND,
        x0: s.lastX + s.dirX * r * 1.05,
        y0: s.lastY + s.dirY * r * 1.05,
        x1: 0, y1: 0,
        r: r * 0.85,
        depth: 0,
        berm: p.berm * p.depth * 1.1 * push,
      })
    }
    this.active = null
    this.ended = true
  }

  cancel(t, p) {
    this.end(t, p)
  }

  get drawing() {
    return this.active !== null
  }

  drain() {
    const out = this.queue
    this.queue = []
    const ended = this.ended
    this.ended = false
    return { prims: out, ended }
  }
}

// Draws a whole stroke at once (the demo, tests): samples a polyline as if a finger moved along
// it at `speed` pt/s.
export function strokeFromPoints(builder, points, p, speed = 260) {
  if (points.length === 0) return
  let t = 0
  builder.begin(points[0][0], points[0][1], t, p)
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    t += d / speed
    builder.move(points[i][0], points[i][1], t, p)
  }
  builder.end(t, p)
}
