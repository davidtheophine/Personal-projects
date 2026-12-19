// A sheet: one square of an endless plate, welded edge to edge to its neighbours, every square
// shaken from its own post. The posts move together, in alternate rows (each row against the one
// below), or as a checkerboard (each square against its four neighbours).
//
// The sheet is the same physics as a plate (Kirchhoff: D∇⁴w = −ρh ẅ), with no edges: a square's
// right edge is its neighbour's left. A drive that repeats from square to square, up to a sign,
// makes a response that does too (Bloch's theorem), so one square holds the whole wall:
//   together   u(x + 1, y) = u(x, y),    u(x, y + 1) = u(x, y)
//   rows       u(x + 1, y) = u(x, y),    u(x, y + 1) = −u(x, y)
//   checker    u(x + 1, y) = −u(x, y),   u(x, y + 1) = −u(x, y)
// The sand only feels V = Σu², which repeats every square in all three; the Schematic's colour
// (u's sign) repeats every two.
//
// Its modes are exact: plane waves. Per axis, on ξ ∈ [−½, ½], orthonormal (mean φ² = 1):
//   periodic       1, √2 cos 2πnξ, √2 sin 2πnξ             k = 2πn          n = 1 … L
//   antiperiodic   √2 cos (2n−1)πξ, √2 sin (2n−1)πξ        k = (2n − 1)π    n = 1 … L
// and the square's modes are their products, φ_a(x) φ_b(y), with Ω = k_a² + k_b² (one coefficient
// each, so the Ritz machinery and the GPU's W matrices carry them as they are). Ω doesn't depend
// on Poisson's ratio: with no edges there is nothing for it to act on.
//
// Where the post sits in its square is only where the picture starts (the posts form a lattice;
// moving them all moves the whole figure), so it sits at the centre.
//
// A block: to let the squares differ, the repeating unit is a block of C×C squares (one periodic
// sheet, C squares a side) with a post in every square, each post wandering off its square's
// centre by a seeded random amount (the randomness) and wired either way round (together, rows,
// checker, or mixed at random). One shaker drives them all through a balanced lever frame (a
// whiffletree): each post gets an equal share of the force, and the posts' average follows the
// signal. That stays one drive, and exact: every mode in a shell (the plane waves with the same
// |k|, so the same frequency) rings the same way, so a shell is one mode whose shape is the
// posts' pattern (plate.js makePlate). See blockPosts.
//
// The basis lists the periodic functions first, then the antiperiodic ones (only the families the
// phases need). Rows needs both: x periodic, y antiperiodic.

export const BLOCH = {
  together: { label: 'Together', theta: [0, 0] },
  rows: { label: 'Rows', theta: [0, 1] },
  checker: { label: 'Checker', theta: [1, 1] },
}

/** The families a phase uses, in basis order. */
function familiesOf(bloch) {
  const th = (BLOCH[bloch] ?? BLOCH.together).theta
  return [0, 1].filter((f) => th.includes(f))
}

/** Basis functions per axis for a phase at level L (harmonics per family). */
export function sheetN(bloch, L) {
  return familiesOf(bloch).reduce((n, f) => n + (f === 0 ? 2 * L + 1 : 2 * L), 0)
}

/** The level L that a phase's N functions per axis came from. */
export function sheetLevel(bloch, N) {
  const fam = familiesOf(bloch)
  const per = fam.reduce((n, f) => n + 2, 0)
  const fixed = fam.includes(0) ? 1 : 0
  return Math.round((N - fixed) / per)
}

/** The largest wavenumber every axis reaches at level L: the modes are complete inside it. */
export function sheetKmax(bloch, L) {
  return Math.min(...familiesOf(bloch).map((f) => (f === 0 ? 2 * Math.PI * L : (2 * L - 1) * Math.PI)))
}

/** The smallest level whose complete disc reaches Ω (capped so N stays within maxN). */
export function sheetLevelFor(bloch, omega, maxN = 48) {
  const k = Math.sqrt(Math.max(omega, 0))
  let L = 1
  while (sheetKmax(bloch, L) < k && sheetN(bloch, L + 1) <= maxN) L++
  return L
}

