// The bow: the plate's latent figure. A violin bow drawn across a plate's edge locks onto one of
// its resonances (Chladni made his figures that way in 1787). A silent bow here holds the plate at
// one, so the salt always lies in a figure: when a plate is new, after a fresh sprinkle, and
// before any sound. It draws at full strength for a few seconds (the salt gathers at real speed),
// then eases far below the salt's 1 g, so the figure keeps and the Schematic still shows it.
//
// It is real physics: the frequency twin's steady state at that resonance (response.js), on the
// plate as it is. Only the sound isn't played, and the honesty line says so.
//
// Under a liquid (engine/liquid.js) the bow keeps drawing, lightly: a liquid keeps no figure once
// the drive stops, and its ripples read best just over their threshold, so the bow's pressure puts
// a typical antinode's crest a few times over it (MEDIA[…].bow.over): the calm lines stay clear.
import { g0 } from './materials.js'
import { setTables } from './plate.js'
import { Principal } from './principal.js'
import { modalResponse, steadyCovariance } from './response.js'

export const BOW = {
  g: 5, // rms g while it draws (a little over the amp's Auto target: crisp lines)
  hold: 0.02, // then this share of it (peak Γ about 0.1): the salt keeps the figure
  drawS: 6, // seconds at full strength
  fadeS: 0.8, // easing down to the hold
}

/** Lines across one square at f: across a sheet's square (its block is C squares a side), or the plate. */
export function linesAt(plate, f) {
  const C = plate.spec.block ?? 1
  return Math.sqrt((2 * Math.PI * f) / plate.pc.radPerOmega) / (Math.PI * C)
}

/**
 * The resonances a bow plays, lowest first: those drawing a line under to half a line over its
 * band (lines across a square; salt's 4.5–7.5 gives 3.5–8), or all if none do.
 */
export function bowNotes(plate, res, lines = [4.5, 7.5]) {
  const list = res.filter((r) => {
    const n = linesAt(plate, r.f)
    return n >= lines[0] - 1 && n <= lines[1] + 0.5
  })
  return list.length ? list : res.slice()
}

/**
 * Where a bow starts: of the notes drawing 4.5–7.5 lines a square, the cleanest firmly held figure.
 * Clean: the plate rings in one phase everywhere (its in-phase and quadrature parts are one shape),
 * so the nodal lines are true lines; a blend of phases leaves only dashes and dots. Firm: the
 * ringing sits in the modes the drive couples to most (on a sheet whose posts barely wander, the
 * lattice's own modes: the lattice with its small defects, not a faint blend of the others).
 */
export function firstNote(plate, notes, lines = [4.5, 7.5]) {
  let best = -1
  let bestScore = -Infinity
  notes.forEach((r, i) => {
    const n = linesAt(plate, r.f)
    if (n < lines[0] || n > lines[1]) return
    const { re, im } = modalResponse(plate, 2 * Math.PI * r.f)
    let rr = 0
    let ii = 0
    let ri = 0
    let held = 0
    for (let m = 0; m < re.length; m++) {
      rr += re[m] * re[m]
      ii += im[m] * im[m]
      ri += re[m] * im[m]
      held += (re[m] * re[m] + im[m] * im[m]) * plate.modes[m].phi0 ** 2
    }
    const tr = rr + ii
    if (!(tr > 0)) return
    // one phase: the smaller eigenvalue of [[rr, ri], [ri, ii]] against the larger
    const l1 = tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - (rr * ii - ri * ri)))
    const clean = 1 - (tr - l1) / l1
    const score = clean ** 50 * (held / tr)
    if (score > bestScore) {
      bestScore = score
      best = i
    }
  })
  if (best >= 0) return best
  // none in the band: the nearest to its middle
  let d = Infinity
  const mid = Math.sqrt(lines[0] * lines[1])
  notes.forEach((r, i) => {
    const e = Math.abs(Math.log(linesAt(plate, r.f) / mid))
    if (e < d) {
      d = e
      best = i
    }
  })
  return Math.max(0, best)
}

/** The plate held at f at rms g: its principal shapes (principal.js), as the bank's would be. */
export function bowShapes(plate, f, g = BOW.g) {
  const snap = steadyCovariance(plate, [{ f, a: g0 }], { K: 32 })
  let tr = 0
  for (let i = 0; i < snap.K; i++) tr += snap.C[i * snap.K + i]
  if (tr > 0) {
    const s = (g * g0) ** 2 / tr
    for (let i = 0; i < snap.C.length; i++) snap.C[i] *= s
  }
  return new Principal(plate, 4).shapes(snap)
}

/** How hard the plate rings held at f by 1 g (the trace of its steady covariance): for level rides. */
export function traceAt(plate, f) {
  const snap = steadyCovariance(plate, [{ f, a: g0 }], { K: 32 })
  let tr = 0
  for (let i = 0; i < snap.K; i++) tr += snap.C[i * snap.K + i]
  return tr
}

/**
 * Two bows at once, one fading out as the other fades in: the plate held at fa and fb together,
 * each at the level that rings it as hard (so the crossfade is in what the salt feels), w of the way
 * from fa to fb, at rms g. Two frequencies don't interfere on average, so the salt feels the sum
 * of the two figures' shaking: lines of the one dissolve as the other's form.
 */
