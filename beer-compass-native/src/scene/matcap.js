// A matcap baked procedurally into a DataTexture.
//
// Glass needs an environment to reflect, but PMREM / `Environment` / render targets are all
// off the table on expo-gl (see AGENTS.md), and a DataTexture needs no loader, so it builds
// identically on web and on the phone. The "room" is a bar: dark warm floor, cool ceiling,
// and three softbox streaks — long vertical highlights are what make a cylinder read as
// glass.
import * as THREE from 'three'

const SIZE = 256

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

/** The bar we're reflecting, sampled along a direction. Returns [r,g,b] in 0..1-ish. */
function env(dx, dy, dz) {
  // vertical gradient: warm boards below, cool light above
  const up = clamp01(dy * 0.5 + 0.5)
  let r = 0.10 + 1.45 * Math.pow(up, 1.3)
  let g = 0.085 + 1.5 * Math.pow(up, 1.25)
  let b = 0.08 + 1.62 * Math.pow(up, 1.18)

  // warm bounce off the bar top, low and in front
  const bounce = Math.pow(clamp01(-dy), 2.0) * clamp01(dz * 0.5 + 0.5)
  r += bounce * 0.5
  g += bounce * 0.28
  b += bounce * 0.1

  // three softboxes: a wide key above-left, a narrow fill above-right, a rim behind
  const box = (ax, ay, az, w, h, gain) => {
    const d = Math.hypot((dx - ax) / w, (dy - ay) / h, (dz - az) / (w * 2.2))
    return gain * (1 - smoothstep(0.55, 1.25, d))
  }
  // Two tall strip lights either side, at the bottle's own height, plus a soft top light.
  //
  // Position matters more than it sounds. With the softboxes up high (dy ~0.6) a standing
  // bottle never caught them at all: the side of a vertical cylinder has horizontal
  // normals, so it samples the environment along dy ~0 and the whole neck came out black.
  // Strip lights at dy 0 are also just how bottles are actually photographed — they're
  // what draws the two bright verticals down the glass.
  const s =
    box(-0.74, 0.0, 0.42, 0.13, 1.6, 2.6) +
    box(0.70, 0.0, 0.34, 0.09, 1.4, 2.1) +
    box(0.0, 0.88, -0.3, 0.7, 0.3, 1.0)
  r += s
  g += s * 0.985
  b += s * 0.95

  return [r, g, b]
}

let cached = null

export function makeMatcap() {
  if (cached) return cached

  const data = new Uint8Array(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4
      // matcap uv -> the view-space normal it stands for
      const nx = (x + 0.5) / SIZE * 2 - 1
      const ny = (y + 0.5) / SIZE * 2 - 1
      const r2 = nx * nx + ny * ny
      // Outside the unit disc, project back onto the rim (nz = 0) instead of leaving it
      // black. A cylinder's silhouette samples right at the edge, so black here makes the
      // fresnel rim go DARK — the opposite of glass.
      let ux = nx
      let uy = ny
      let nz
      if (r2 > 1) {
        const inv = 1 / Math.sqrt(r2)
        ux *= inv
        uy *= inv
        nz = 0
      } else {
        nz = Math.sqrt(1 - r2)
      }
      // Mirror direction for a viewer looking down -z. It degenerates to a single
      // direction at grazing incidence, so blend toward the raw normal — that keeps the
      // softbox streaks while letting the silhouette vary around the circle.
      const rx = 2 * nz * ux
      const ry = 2 * nz * uy
      const rz = 2 * nz * nz - 1
      const k = 0.65
      let dvx = rx * k + ux * (1 - k)
      let dvy = ry * k + uy * (1 - k)
      let dvz = rz * k + nz * (1 - k)
      const len = Math.hypot(dvx, dvy, dvz) || 1
      const [cr, cg, cb] = env(dvx / len, dvy / len, dvz / len)
      // Reinhard, so the softboxes clip softly instead of flat white
      data[i] = Math.round(255 * clamp01(cr / (1 + cr)))
      data[i + 1] = Math.round(255 * clamp01(cg / (1 + cg)))
      data[i + 2] = Math.round(255 * clamp01(cb / (1 + cb)))
      data[i + 3] = 255
    }
  }

  const tex = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat)
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  cached = tex
  return tex
}