/**
 * The 1D functions: { N, kind: 'sheet', fns: [{ family, k, trig: 'cos' | 'sin', c }], eval }.
 * eval(a, ξ, out) = [φ_a, φ′_a, φ″_a] (the basis interface beams.js uses).
 */
export function sheetBasis(bloch, L) {
  const fns = []
  for (const family of familiesOf(bloch)) {
    if (family === 0) {
      fns.push({ family, k: 0, trig: 'cos', c: 1, n: 0 })
      for (let n = 1; n <= L; n++) {
        fns.push({ family, k: 2 * Math.PI * n, trig: 'cos', c: Math.SQRT2, n })
        fns.push({ family, k: 2 * Math.PI * n, trig: 'sin', c: Math.SQRT2, n })
      }
    } else {
      for (let n = 1; n <= L; n++) {
        fns.push({ family, k: (2 * n - 1) * Math.PI, trig: 'cos', c: Math.SQRT2, n })
        fns.push({ family, k: (2 * n - 1) * Math.PI, trig: 'sin', c: Math.SQRT2, n })
      }
    }
  }
  const evalAt = (a, xi, out = new Float64Array(3)) => {
    const { k, trig, c } = fns[a]
    const t = k * xi
    const cs = Math.cos(t)
    const sn = Math.sin(t)
    if (trig === 'cos') {
      out[0] = c * cs
      out[1] = -c * k * sn
      out[2] = -c * k * k * cs
    } else {
      out[0] = c * sn
      out[1] = c * k * cs
      out[2] = -c * k * k * sn
    }
    return out
  }
  return { N: fns.length, kind: 'sheet', bloch, L, fns, eval: evalAt }
}

/**
 * The sheet's modes up to its complete disc, lowest first: { cls, omega, coef, index, nm }, where
 * coef is the one-hot N×N coefficient matrix (a·N + b: φ_a(x) φ_b(y)) and nm the harmonic numbers.
 */
export function sheetModes(bloch, L) {
  const basis = sheetBasis(bloch, L)
  const { N, fns } = basis
  const [tx, ty] = (BLOCH[bloch] ?? BLOCH.together).theta
  const kmax = sheetKmax(bloch, L)
  const omegaMax = kmax * kmax * (1 + 1e-12)
  const out = []
  for (let a = 0; a < N; a++) {
    if (fns[a].family !== tx) continue
    for (let b = 0; b < N; b++) {
      if (fns[b].family !== ty) continue
      const omega = fns[a].k ** 2 + fns[b].k ** 2
      if (omega > omegaMax) continue
      out.push({ a, b, omega })
    }
  }
  out.sort((p, q) => p.omega - q.omega || p.a - q.a || p.b - q.b)
  // a shell: modes with the same Ω, k = πq per axis (q = 2n periodic, 2n − 1 antiperiodic), so
  // Ω = π²(q_a² + q_b²) and the integer q_a² + q_b² names it exactly
  const q = (f) => (f.family === 0 ? 2 * f.n : 2 * f.n - 1)
  return out.map(({ a, b, omega }, index) => {
    const coef = new Float64Array(N * N)
    coef[a * N + b] = 1
    return { cls: fns[a].trig[0] + fns[b].trig[0], omega, coef, index, nm: [fns[a].n, fns[b].n], shell: q(fns[a]) ** 2 + q(fns[b]) ** 2 }
  })
}

// ---- a block of squares with wandering posts ----

// a seeded random number in [0, 1) for (seed, i, salt): PCG-style integer hashing, deterministic
function rnd(seed, i, salt) {
  let h = (Math.imul(seed >>> 0, 0x9e3779b1) ^ Math.imul(i + 1, 0x85ebca77) ^ Math.imul(salt + 7, 0xc2b2ae3d)) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d) >>> 0
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export const POST_RULES = {
  together: { label: 'Together' },
  rows: { label: 'Rows' },
  checker: { label: 'Checker' },
  mixed: { label: 'Mixed' },
}

/** How far a post may wander for a randomness 0…1, in squares: up to 0.36 of one, on a square law. */
export function postReach(randomness) {
  const r = Math.max(0, Math.min(1, randomness))
  return 0.36 * r * r
}