export function blendShapes(plate, fa, fb, w, g = BOW.g) {
  if (w <= 0) return bowShapes(plate, fa, g)
  if (w >= 1) return bowShapes(plate, fb, g)
  const ta = traceAt(plate, fa)
  const tb = traceAt(plate, fb)
  const snap = steadyCovariance(
    plate,
    [
      { f: fa, a: g0 * Math.sqrt((1 - w) / Math.max(ta, 1e-30)) },
      { f: fb, a: g0 * Math.sqrt(w / Math.max(tb, 1e-30)) },
    ],
    { K: 32 },
  )
  let tr = 0
  for (let i = 0; i < snap.K; i++) tr += snap.C[i * snap.K + i]
  if (tr > 0) {
    const s = (g * g0) ** 2 / tr
    for (let i = 0; i < snap.C.length; i++) snap.C[i] *= s
  }
  return new Principal(plate, 4).shapes(snap)
}

/**
 * A glide's path from fa to fb, paced by the figure rather than the pitch. Between two resonances
 * the nearer one rules the plate, so a glide even in pitch shows one figure, a quick change half-way,
 * then the other. Here the pitch moves fast where the figure barely changes and slowly where it does
 * (still a glide: a bow can slide at any pace), so the figure changes evenly over the glide.
 * The measure: how much of the plate's ringing moves between its modes (half the L1 change in each
 * mode's share), summed along a fine log sweep.
 *   glideAt(path, u)   the pitch when the figure has gone u (0–1) of the way
 */
export function glidePath(plate, fa, fb, M = 96) {
  const n = plate.modes.length
  const f = new Float64Array(M + 1)
  const s = new Float64Array(M + 1)
  let prev = null
  for (let i = 0; i <= M; i++) {
    f[i] = fa * (fb / fa) ** (i / M)
    const { re, im } = modalResponse(plate, 2 * Math.PI * f[i])
    const e = new Float64Array(n)
    let tr = 0
    for (let m = 0; m < n; m++) {
      e[m] = re[m] * re[m] + im[m] * im[m]
      tr += e[m]
    }
    for (let m = 0; m < n; m++) e[m] /= tr || 1
    if (prev) {
      let d = 0
      for (let m = 0; m < n; m++) d += Math.abs(e[m] - prev[m])
      s[i] = s[i - 1] + d / 2
    }
    prev = e
  }
  const total = s[M]
  for (let i = 0; i <= M; i++) s[i] = total > 0 ? s[i] / total : i / M
  return { f, s }
}
export function glideAt(path, u) {
  const { f, s } = path
  let i = 1
  while (i < s.length - 1 && s[i] < u) i++
  const k = Math.min(1, Math.max(0, (u - s[i - 1]) / Math.max(s[i] - s[i - 1], 1e-12)))
  return f[i - 1] * (f[i] / f[i - 1]) ** k
}

/**
 * A blend's weight on the second bow when it has gone e (0–1) of the way: the two bows' levels move
 * evenly in decibels, from the second 30 dB under the first to 30 dB over it. Salt only stays where
 * the shaking is under 1 g, so a figure breaks as soon as the other bow is a few percent of it: an
 * even crossfade in level would dissolve the first figure at once and form the second at the end.
 */
export function blendWeight(e) {
  const r = 10 ** ((-30 + 60 * e) / 10)
  return r / (1 + r)
}

/** The bow's strength t seconds in (an amplitude, 1 while it draws). */
export function bowLevel(t) {
  if (t <= BOW.drawS) return 1
  const u = Math.min(1, (t - BOW.drawS) / BOW.fadeS)
  return 1 + (BOW.hold - 1) * u * u * (3 - 2 * u)
}

/** Shapes scaled by an amplitude. */
export function scaleShapes(sh, a) {
  if (a === 1) return sh
  const shapes = new Float32Array(sh.shapes.length)
  for (let i = 0; i < shapes.length; i++) shapes[i] = sh.shapes[i] * a
  return { ...sh, shapes, lambda: sh.lambda.map((l) => l * a * a), total: sh.total * a * a }
}

/**
 * The plate's peak acceleration (g) for shapes { K, N, shapes } (principal.js), √(2V) with
 * V = Σ u_k² on a J×J grid of the plate (a disc's corners left out): at the share q of the plate
 * (0.9: a typical antinode's crest; 1: the strongest point, often the bolt or a free edge).
 */
export function peakGamma(plate, sh, q = 1, J = 96) {
  const t = setTables(plate.set, 512)
  const S = t.S ?? 512
  const N = sh.N
  const Phi = new Float64Array(N * J)
  for (let a = 0; a < N; a++) {
    for (let i = 0; i < J; i++) Phi[a * J + i] = t.basis[a * S + Math.min(S - 1, Math.round(((i + 0.5) / J) * S - 0.5))]
  }
  const V = new Float64Array(J * J)
  const M = new Float64Array(N * J)
  for (let k = 0; k < sh.K; k++) {
    const o = k * N * N
    M.fill(0)
    for (let a = 0; a < N; a++) {
      for (let b = 0; b < N; b++) {
        const w = sh.shapes[o + a * N + b]
        if (!w) continue
        for (let l = 0; l < J; l++) M[a * J + l] += w * Phi[b * J + l]
      }
    }
    for (let i = 0; i < J; i++) {
      for (let l = 0; l < J; l++) {
        let u = 0
        for (let a = 0; a < N; a++) u += Phi[a * J + i] * M[a * J + l]
        V[i * J + l] += u * u
      }
    }
  }
  const disc = plate.shape === 'circle'
  const on = []
  for (let i = 0; i < J; i++) {
    for (let l = 0; l < J; l++) {
      if (disc) {
        const x = (i + 0.5) / J - 0.5
        const y = (l + 0.5) / J - 0.5
        if (x * x + y * y > 0.25) continue
      }
      on.push(V[i * J + l])
    }
  }
  on.sort((a, b) => a - b)
  return Math.sqrt(2 * on[Math.min(on.length - 1, Math.max(0, Math.round(q * (on.length - 1))))])
}
