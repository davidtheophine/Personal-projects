// Condensation's big drops: they grow on the cold glass until they're heavy enough, then slide
// with the phone's REAL gravity (projected onto the glass at that point), stick and slip, and
// wipe a clear trail through the frost that slowly fogs over again. The fine mist and the small
// beads are procedural in the shader; only these few need state.
//
// Surface coordinates: phi = atan2(x, z) (0 faces the camera), y up the axis (mm).
// Output (uniforms):
//   drops  Float32Array(max·4): [phi, y, radius mm, stretch]     radius 0 = none
//   trails Float32Array(max·4): [phi0, y0, strength 0..1, width mm]   from (phi0,y0) to the drop
import { profileOf } from '../profile.js'
import { clamp, wrapPi } from './rng.js'

export class Drops {
  constructor({ kind = 'longneck', max = 32, rng = Math.random } = {}) {
    this.max = max
    this.rng = rng
    this.drops = new Float32Array(max * 4)
    this.trails = new Float32Array(max * 4)
    this.state = Array.from({ length: max }, () => ({}))
    this.setGeometry(kind)
  }

  setGeometry(kind) {
    this.kind = kind
    this.profile = profileOf(kind)
  }

  slope(y) {
    const p = this.profile
    const e = 0.4
    return (p.outer(Math.min(p.glassTop, y + e)) - p.outer(Math.max(0, y - e))) / (2 * e)
  }

  seedOne(i, s, grown) {
    const p = this.profile
    const rng = this.rng
    s.phi = (rng() * 2 - 1) * Math.PI
    s.y = 10 + rng() * (p.glassTop - 34)
    s.crit = 1.5 + rng() * 1.1
    s.r = grown ? s.crit * (0.45 + 0.5 * rng()) : 0.35 + 0.3 * rng()
    s.grow = 0.012 + 0.03 * rng()
    s.slide = false
    s.pause = 0
    s.wait = 0
    s.dir = [0, -1]
    s.trailOn = false
    s.trail = 0
    s.phi0 = s.phi
    s.y0 = s.y
  }

  reset(count, grown = true) {
    this.active = Math.round(clamp(count, 0, this.max))
    for (let i = 0; i < this.max; i++) {
      const s = this.state[i]
      this.seedOne(i, s, grown)
      s.on = i < this.active
      if (grown && s.on && this.rng() < 0.35) {
        // a few already have trails behind them, as if they ran a moment ago
        s.trail = 0.35 + 0.55 * this.rng()
        s.trailOn = true
        s.phi0 = s.phi + (this.rng() - 0.5) * 0.05
        s.y0 = Math.min(this.profile.glassTop - 6, s.y + 6 + 30 * this.rng())
      }
    }
    this.write()
  }

  setCount(count) {
    const n = Math.round(clamp(count, 0, this.max))
    if (n === this.active) return
    for (let i = 0; i < this.max; i++) {
      const s = this.state[i]
      const want = i < n
      if (want && !s.on) this.seedOne(i, s, true)
      s.on = want
    }
    this.active = n
  }

  // g: gravity in bottle space (m/s²)
  step(dt, g) {
    const p = this.profile
    const gl = Math.hypot(g[0], g[1], g[2]) || 1
    for (let i = 0; i < this.max; i++) {
      const s = this.state[i]
      if (!s.on) continue
      if (s.trail > 0 && !s.slide) s.trail = Math.max(0, s.trail - dt / 18)
      if (s.wait > 0) {
        s.wait -= dt
        if (s.wait <= 0) this.seedOne(i, s, false)
        continue
      }
      // tangent frame at the drop
      const sp = Math.sin(s.phi)
      const cp = Math.cos(s.phi)
      const rp = this.slope(s.y)
      const tphi = [cp, 0, -sp]
      const ty0 = [rp * sp, 1, rp * cp]
      const tyl = Math.hypot(ty0[0], ty0[1], ty0[2])
      const ty = [ty0[0] / tyl, ty0[1] / tyl, ty0[2] / tyl]
      const nrm = [sp, -rp, cp]
      const gphi = (g[0] * tphi[0] + g[2] * tphi[2]) / gl
      const gy = (g[0] * ty[0] + g[1] * ty[1] + g[2] * ty[2]) / gl
      const gn = (g[0] * nrm[0] + g[1] * nrm[1] + g[2] * nrm[2]) / gl / Math.hypot(sp, rp, cp)
      const gt = Math.hypot(gphi, gy)

      if (!s.slide) {
        s.r = Math.min(s.crit * 1.15, s.r + s.grow * dt)
        if (s.r >= s.crit && gt > 0.25) {
          s.slide = true
          s.pause = 0
          if (!s.trailOn || s.trail < 0.2) {
            s.phi0 = s.phi
            s.y0 = s.y
          }
          s.trailOn = true
        }
      } else {
        if (s.pause > 0) {
          s.pause -= dt
        } else {
          const speed = (8 + 26 * clamp((s.r - s.crit * 0.8) / s.crit, 0, 1)) * gt
          const dirx = gphi / (gt || 1)
          const diry = gy / (gt || 1)
          // a sharp change of direction starts a new trail (the old one fogs over)
          if (dirx * s.dir[0] + diry * s.dir[1] < 0.8) {
            s.phi0 = s.phi
            s.y0 = s.y
          }
          s.dir = [dirx, diry]
          const R = Math.max(5, p.outer(clamp(s.y, 0, p.glassTop)))
          s.phi = wrapPi(s.phi + (dirx * speed * dt) / R)
          s.y += diry * speed * dt
          s.trail = 1
          s.r = Math.max(0.9, s.r - dt * 0.05) // it leaves water behind
          // stick-slip
          if (this.rng() < dt * 0.7) s.pause = 0.15 + 0.6 * this.rng()
          if (gt < 0.12) s.slide = false
        }
        // gone: off the heel, onto the cap, or dripping from the underside
        if (s.y < 6 || s.y > p.glassTop - 4 || (gn > 0.85 && s.r > 1.6 && this.rng() < dt * 2)) {
          s.on && (s.wait = 1 + 3 * this.rng())
          s.slide = false
          s.r = 0
        }
      }
    }
    this.write()
  }

  write() {
    for (let i = 0; i < this.max; i++) {
      const s = this.state[i]
      const o = i * 4
      const vis = s.on && s.wait <= 0 && s.r > 0
      this.drops[o] = s.phi
      this.drops[o + 1] = s.y
      this.drops[o + 2] = vis ? s.r : 0
      this.drops[o + 3] = s.slide ? 1.35 : 1
      this.trails[o] = s.phi0
      this.trails[o + 1] = s.y0
      this.trails[o + 2] = s.on && s.trailOn ? s.trail : 0
      this.trails[o + 3] = Math.max(0.8, (s.r || s.crit || 1.5) * 0.85)
    }
  }
}
