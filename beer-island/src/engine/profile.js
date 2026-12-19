// Bottle profiles, in millimetres. y runs up the bottle's axis from the base (y = 0) to the top
// of the crown cap; r is the radius at that height.
//
// One profile is the single source for three things that must agree exactly:
//   - the outer lathe mesh that gets rasterized (geometry.js),
//   - the shader's ray tracer, which reads the same radii from a baked const array (resampled
//     evenly in y so a ray only visits the few samples in its height range),
//   - the fill-level table (physics/fillTable.js), integrated over the inner cavity.
//
// Each profile is an original design with real 355 ml proportions (body ~62 mm across, glass
// ~235 mm tall, crown finish ~26.5 mm), not a copy of any brand's bottle.

const smooth = (u) => {
  // clamped: unclamped, a negative argument blew the wall up to 34 mm near the neck (v2 review)
  const t = Math.min(1, Math.max(0, u))
  return t * t * (3 - 2 * t)
}
const ease = (u) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, u)))
const lerp = (a, b, t) => a + (b - a) * t

// A shoulder that leaves the body softly and lands on the neck softly: an ogee.
function shoulder(y, y0, y1, r0, r1, bias = 1) {
  const u = Math.pow(Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), bias)
  return lerp(r0, r1, ease(u))
}

// The quarter-round heel where the base meets the body: centre (rc, yc), radius k.
function heel(y, rc, k) {
  const d = Math.max(0, k - y)
  return rc + Math.sqrt(Math.max(0, k * k - d * d))
}

// Crown finish: neck taper, the transfer bead, then the crown lip the cap is crimped over.
function finish(y, f) {
  let r = lerp(f.neckR0, f.neckR1, Math.min(1, Math.max(0, (y - f.neckY0) / (f.beadY - 4 - f.neckY0))))
  // transfer bead: a smooth ring below the lip
  const b = Math.exp(-Math.pow((y - f.beadY) / 1.5, 2))
  r += b * (f.beadR - f.neckR1)
  // the lip itself (under the cap), a fat rounded ring
  if (y > f.lipY0) r = Math.max(r, lerp(f.neckR1, f.lipR, smooth(Math.min(1, (y - f.lipY0) / 2.2))))
  return r
}

