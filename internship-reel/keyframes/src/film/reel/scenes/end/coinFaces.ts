import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Shape, Vector2 } from "three"

/** The serif Wealthsimple W from Mint's tier seal, as the badge lab draws it (badge-lab/engine/emblems.ts, W_PATH):
    it spans x 1.33 → 28.0 and y 0 → 16.2, y down */
export const W_PATH =
  "M28.0007 1.22772L27.6431 1.40133C27.0306 1.69787 26.4987 2.13799 26.0909 2.68279C25.3798 3.64723 24.7786 4.68825 24.301 5.78722L24.2948 5.79962L19.6629 15.8342L19.4914 16.2021H18.4476L14.9236 8.00083L10.8126 16.2104H9.78952L9.62211 15.8342L4.57483 4.5409C4.10307 3.50711 3.64671 2.78653 3.21483 2.34796L3.2107 2.34382C2.7766 1.89631 2.29681 1.6 1.78663 1.4468L1.33398 1.31039V0.00826745H10.5563V1.26905L10.1533 1.4282C9.91239 1.52331 9.78341 1.62197 9.71925 1.69896C9.65203 1.77978 9.63245 1.84895 9.63244 1.91805C9.63367 1.98941 9.6442 2.06013 9.66344 2.12887C9.67945 2.18382 9.69861 2.23767 9.72131 2.29008L9.79986 2.44717L9.82259 2.4823L9.83913 2.51951L12.586 8.90405L14.0473 5.98977L12.9146 3.34212L12.9105 3.33385C12.6743 2.76259 12.4696 2.35193 12.307 2.08753C12.1572 1.8565 12.018 1.72919 11.9163 1.66589C11.7587 1.58311 11.5677 1.51156 11.3397 1.46954L10.8188 1.37446V0.014468H19.8923V1.38066L19.3653 1.47161C19.0663 1.5236 18.9272 1.61537 18.863 1.68449C18.8103 1.74169 18.7571 1.83977 18.7514 2.03999C18.7961 2.4127 18.8765 2.78001 18.9953 3.13543L19.1317 3.4992L21.1883 8.48654C21.592 7.67071 21.9347 6.82601 22.2052 5.9567C22.4465 5.15037 22.5669 4.36788 22.5669 3.60048C22.5668 2.87079 22.4298 2.39238 22.2279 2.0896C22.0168 1.77213 21.6906 1.54847 21.3185 1.46541L20.8224 1.3538V0H28.0007V1.22772Z"

/** The badge lab's "$ (today)": a $ in Wealthsimple Sans Display Bold. Its outline, from the font (glyph "dollar", 1000
    units to the em, y up): it spans x 43 → 573 and y −95 → 810 */
export const DOLLAR_PATH =
  "M266 -95H371V-11C496 8 573 90 573 207C573 308 517 378 407 402L280 429C214 444 190 474 190 521C190 582 234 617 305 617C383 617 427 579 443 502L569 531C548 636 480 700 371 716V810H266V717C140 702 61 623 61 511C61 414 116 343 221 321L345 294C414 279 442 248 442 194C442 128 396 88 323 88C240 88 185 137 173 216L43 192C57 79 141 3 266 -12Z"