/**
 * How the posts sit under their squares. A sheet is a crystal: posts in order make a figure in
 * order (every square alike, or alike up to a mirror or a turn), posts at random a labyrinth (the
 * waves of one wavelength meet at random: worms). Between the two, order that changes slowly.
 *   lattice   every post at its square's centre: every square draws the same figure (block 1)
 *   mirror    each post off its centre toward a neighbour's, mirrored at every seam: each square is
 *             the mirror image of the next, a kaleidoscope two squares a side (block 2)
 *   pinwheel  each post off its centre, turned a quarter more around the block's middle: the
 *             figures turn square to square, no mirrors, so they swirl (block 2)
 *   drift     the posts sway off their centres in one smooth wave across the block: the lattice
 *             bends and straightens across the wall (block 4)
 *   wild      each post off its centre at random (seeded): the labyrinth (block 4)
 * offset 0…1 is how far off: up to 0.3 of a square in order, postReach for wild.
 */
export const LAYOUTS = {
  lattice: { label: 'Grid', block: 1 },
  mirror: { label: 'Mirror', block: 2 },
  pinwheel: { label: 'Swirl', block: 2 },
  drift: { label: 'Drift', block: 4 },
  wild: { label: 'Random', block: 4 },
}

/** How far an ordered layout moves a post for an offset 0…1, in squares. */
export function postShift(offset) {
  return 0.3 * Math.max(0, Math.min(1, offset))
}

/**
 * The posts of a C×C block, in the block's plate units ([−½, ½]², one square = 1/C):
 * [{ at: [x, y], sign: ±1, square: [i, j] }]. layout places them (LAYOUTS above; the old
 * behaviour, wild, by default): randomness 0…1 is its offset, moving each post up to postShift of
 * a square in order, or postReach at random (seeded, so a seed always makes the same wall); rule
 * sets the signs: together, rows (each row against the next), checker, mixed (each at random).
 *
 * Wild's square law: what a wander does to the figure goes with it in wavelengths, and at the
 * figures' usual five or six lines a square, a centimetre already turns a wave by a radian; the
 * low half of the scale is the lattice with small defects, the high half its labyrinths.
 */
export function blockPosts(C, rule = 'together', randomness = 0, seed = 1, layout = 'wild') {
  const posts = []
  const reach = postReach(randomness)
  const shift = postShift(randomness)
  for (let j = 0; j < C; j++) {
    for (let i = 0; i < C; i++) {
      const k = j * C + i
      let dx = 0
      let dy = 0
      if (layout === 'mirror') {
        // toward the seam it mirrors in: +, −, +, − along each axis (period two squares)
        dx = shift * (i % 2 ? -1 : 1)
        dy = shift * (j % 2 ? -1 : 1)
      } else if (layout === 'pinwheel') {
        // a quarter turn more for each square around the 2×2's middle: (0,0) (1,0) (1,1) (0,1)
        const turn = [0, 1, 3, 2][(j % 2) * 2 + (i % 2)]
        const a = (turn * Math.PI) / 2
        dx = shift * Math.cos(a)
        dy = shift * Math.sin(a)
      } else if (layout === 'drift') {
        // one smooth wave across the block, each axis swayed along the other
        dx = shift * Math.sin((2 * Math.PI * (j + 0.5)) / C)
        dy = shift * Math.sin((2 * Math.PI * (i + 0.5)) / C)
      } else if (layout === 'wild') {
        // a random direction and a distance weighted toward the full reach (not clumped at the centre)
        const ang = 2 * Math.PI * rnd(seed, k, 1)
        const dist = reach * Math.sqrt(rnd(seed, k, 2))
        dx = dist * Math.cos(ang)
        dy = dist * Math.sin(ang)
      }
      const x = (i + 0.5 + dx) / C - 0.5
      const y = (j + 0.5 + dy) / C - 0.5
      const sign = rule === 'rows' ? (j % 2 ? -1 : 1) : rule === 'checker' ? ((i + j) % 2 ? -1 : 1) : rule === 'mixed' ? (rnd(seed, k, 3) < 0.5 ? -1 : 1) : 1
      posts.push({ at: [x, y], sign, square: [i, j] })
    }
  }
  // mixed: never all one way (that is just Together)
  if (rule === 'mixed' && C > 1 && posts.every((p) => p.sign === posts[0].sign)) posts[posts.length - 1].sign *= -1
  return posts
}
