import { Quaternion, Vector3 } from "three"

/**
 * The coin's toss, as a pure function of t: thrown in from below the frame, it rises toward the camera turning end over
 * end (a forward roll about a level axis across its path), comes over the top of its arc with its W face up, falls
 * and lands on its trailing edge, hops once onto the leading one, and settles like Euler's disk: rolling round on its
 * rim, flatter and faster, until it lies still. Its centre is ballistic in the air (level speed constant, height a
 * parabola, one gravity for the toss and the hop) and its turn rate steady; on the page it never slides.
 *
 * Units are the page's px, in the lockup's own frame: x right and y up from the frame's centre, z up off the page.
 */
export type CoinToss = {
  /** the first touch on the page (put it on the film's 30 fps grid: the landing's own frame) */
  tD: number
  /** in the air, from its first frame (just off the frame's bottom edge) to the first touch */
  air: number
  /** the hop: first touch to second */
  hop: number
  /** the settle: second touch to still */
  settle: number
  /** where it's thrown from (its centre, off the frame) and where it comes to rest */
  from: [number, number]
  rest: [number, number]
  /** its height off the page as it comes in, and at the top of its arc */
  zIn: number
  zTop: number
  /** how far the hop carries it on, after the first touch */
  carry: number
  /** its tilt at the first touch (rad: the trailing edge down) and at the second (the leading edge down) */
  tiltIn: number
  tiltOut: number
  /** the settle's roll round the rim (rad/s): at the second touch, and the most it reaches before it's still */
  spin0: number
  spinMax: number
  /** how its tilt dies away over the settle: tiltOut × (1 − u)^decay */
  decay: number
  /** its radius and half its thickness */
  r: number
  h: number
}

export type CoinPose = { p: Vector3; q: Quaternion }

const Z = new Vector3(0, 0, 1)
const lerp = (a: number, b: number, u: number) => a + (b - a) * u

export function coinToss(c: CoinToss) {
  const { r, h } = c
  const zD = r * Math.sin(c.tiltIn) + h * Math.cos(c.tiltIn) // its centre's height, resting on one edge
  const zB = r * Math.sin(c.tiltOut) + h * Math.cos(c.tiltOut)
  const d = new Vector3(c.rest[0] - c.from[0], c.rest[1] - c.from[1], 0).normalize() // its way across the page
  const axis = new Vector3().crossVectors(Z, d) // turning about this, its leading edge dips (a forward roll)
  const touch: [number, number] = [c.rest[0] - d.x * c.carry, c.rest[1] - d.y * c.carry]
  const tIn = c.tD - c.air
  // one gravity: up from zIn to zTop and down to zD in `air`
  const g = ((Math.sqrt(2 * (c.zTop - c.zIn)) + Math.sqrt(2 * (c.zTop - zD))) / c.air) ** 2
  const tTop = tIn + Math.sqrt((2 * (c.zTop - c.zIn)) / g)
  // the turn rate: face up (W) at the top of the arc, one turn on to the first touch
  const w = (2 * Math.PI - c.tiltIn) / (c.tD - tTop)
  const tB = c.tD + c.hop
  const vHop = (zB - zD + (g * c.hop * c.hop) / 2) / c.hop
  const tS = tB + c.settle

  // the settle, tabulated: its roll's angle round the rim (φ) and the small turn of the face it brings (rolling
  // without slipping, the face turns back by Ω (1 − cos α)); the face starts turned so that it ends upright
  const tilt = (u: number) => c.tiltOut * Math.pow(Math.max(0, 1 - u), c.decay)
  const rate = (u: number) => Math.min(c.spinMax, c.spin0 * Math.pow(Math.max(1e-9, 1 - u), -c.decay / 2)) // Euler's disk: Ω ∝ α^−½
  const N = 2400
  const PHI = new Float64Array(N + 1)
  const PSI = new Float64Array(N + 1)
  for (let i = 1; i <= N; i++) {
    const u0 = (i - 1) / N
    const u1 = i / N
    const dt = c.settle / N
    PHI[i] = PHI[i - 1] + ((rate(u0) + rate(u1)) / 2) * dt
    PSI[i] = PSI[i - 1] - ((rate(u0) * (1 - Math.cos(tilt(u0))) + rate(u1) * (1 - Math.cos(tilt(u1)))) / 2) * dt
  }
  const at = (tab: Float64Array, u: number) => {
    const x = Math.min(N, Math.max(0, u * N))
    const i = Math.min(N - 1, Math.floor(x))
    return lerp(tab[i], tab[i + 1], x - i)
  }
  const yaw0 = -PSI[N] // its face's turn in the air
  const phi0 = Math.atan2(d.y, d.x)

  const qa = new Quaternion()
  const qb = new Quaternion()
  const tiltAxis = new Vector3()

  /** where it is and how it's turned at t (written into `out`) */
  function pose(t: number, out: CoinPose) {
    if (t < c.tD) {
      const u = (t - tIn) / c.air
      out.p.set(lerp(c.from[0], touch[0], u), lerp(c.from[1], touch[1], u), c.zTop - (g * (t - tTop) ** 2) / 2)
      qa.setFromAxisAngle(axis, -c.tiltIn - w * (c.tD - t))
      out.q.multiplyQuaternions(qa, qb.setFromAxisAngle(Z, yaw0))
    } else if (t < tB) {
      const s = t - c.tD
      const u = s / c.hop
      out.p.set(lerp(touch[0], c.rest[0], u), lerp(touch[1], c.rest[1], u), zD + vHop * s - (g * s * s) / 2)
      qa.setFromAxisAngle(axis, lerp(-c.tiltIn, c.tiltOut, u))
      out.q.multiplyQuaternions(qa, qb.setFromAxisAngle(Z, yaw0))
    } else if (t < tS) {
      const u = (t - tB) / c.settle
      const a = tilt(u)
      const phi = phi0 + at(PHI, u)
      // the axis it's tipped about: level, square to the way it leans
      tiltAxis.set(-Math.sin(phi), Math.cos(phi), 0)
      out.p.set(c.rest[0], c.rest[1], r * Math.sin(a) + h * Math.cos(a))
      qa.setFromAxisAngle(tiltAxis, a)
      out.q.multiplyQuaternions(qa, qb.setFromAxisAngle(Z, yaw0 + at(PSI, u)))
    } else {
      out.p.set(c.rest[0], c.rest[1], h)
      out.q.identity()
    }
    return out
  }

  return { pose, axis, tIn, tTop, tD: c.tD, tB, tS, g, turn: w, yaw0, zD, zB }
}