/** An SVG path (absolute M L H V C Z only, as both of these are) as closed outlines of points, each cubic in `steps` */
export function outlines(d: string, steps = 14): Vector2[][] {
  const tok = d.match(/[MLHVCZ]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []
  const out: Vector2[][] = []
  let cur: Vector2[] = []
  let x = 0
  let y = 0
  let i = 0
  let cmd = ""
  const num = () => Number(tok[i++])
  const push = (px: number, py: number) => {
    const last = cur[cur.length - 1]
    if (!last || Math.hypot(last.x - px, last.y - py) > 1e-6) cur.push(new Vector2(px, py))
  }
  while (i < tok.length) {
    if (/^[MLHVCZ]$/i.test(tok[i])) cmd = tok[i++].toUpperCase()
    if (cmd === "M") {
      if (cur.length) out.push(cur)
      cur = []
      x = num()
      y = num()
      push(x, y)
      cmd = "L"
    } else if (cmd === "L") {
      x = num()
      y = num()
      push(x, y)
    } else if (cmd === "H") {
      x = num()
      push(x, y)
    } else if (cmd === "V") {
      y = num()
      push(x, y)
    } else if (cmd === "C") {
      const [x1, y1, x2, y2, x3, y3] = [num(), num(), num(), num(), num(), num()]
      for (let s = 1; s <= steps; s++) {
        const u = s / steps
        const v = 1 - u
        push(v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * x3, v * v * v * y + 3 * v * v * u * y1 + 3 * v * u * u * y2 + u * u * u * y3)
      }
      x = x3
      y = y3
    } else if (cmd === "Z") {
      if (cur.length) out.push(cur)
      cur = []
    } else i++
  }
  if (cur.length) out.push(cur)
  for (const o of out) if (o.length > 2 && o[0].distanceTo(o[o.length - 1]) < 1e-6) o.pop()
  return out
}

/**
 * A raised device on a face: the outline (in its own units, centred on cx, cy, y down if `yDown`) scaled to `width`
 * px, extruded `depth` px with a chamfer `bevel` px wide and high whose foot is the outline itself, the whole of it
 * standing on z = 0 (its back chamfer sunk below)
 */
export function relief(d: string, o: { cx: number; cy: number; span: number; width: number; yDown: boolean; depth: number; bevel: number }) {
  const k = o.width / o.span
  const shapes = outlines(d).map(
    (pts) => new Shape(pts.map((p) => new Vector2((p.x - o.cx) * k, (o.yDown ? -1 : 1) * (p.y - o.cy) * k))),
  )
  const g = new ExtrudeGeometry(shapes, {
    depth: o.depth,
    bevelEnabled: true,
    bevelThickness: o.bevel,
    bevelSize: o.bevel,
    bevelOffset: -o.bevel,
    bevelSegments: 2,
    curveSegments: 1,
  })
  return g
}

/** One profile point of the coin's body: radius, height, and its normal there (r, z); two points in the same place
    make a crease. `face` marks the bands that are the field (the rest is rim and edge). */
type P = { r: number; z: number; nr: number; nz: number; face?: boolean }

/** The coin's body, turned (a lathe with its own normals): a sunken field, a bevel up to a flat rim, the rim's outer
    corner rounded down to a plain edge, the same underneath. Groups: 0 the two fields, 1 the rim and edge. */
export function body(R: number, h: number, dish = 0, seg = 192) {
  const field = h - 2 // the field sits 2 px below the rim
  const fieldR = R * 0.868
  const rimIn = R * 0.904
  const round = 3 // the rim's outer corner
  const top: P[] = []
  // the field: flat, but turned very slightly domed (its normals lean out to `dish` degrees at its edge), so that it
  // shades across like a struck coin's rather than lying as one flat colour
  for (let i = 0; i <= 12; i++) {
    const u = i / 12
    const a = ((dish * Math.PI) / 180) * u
    top.push({ r: fieldR * u, z: field, nr: Math.sin(a), nz: Math.cos(a), face: i < 12 })
  }
  // the bevel up to the rim (a crease at each end)
  const bx = rimIn - fieldR
  const bz = h - field
  const bl = Math.hypot(bx, bz)
  top.push({ r: fieldR, z: field, nr: -bz / bl, nz: bx / bl })
  top.push({ r: rimIn, z: h, nr: -bz / bl, nz: bx / bl })
  top.push({ r: rimIn, z: h, nr: 0, nz: 1 })
  // the rim, flat, into its rounded corner
  const cr = R - round
  for (let i = 0; i <= 8; i++) {
    const a = (Math.PI / 2) * (1 - i / 8)
    top.push({ r: cr + round * Math.cos(a), z: h - round + round * Math.sin(a), nr: Math.cos(a), nz: Math.sin(a) })
  }
  // the edge, then the same in mirror underneath
  const profile: P[] = [...top]
  const under = top.map((p) => ({ ...p, z: -p.z, nz: -p.nz })).reverse()
  profile.push(...under)

  const pos: number[] = []
  const nor: number[] = []
  const rings = profile.length
  for (const p of profile) {
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2
      const c = Math.cos(a)
      const sn = Math.sin(a)
      pos.push(p.r * c, p.r * sn, p.z)
      nor.push(p.nr * c, p.nr * sn, p.nz)
    }
  }
  const faceIdx: number[] = []
  const rimIdx: number[] = []
  for (let j = 0; j < rings - 1; j++) {
    const a = profile[j]
    const b = profile[j + 1]
    if (Math.abs(a.r - b.r) < 1e-9 && Math.abs(a.z - b.z) < 1e-9) continue // a crease: no band
    const isField = (a.face || b.face) === true || (Math.abs(a.z) === field && Math.abs(b.z) === field)
    const list = isField ? faceIdx : rimIdx
    // the top runs outward (its triangles must face +z), the underside inward
    for (let s = 0; s < seg; s++) {
      const i0 = j * (seg + 1) + s
      const i1 = i0 + 1
      const i2 = i0 + seg + 1
      const i3 = i2 + 1
      list.push(i0, i2, i1, i1, i2, i3)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3))
  g.setIndex([...faceIdx, ...rimIdx])
  g.addGroup(0, faceIdx.length, 0)
  g.addGroup(faceIdx.length, rimIdx.length, 1)
  return { geometry: g, field }
}

