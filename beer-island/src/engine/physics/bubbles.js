// Carbonation: bubbles rise in strings from a few nucleation points on the inside of the glass,
// which is how CO₂ really leaves a beer (each string is one scratch or fibre). They rise toward
// the surface's "up" (so they follow the phone's gravity), grow a little as they go, wobble, and
// pop at the surface. Agitation (and a shake) sends a burst.
//
// Bottle space, mm. Output: `data` = Float32Array(max·4) of [x, y, z, radius]; radius 0 = empty.
import { innerRadius, profileOf } from '../profile.js'
import { clamp, dot } from './rng.js'

export class Bubbles {
  constructor({ kind = 'longneck', max = 64, rng = Math.random } = {}) {
    this.max = max
    this.rng = rng
    this.data = new Float32Array(max * 4)
    this.vel = new Float32Array(max * 3)
    this.phase = new Float32Array(max)
    this.count = 0
    this.setGeometry(kind)
  }

  setGeometry(kind) {
    this.kind = kind
    this.profile = profileOf(kind)
    this.sites = []
    const p = this.profile
    const rng = this.rng
    for (let i = 0; i < 9; i++) {
      const y = p.cavityY0 + 8 + rng() * (Math.min(p.capY1 * 0.55, 130) - 8)
      const phi = (rng() * 2 - 1) * Math.PI
      this.sites.push({ y, phi, rate: 0.7 + rng() * 1.2, clock: rng(), size: 0.8 + rng() * 0.45 })
    }
    this.data.fill(0)
    this.count = 0
  }

  sitePos(s, inset) {
    const r = Math.max(0, innerRadius(this.profile, s.y) - inset)
    return [r * Math.sin(s.phi), s.y, r * Math.cos(s.phi)]
  }

  spawn(pos, radius) {
    for (let i = 0; i < this.max; i++) {
      if (this.data[i * 4 + 3] > 0) continue
      this.data[i * 4 + 0] = pos[0]
      this.data[i * 4 + 1] = pos[1]
      this.data[i * 4 + 2] = pos[2]
      this.data[i * 4 + 3] = radius
      this.vel[i * 3] = this.vel[i * 3 + 1] = this.vel[i * 3 + 2] = 0
      this.phase[i] = this.rng() * 6.283
      return true
    }
    return false
  }

  // A burst anywhere in the beer (a shake). Rejection-sampled inside the cavity, below the plane.
  burst(count, surf, size = 1) {
    const p = this.profile
    for (let k = 0, tries = 0; k < count && tries < count * 12; tries++) {
      const y = p.cavityY0 + 3 + this.rng() * (p.cavityY1 - p.cavityY0 - 6)
      const R = innerRadius(p, y) - 0.8
      if (R <= 1) continue
      const a = this.rng() * 6.283
      const rr = Math.sqrt(this.rng()) * R
      const pos = [rr * Math.sin(a), y, rr * Math.cos(a)]
      if (dot(pos, surf.n) > surf.d - 1.5) continue
      if (this.spawn(pos, (0.18 + this.rng() * 0.3) * size)) k++
    }
  }

  // surf: { n (up), d } from the slosh; opts: { fizz 0..1, size, boost 0..1 }
  step(dt, surf, { fizz = 0.6, size = 1, boost = 0 } = {}) {
    const n = surf.n
    const p = this.profile
    // emit from the sites under the beer
    for (const s of this.sites) {
      const pos = this.sitePos(s, 0.45)
      if (dot(pos, n) > surf.d - 2) continue
      s.clock += dt * s.rate * (1.2 + 7 * fizz) * (1 + 3 * boost)
      while (s.clock >= 1) {
        s.clock -= 1
        if (fizz <= 0.01) break
        this.spawn(pos, (0.17 + 0.09 * this.rng()) * size * s.size)
      }
    }
    let live = 0
    for (let i = 0; i < this.max; i++) {
      const r = this.data[i * 4 + 3]
      if (r <= 0) continue
      const o = i * 4
      let x = this.data[o]
      let y = this.data[o + 1]
      let z = this.data[o + 2]
      // terminal rise speed grows with size (mm/s), along the surface's up
      const v = clamp(46 * Math.sqrt(r / 0.25), 20, 120)
      this.phase[i] += dt * (7 + 6 * r)
      const wob = 0.6 * r * Math.sin(this.phase[i])
      // a lateral wobble perpendicular to up: n × z, or n × x when up is along z
      let lx = n[1]
      let ly = -n[0]
      let lz = 0
      if (Math.hypot(lx, ly) < 0.3) {
        lx = 0
        ly = n[2]
        lz = -n[1]
      }
      const ll = Math.hypot(lx, ly, lz) || 1
      const wv = (wob * 6) / ll
      x += (n[0] * v + lx * wv) * dt
      y += (n[1] * v + ly * wv) * dt
      z += (n[2] * v + lz * wv) * dt
      // stay inside the glass: slide along the wall
      const R = innerRadius(p, y) - r - 0.15
      const rho = Math.hypot(x, z)
      if (R <= 0.2 || y < p.cavityY0 + 0.5 || y > p.cavityY1 - 0.5) {
        this.data[o + 3] = 0
        continue
      }
      if (rho > R) {
        x *= R / rho
        z *= R / rho
      }
      // pop at the surface, or at once if the beer has moved away (it's in the air now)
      if (dot([x, y, z], n) > surf.d - r * 0.5) {
        this.data[o + 3] = 0
        continue
      }
      this.data[o] = x
      this.data[o + 1] = y
      this.data[o + 2] = z
      this.data[o + 3] = r + dt * 0.03 * size
      live++
    }
    this.count = live
  }
}