export const PROFILES = {
  // The default: an elegant clear longneck. Long gentle shoulder, long neck, tall crown finish.
  longneck: {
    label: 'Longneck',
    bodyR: 31,
    bodyY: [8, 128],
    glassTop: 230.5, // top of the visible glass (the cap's skirt covers the rest)
    capY0: 229.2,
    capY1: 236.2,
    capR: 16,
    outer(y) {
      if (y < 6) return heel(y, 25, 6)
      if (y < 128) return 31
      if (y < 174) return shoulder(y, 128, 174, 31, 13.4, 0.92)
      return finish(y, { neckY0: 174, neckR0: 13.4, neckR1: 12.3, beadY: 221.5, beadR: 13.25, lipY0: 226.4, lipR: 13.3 })
    },
    wall(y) {
      // glass thickness: a heavy base and heel, thin body, thicker neck and finish
      if (y < 16) return lerp(5.2, 2.7, smooth(y / 16))
      if (y < 128) return 2.6
      if (y < 174) return lerp(2.6, 2.95, smooth((y - 128) / 46))
      return lerp(2.95, 3.9, smooth(Math.min(1, (y - 210) / 16)))
    },
    cavityY0: 7.2, // inside bottom (the base is thick)
    cavityY1: 232.6, // under the cap's liner
  },

  // Taller, slimmer clear bottle with a faint waist and a long, steep-ish shoulder.
  tallclear: {
    label: 'Tall clear',
    bodyR: 29.4,
    bodyY: [8, 146],
    glassTop: 243,
    capY0: 241.7,
    capY1: 248.7,
    capR: 16,
    outer(y) {
      if (y < 6) return heel(y, 23.4, 6)
      if (y < 146) return 29.4 - 0.7 * Math.sin(Math.PI * Math.min(1, (y - 6) / 140)) // gentle waist
      if (y < 190) return shoulder(y, 146, 190, 29.4, 13.2, 0.85)
      return finish(y, { neckY0: 190, neckR0: 13.2, neckR1: 12.2, beadY: 234, beadR: 13.2, lipY0: 238.9, lipR: 13.3 })
    },
    wall(y) {
      if (y < 16) return lerp(5, 2.6, smooth(y / 16))
      if (y < 146) return 2.5
      if (y < 190) return lerp(2.5, 2.9, smooth((y - 146) / 44))
      return lerp(2.9, 3.9, smooth(Math.min(1, (y - 222) / 16)))
    },
    cavityY0: 7,
    cavityY1: 245.1,
  },

  // Short and stout, with a short neck: the classic "steinie".
  steinie: {
    label: 'Steinie',
    bodyR: 33,
    bodyY: [9, 104],
    glassTop: 186.5,
    capY0: 185.2,
    capY1: 192.2,
    capR: 16,
    outer(y) {
      if (y < 7) return heel(y, 26, 7)
      if (y < 104) return 33
      if (y < 146) return shoulder(y, 104, 146, 33, 14.2, 1.15)
      return finish(y, { neckY0: 146, neckR0: 14.2, neckR1: 12.6, beadY: 177.5, beadR: 13.4, lipY0: 182.4, lipR: 13.3 })
    },
    wall(y) {
      if (y < 18) return lerp(5.6, 2.9, smooth(y / 18))
      if (y < 104) return 2.9
      if (y < 146) return lerp(2.9, 3.1, smooth((y - 104) / 42))
      return lerp(3.1, 3.9, smooth(Math.min(1, (y - 168) / 14)))
    },
    cavityY0: 8,
    cavityY1: 188.6,
  },

  // A European heritage ale bottle: a rounder shoulder that turns late into a mid-length neck.
  heritage: {
    label: 'Heritage',
    bodyR: 30.6,
    bodyY: [8, 116],
    glassTop: 215.5,
    capY0: 214.2,
    capY1: 221.2,
    capR: 16,
    outer(y) {
      if (y < 6) return heel(y, 24.6, 6)
      if (y < 116) return 30.6
      if (y < 168) return shoulder(y, 116, 168, 30.6, 13.6, 1.45)
      return finish(y, { neckY0: 168, neckR0: 13.6, neckR1: 12.6, beadY: 206.5, beadR: 13.25, lipY0: 211.4, lipR: 13.3 })
    },
    wall(y) {
      if (y < 16) return lerp(5.4, 2.7, smooth(y / 16))
      if (y < 116) return 2.7
      if (y < 168) return lerp(2.7, 3.0, smooth((y - 116) / 52))
      return lerp(3.0, 3.9, smooth(Math.min(1, (y - 196) / 16)))
    },
    cavityY0: 7.4,
    cavityY1: 217.6,
  },

  // Belgian: a wide, short body, a round shoulder like a trappist bottle, a short neck.
  belgian: {
    label: 'Belgian',
    bodyR: 32.6,
    bodyY: [9, 104],
    glassTop: 181.5,
    capY0: 180.2,
    capY1: 187.2,
    capR: 16,
    outer(y) {
      if (y < 7) return heel(y, 25.6, 7)
      if (y < 104) return 32.6
      if (y < 142) return shoulder(y, 104, 142, 32.6, 14.2, 1.6)
      return finish(y, { neckY0: 142, neckR0: 14.2, neckR1: 12.9, beadY: 172.5, beadR: 13.4, lipY0: 177.4, lipR: 13.3 })
    },
    wall(y) {
      if (y < 18) return lerp(6, 3, smooth(y / 18))
      if (y < 104) return 3
      if (y < 142) return lerp(3, 3.2, smooth((y - 104) / 38))
      return lerp(3.2, 3.9, smooth(Math.min(1, (y - 162) / 14)))
    },
    cavityY0: 8.4,
    cavityY1: 183.6,
  },

  // Euro: the German half-litre, broad and tall, with a long gentle shoulder.
  euro: {
    label: 'Euro',
    bodyR: 35.4,
    bodyY: [9, 138],
    glassTop: 251.5,
    capY0: 250.2,
    capY1: 257.2,
    capR: 16,
    outer(y) {
      if (y < 7) return heel(y, 28.4, 7)
      if (y < 138) return 35.4
      if (y < 192) return shoulder(y, 138, 192, 35.4, 13.7, 0.95)
      return finish(y, { neckY0: 192, neckR0: 13.7, neckR1: 12.5, beadY: 242.5, beadR: 13.25, lipY0: 247.4, lipR: 13.3 })
    },
    wall(y) {
      if (y < 18) return lerp(5.8, 2.9, smooth(y / 18))
      if (y < 138) return 2.9
      if (y < 192) return lerp(2.9, 3.1, smooth((y - 138) / 54))
      return lerp(3.1, 3.9, smooth(Math.min(1, (y - 232) / 16)))
    },
    cavityY0: 8.2,
    cavityY1: 253.6,
  },

  // Swing-top: a sturdy body and neck with a thick rounded lip; closed by a porcelain stopper on
  // a red gasket, held by a wire bail (geometry.js builds the closure).
  swingtop: {
    label: 'Swing-top',
    closure: 'swing',
    bodyR: 31.5,
    bodyY: [8, 130],
    glassTop: 222,
    capY0: 221,
    capY1: 236.6,
    capR: 13.4,
    hinge: [14.6, 228.5],
    collarY: 205,
    outer(y) {
      if (y < 6) return heel(y, 25.5, 6)
      if (y < 130) return 31.5
      if (y < 176) return shoulder(y, 130, 176, 31.5, 14.6, 1.05)
      if (y < 211) return lerp(14.6, 14.0, (y - 176) / 35)
      // the thick rounded lip the stopper seals on
      const u = Math.min(1, Math.max(0, (y - 211) / 11))
      return 14.0 + 1.7 * Math.sin(Math.PI * Math.pow(u, 0.8)) * (u < 0.92 ? 1 : 1 - (u - 0.92) * 4)
    },
    wall(y) {
      if (y < 16) return lerp(5.6, 2.9, smooth(y / 16))
      if (y < 130) return 2.9
      if (y < 176) return lerp(2.9, 3.2, smooth((y - 130) / 46))
      return lerp(3.2, 5.0, smooth(Math.min(1, (y - 206) / 14)))
    },
    cavityY0: 7.6,
    cavityY1: 221.5,
  }
}