/**
 * The coin's band (all of it but its two faces, which are discs of their own): from the edge of the face (`fieldR`,
 * `fieldZ`) a soft bevel rising to a narrow polished rim, its crown rounded over into a plain edge, and the same
 * underneath. Its own normals, smooth over the bevel and the crown; `fine` times as many rings over its profile (the
 * caustic's, whose light lands where the rings' normals send it).
 */
export function band(R: number, h: number, fieldR: number, fieldZ: number, seg = 256, fine = 1) {
  const rimIn = R - 2.6 // where the bevel meets the crown
  const top: { r: number; z: number; nr: number; nz: number }[] = []
  // the bevel: a soft rise (a quarter of a sine) from the face up to the crown
  for (let i = 0; i <= 6 * fine; i++) {
    const u = i / (6 * fine)
    const r = fieldR + (rimIn - fieldR) * u
    const z = fieldZ + (h - 0.4 - fieldZ) * Math.sin((u * Math.PI) / 2)
    const dz = (h - 0.4 - fieldZ) * Math.cos((u * Math.PI) / 2) * (Math.PI / 2) / (rimIn - fieldR)
    const l = Math.hypot(dz, 1)
    top.push({ r, z, nr: -dz / l, nz: 1 / l })
  }
  // the crown, rounded over from the top of the bevel down into the edge
  const c = { r: R - 2.6, z: h - 2.6 }
  for (let i = 1; i <= 12 * fine; i++) {
    const a = (Math.PI / 2) * (1 - i / (12 * fine))
    top.push({ r: c.r + 2.6 * Math.cos(a), z: c.z + 2.2 * Math.sin(a) + 0.0, nr: Math.cos(a), nz: Math.sin(a) })
  }
  const profile = [...top, ...top.map((p) => ({ ...p, z: -p.z, nz: -p.nz })).reverse()]
  const pos: number[] = []
  const nor: number[] = []
  for (const p of profile) {
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2
      pos.push(p.r * Math.cos(a), p.r * Math.sin(a), p.z)
      nor.push(p.nr * Math.cos(a), p.nr * Math.sin(a), p.nz)
    }
  }
  const idx: number[] = []
  for (let j = 0; j < profile.length - 1; j++) {
    const a = profile[j]
    const b = profile[j + 1]
    if (Math.abs(a.r - b.r) < 1e-9 && Math.abs(a.z - b.z) < 1e-9) continue
    for (let s = 0; s < seg; s++) {
      const i0 = j * (seg + 1) + s
      const i2 = i0 + seg + 1
      idx.push(i0, i2, i0 + 1, i0 + 1, i2, i2 + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3))
  g.setIndex(idx)
  return g
}

/** An SVG outline (absolute M L H V C Z, as the badge's are) flattened to closed polygons, each [x0, y0, x1, y1, …],
    its curves cut into `per` straight pieces */
export function outlinePolys(d: string, per = 24) {
  const tok = d.match(/[MLHVCZ]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) ?? []
  const polys: number[][] = []
  let cur: number[] = []
  let x = 0
  let y = 0
  let cmd = ""
  let i = 0
  const num = () => +tok[i++]
  const close = () => {
    if (cur.length >= 6) polys.push(cur)
    cur = []
  }
  while (i < tok.length) {
    if (/[MLHVCZ]/.test(tok[i])) cmd = tok[i++]
    if (cmd === "M") {
      close()
      x = num()
      y = num()
      cur.push(x, y)
      cmd = "L"
    } else if (cmd === "L") {
      x = num()
      y = num()
      cur.push(x, y)
    } else if (cmd === "H") {
      x = num()
      cur.push(x, y)
    } else if (cmd === "V") {
      y = num()
      cur.push(x, y)
    } else if (cmd === "C") {
      const [x1, y1, x2, y2, x3, y3] = [num(), num(), num(), num(), num(), num()]
      for (let j = 1; j <= per; j++) {
        const t = j / per
        const u = 1 - t
        cur.push(u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3)
      }
      x = x3
      y = y3
    } else if (cmd === "Z") {
      close()
      cmd = ""
    } else i++
  }
  close()
  return polys
}

export type Cut = {
  /** the device's outline (SVG path), its centre and its height or width in its own units, y down or up */
  d: string
  cx: number
  cy: number
  span: number
  /** its size on the coin (px, the span's), and how far below the face's centre it sits */
  size: number
  drop: number
  yDown: boolean
}

/**
 * The face's relief as a normal map over its disc (radius F px, N texels across, row 0 at the bottom): the device CUT
 * IN, its walls chamfered (a V `wall` px wide falling `depth` px to a flat floor of the face's own finish), so that one
 * side of every stroke catches the light and the other falls dark; a fine raised bead `ring` px in from the face's
 * edge; and the whole face very slightly domed (its normals leaning out `dish` degrees at the edge), as a struck
 * coin's is. From the outline's exact signed distance (its curves flattened, each piece measured over the texels
 * near it), so its straight edges run straight however the coin turns.
 */