// The tracer's resampling: NP samples evenly spaced over [0, capY1].
export const NP = 256

export function profileOf(kind) {
  return PROFILES[kind] ?? PROFILES.longneck
}

export function innerRadius(p, y) {
  if (y <= p.cavityY0 || y >= p.cavityY1) return 0
  // round the cavity's bottom corner (radius 5) so the inside reads as blown glass
  const rWall = Math.max(0.5, p.outer(y) - p.wall(y))
  const k = 5
  if (y < p.cavityY0 + k) {
    const rc = rWall - k
    const d = p.cavityY0 + k - y
    return rc + Math.sqrt(Math.max(0, k * k - d * d))
  }
  return rWall
}

// Evenly resampled table for the shader and the physics: per sample
//   [r_out, r_in, dr_out/dy, dr_in/dy]   (r_in = 0 outside the cavity)
export function sampleProfile(kind, n = NP) {
  const p = profileOf(kind)
  const H = p.capY1
  const dy = H / (n - 1)
  const out = new Float32Array(n * 4)
  const rOut = (y) => (y > p.glassTop ? p.outer(p.glassTop) : p.outer(y))
  for (let i = 0; i < n; i++) {
    const y = i * dy
    const e = 0.25
    const ro = rOut(y)
    const ri = innerRadius(p, y)
    out[i * 4 + 0] = ro
    out[i * 4 + 1] = ri
    out[i * 4 + 2] = (rOut(Math.min(H, y + e)) - rOut(Math.max(0, y - e))) / (2 * e)
    out[i * 4 + 3] = ri > 0 ? (innerRadius(p, Math.min(H, y + e)) - innerRadius(p, Math.max(0, y - e))) / (2 * e) : 0
  }
  return { data: out, n, dy, height: H, profile: p }
}

// Cavity volume (mm³) by slices: used by the fill table and the tests.
export function cavityVolume(kind, slices = 2000) {
  const p = profileOf(kind)
  const y0 = p.cavityY0
  const y1 = p.cavityY1
  const h = (y1 - y0) / slices
  let v = 0
  for (let i = 0; i < slices; i++) {
    const r = innerRadius(p, y0 + (i + 0.5) * h)
    v += Math.PI * r * r * h
  }
  return v
}

// GLSL const array of the resampled profile, baked per kind (a kind change recompiles).
// Const arrays don't count against the uniform budget.
export function profileGLSL(kind) {
  const { data, n, dy, height, profile } = sampleProfile(kind)
  const rows = []
  for (let i = 0; i < n; i++) {
    const v = (k) => data[i * 4 + k].toFixed(4)
    rows.push(`vec4(${v(0)},${v(1)},${v(2)},${v(3)})`)
  }
  return [
    `#define NP ${n}`,
    `const float PROF_DY = ${dy.toFixed(6)};`,
    `const float PROF_H = ${height.toFixed(4)};`,
    `const float CAV_Y0 = ${profile.cavityY0.toFixed(4)};`,
    `const float CAV_Y1 = ${profile.cavityY1.toFixed(4)};`,
    `const float GLASS_TOP = ${profile.glassTop.toFixed(4)};`,
    `const float BODY_R = ${profile.bodyR.toFixed(4)};`,
    `const vec2 BODY_Y = vec2(${(profile.bodyY ?? [8, 120])[0].toFixed(3)}, ${(profile.bodyY ?? [8, 120])[1].toFixed(3)});`,
    `const vec4 PROF[NP] = vec4[NP](\n  ${rows.join(',\n  ')}\n);`,
  ].join('\n')
}