export function faceRelief(cut: Cut, o: { F: number; N: number; depth: number; wall: number; ring: number; ringW: number; ringH: number; dish: number }) {
  const { F, N } = o
  const px = (2 * F) / N // px per texel
  const s = N / (2 * F)
  const k = cut.size / cut.span
  // the outline in texels (x right, y down the rows from the top, the face's centre at N / 2), its pieces as
  // [x0, y0, x1, y1] runs
  const yk = cut.yDown ? k : -k
  const segs: number[] = []
  for (const p of outlinePolys(cut.d)) {
    const n = p.length / 2
    for (let j = 0; j < n; j++) {
      const q = (j + 1) % n
      segs.push((F + (p[2 * j] - cut.cx) * k) * s, (F + (p[2 * j + 1] - cut.cy) * yk + cut.drop) * s, (F + (p[2 * q] - cut.cx) * k) * s, (F + (p[2 * q + 1] - cut.cy) * yk + cut.drop) * s)
    }
  }
  // inside (non-zero winding), row by row at the texels' centres
  const inside = new Uint8Array(N * N)
  const xs: [number, number][] = []
  for (let y = 0; y < N; y++) {
    const yc = y + 0.5
    xs.length = 0
    for (let j = 0; j < segs.length; j += 4) {
      const [x0, y0, x1, y1] = [segs[j], segs[j + 1], segs[j + 2], segs[j + 3]]
      if (y0 <= yc !== y1 <= yc) xs.push([x0 + ((yc - y0) / (y1 - y0)) * (x1 - x0), y1 > y0 ? 1 : -1])
    }
    xs.sort((a, b) => a[0] - b[0])
    let w = 0
    for (let j = 0; j < xs.length; j++) {
      w += xs[j][1]
      if (w !== 0 && j + 1 < xs.length) for (let x = Math.max(0, Math.ceil(xs[j][0] - 0.5)); x < Math.min(N, Math.ceil(xs[j + 1][0] - 0.5)); x++) inside[y * N + x] = 1
    }
  }
  // the exact distance to the outline (texels), within a wall's width (and a little) of it: each piece over the
  // texels round it (so a straight edge is straight to the texel's fraction, not stepped by it)
  const R = o.wall / px + 2
  const dist = new Float32Array(N * N).fill(1e9)
  for (let j = 0; j < segs.length; j += 4) {
    const [x0, y0, x1, y1] = [segs[j], segs[j + 1], segs[j + 2], segs[j + 3]]
    const dx = x1 - x0
    const dy = y1 - y0
    const ll = dx * dx + dy * dy || 1e-9
    const xa = Math.max(0, Math.floor(Math.min(x0, x1) - R))
    const xb = Math.min(N - 1, Math.ceil(Math.max(x0, x1) + R))
    const ya = Math.max(0, Math.floor(Math.min(y0, y1) - R))
    const yb = Math.min(N - 1, Math.ceil(Math.max(y0, y1) + R))
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        const qx = x + 0.5 - x0
        const qy = y + 0.5 - y0
        const t = Math.min(1, Math.max(0, (qx * dx + qy * dy) / ll))
        const ex = qx - t * dx
        const ey = qy - t * dy
        const e = ex * ex + ey * ey
        if (e < dist[y * N + x]) dist[y * N + x] = e
      }
    }
  }
  const H = new Float32Array(N * N)
  const slope = Math.tan((o.dish * Math.PI) / 180) / (2 * F)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x
      // signed distance to the outline (px), negative inside
      const sd = Math.sqrt(dist[i]) * px * (inside[i] ? -1 : 1)
      const t = Math.min(1, Math.max(0, -sd / o.wall))
      const cut01 = t * t * (3 - 2 * t) * 0.35 + t * 0.65
      const rx = (x + 0.5) * px - F
      const ry = F - (y + 0.5) * px
      const rho = Math.hypot(rx, ry)
      const b = (rho - o.ring) / o.ringW
      const bead = Math.abs(b) < 1 ? o.ringH * (1 - b * b) : 0
      H[i] = -o.depth * cut01 + bead - slope * rho * rho
    }
  }
  // a light blur (the creases at the wall's top and foot, softened by a texel), then the normals
  const B = new Float32Array(N * N)
  const w3 = [0.25, 0.5, 0.25]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0
    for (let j = -1; j <= 1; j++) v += w3[j + 1] * H[y * N + Math.min(N - 1, Math.max(0, x + j))]
    B[y * N + x] = v
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0
    for (let j = -1; j <= 1; j++) v += w3[j + 1] * B[Math.min(N - 1, Math.max(0, y + j)) * N + x]
    H[y * N + x] = v
  }
  const out = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const hx = (H[y * N + Math.min(N - 1, x + 1)] - H[y * N + Math.max(0, x - 1)]) / (2 * px)
      // y up is up the canvas (row − 1)
      const hy = (H[Math.max(0, y - 1) * N + x] - H[Math.min(N - 1, y + 1) * N + x]) / (2 * px)
      const l = Math.hypot(hx, hy, 1)
      // the texture's row 0 is the face's bottom
      const j = ((N - 1 - y) * N + x) * 4
      out[j] = Math.round(((-hx / l) * 0.5 + 0.5) * 255)
      out[j + 1] = Math.round(((-hy / l) * 0.5 + 0.5) * 255)
      out[j + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255)
      out[j + 3] = 255
    }
  }
  return out
}
