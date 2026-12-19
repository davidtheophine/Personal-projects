// The rig's twin for one moment of a clip, on the CPU: what each plate hears (as partials) and the
// figure its sand settles into. The Pattern Rig's thumbnails use it, so every variant is shown on
// the same moment of the same sound.
//
// It is the steady state of that moment, held: the rig's units applied to the moment's partials
// (input gain and tilt, the gate, snap, fold, plate notes, the split), the frequency twin's
// covariance per plate (response.js), its principal shapes (principal.js), and the sand settled
// under the 1 g threshold. The live rig runs the same units in time (rigChain.js); the compressor
// is dynamic, so the twin leaves it out.
import { mpm, spectralPeaks, spectrum } from './features.js'
import { g0 } from './materials.js'
import { setTables } from './plate.js'
import { crossovers } from './crossover.js'
import { foldInto, nearest, spreadRungs } from './pitchRig.js'
import { Principal } from './principal.js'
import { steadyCovariance } from './response.js'

const FRAME = 4096
const AUTO_DOWN = -50 // the live auto level's range (rigChain.js)
const AUTO_UP = 30

/** A moment of a clip x (Float32Array at fs): its partials (Hz, peak amplitude re full scale), pitch, clarity and rms. */
export function momentAt(x, fs, at) {
  const from = Math.max(0, Math.min(x.length - FRAME, Math.round(at * fs) - FRAME / 2))
  const mag = spectrum(x, from, FRAME)
  const partials = spectralPeaks(mag, fs / FRAME, { floorDb: -66, rangeDb: 54, max: 24, fmin: 40, fmax: 6000 })
  let s = 0
  const tail = from + FRAME - 2048
  for (let i = tail; i < from + FRAME; i++) s += (x[i] || 0) ** 2
  const rms = Math.sqrt(s / 2048)
  const { f, clarity } = mpm(x, tail, 2048, fs, { fmin: 60, fmax: 1500 })
  return { at: (from + FRAME / 2) / fs, partials, pitch: f, clarity, rms }
}

/** The clip's most telling moment for a thumbnail: loud and, if it sings, settled on a note. */
export function bestMoment(x, fs) {
  const hop = Math.round(0.05 * fs)
  let best = 0
  let bestAt = Math.min(x.length / fs / 2, 0.5)
  for (let i = FRAME; i + FRAME < x.length; i += hop) {
    const score = momentScore(x, i, fs)
    if (score > best * 1.02) {
      best = score
      bestAt = (i + 1024) / fs
    }
  }
  return bestAt
}

/** bestMoment, awaiting pause() at every step, so a page keeps its frames (the same answer). */
export async function bestMomentSliced(x, fs, pause) {
  const hop = Math.round(0.05 * fs)
  let best = 0
  let bestAt = Math.min(x.length / fs / 2, 0.5)
  for (let i = FRAME; i + FRAME < x.length; i += hop) {
    const score = momentScore(x, i, fs)
    if (score > best * 1.02) {
      best = score
      bestAt = (i + 1024) / fs
    }
    await pause()
  }
  return bestAt
}

// how good a moment the 2048 samples from i make: loud and clearly pitched (0 when it's quiet)
function momentScore(x, i, fs) {
  let s = 0
  for (let j = i; j < i + 2048; j++) s += x[j] * x[j]
  const rms = Math.sqrt(s / 2048)
  if (rms < 1e-3) return 0
  const { clarity } = mpm(x, i, 2048, fs, { fmin: 60, fmax: 1500 })
  return rms * (0.4 + clarity)
}

/** Its ladder for Plate notes: the plate's resonances in its clear band (as the live rig uses). */
export function ladderOf(res) {
  return res.map((r) => r.f).filter((f) => f > 250 && f < 2500)
}

/**
 * What each plate hears at a moment: [[{ f, a }], …] per plate, a in full-scale units after the
 * input gain and tilt. d: the pattern (design.js); snapList, ladder: resonance Hz.
 */
export function rigPartials(d, m, snapList, ladder) {
  const out = rigPartialsAll(d, m, snapList, ladder)
  // Each plate: its loudest (pitchRig.js keepLoudest), where the partial tracker runs
  const tracked = d.pitch === 'snap' || d.pitch === 'fold' || d.pitch === 'foldSnap' || (d.pitch !== 'notes' && d.split === 'note')
  if (!(d.pick === 'loudest' && tracked)) return out
  return out.map((list) => (list.length > 1 ? [list.reduce((a, b) => (b.a > a.a ? b : a))] : list))
}

function rigPartialsAll(d, m, snapList, ladder) {
  const nPlates = d.split === 'none' ? 1 : d.plates
  const out = Array.from({ length: nPlates }, () => [])
  const g = 10 ** (d.gainDb / 20)
  if (m.rms * g < 10 ** (d.gateDb / 20)) return out // the gate is shut
  // the tilt: −t/2 dB at 250 Hz and below, +t/2 at 2.5 kHz and above, a log ramp between (the shelves)
  const tilt = (f) => {
    const x = Math.min(1, Math.max(0, Math.log10(f / 250)))
    return 10 ** ((d.tiltDb * (x - 0.5)) / 20)
  }
  if (d.pitch === 'notes') {
    // a settled, clear pitch becomes the nearest rung of the ladder, at the voice's loudness; on
    // several plates each rings a neighbouring rung (pitchRig.js spreadRungs)
    if (!(m.pitch > 0) || m.clarity < 0.8 || !ladder.length) return out
    const L = ladder.length
    const pos = Math.log(m.pitch / d.notesLo) / Math.log(d.notesHi / d.notesLo)
    const i = Math.max(0, Math.min(L - 1, Math.round(pos * (L - 1))))
    spreadRungs(i, nPlates, L).forEach((r, p) => out[p].push({ f: ladder[r], a: m.rms * Math.SQRT2 * g * tilt(m.pitch), fIn: m.pitch }))
    return out
  }
  const fold = d.pitch === 'fold' || d.pitch === 'foldSnap'
  const snap = d.pitch === 'snap' || d.pitch === 'foldSnap'
  const mapped = []
  for (const p of m.partials) {
    let f = p.f
    if (fold) f = foldInto(f, d.foldLo, d.foldHi)
    if (snap && snapList.length) {
      const j = nearest(snapList, f)
      const cents = Math.abs(1200 * Math.log2(snapList[j] / f))
      if (cents <= d.window) f = snapList[j]
      else if (d.outside === 'drop') continue
    }
    mapped.push({ f, a: p.a * g * tilt(p.f), fIn: p.f })
  }
  if (nPlates === 1) {
    out[0] = mapped
    return out
  }
  if (d.split === 'band') {
    const xo = crossovers(d)
    for (const p of mapped) {
      let b = 0
      while (b < xo.length && p.f >= xo[b]) b++
      out[b].push(p)
    }
    return out
  }
  // by note: harmonic families of the input, lowest harmonic wins, loudest roots first
  const live = [...mapped].sort((p, q) => p.fIn - q.fIn)
  if (!live.length) return out
  const top = Math.max(...live.map((p) => p.a))
  const harmonicOf = (f, f0) => {
    const h = Math.round(f / f0)
    return h >= 2 && Math.abs(f / f0 - h) < 0.03 * h ? h : 0
  }
  let roots = []
  for (const p of live) if (p.a >= 0.15 * top && !roots.some((r) => harmonicOf(p.fIn, r.fIn))) roots.push(p)
  if (!roots.length) roots = [live[0]]
  while (roots.length > nPlates) {
    let q = 0
    for (let i = 1; i < roots.length; i++) if (roots[i].a < roots[q].a) q = i
    roots.splice(q, 1)
  }
  roots.sort((p, q) => p.fIn - q.fIn)
  for (const p of live) {
    let best = -1
    let bestH = Infinity
    roots.forEach((r, i) => {
      if (r === p) {
        best = i
        bestH = 1
        return
      }
      const h = harmonicOf(p.fIn, r.fIn)
      if (h && h < bestH) {
        bestH = h
        best = i
      }
    })
    if (best < 0) {
      best = 0
      roots.forEach((r, i) => {
        if (Math.abs(Math.log(p.fIn / r.fIn)) < Math.abs(Math.log(p.fIn / roots[best].fIn))) best = i
      })
    }
    out[best].push(p)
  }
  return out
}

/**
 * The covariance one plate settles to under its partials, at the pattern's amp: a fixed level,
 * or Auto (the plate held at its target rms g, within the amp's range). Returns the twin's
 * snapshot { K, idx, C } (m/s²)², with total (g²) and gainDb.
 */
export function plateMoment(plate, partials, d, { K = 32 } = {}) {
  if (!partials.length) return null
  const unit = partials.map((p) => ({ f: p.f, a: p.a * d.level * g0 }))
  const snap = steadyCovariance(plate, unit, { K })
  let tr = 0
  for (let i = 0; i < snap.K; i++) tr += snap.C[i * snap.K + i]
  let gainDb = 0
  if (d.levelMode === 'auto' && tr > 0) {
    gainDb = 20 * Math.log10((d.target * g0) / Math.sqrt(tr))
    gainDb = Math.max(AUTO_DOWN, Math.min(AUTO_UP, gainDb))
    const s = 10 ** (gainDb / 10)
    for (let i = 0; i < snap.C.length; i++) snap.C[i] *= s
    tr *= s
  }
  return { ...snap, total: tr / (g0 * g0), gainDb }
}

// the plate's basis sampled on a G-grid (cell centres), cached per set and G
const gridCache = new WeakMap()
function basisGrid(plate, G) {
  let byG = gridCache.get(plate.set)
  if (!byG) gridCache.set(plate.set, (byG = new Map()))
  if (byG.has(G)) return byG.get(G)
  const { N, S, basis } = setTables(plate.set, 512)
  const phi = new Float64Array(N * G)
  for (let b = 0; b < N; b++) {
    for (let i = 0; i < G; i++) {
      const j = Math.min(S - 1, Math.max(0, Math.round(((i + 0.5) * S) / G - 0.5)))
      phi[b * G + i] = basis[b * S + j]
    }
  }
  const out = { N, phi }
  byG.set(G, out)
  return out
}

/** V = Σ u_k² (g²) on a G×G grid over the plate square, row 0 at y = −½. */
export function fieldGrid(plate, shapes, G = 96) {
  const { N, phi } = basisGrid(plate, G)
  const V = new Float64Array(G * G)
  const T = new Float64Array(N * G)
  const NN = N * N
  for (let k = 0; k < shapes.K; k++) {
    const W = shapes.shapes
    const base = k * NN
    let any = false
    for (let i = 0; i < NN; i++) if (W[base + i] !== 0) any = true
    if (!any) continue
    for (let a = 0; a < N; a++) {
      for (let iy = 0; iy < G; iy++) {
        let s = 0
        for (let b = 0; b < N; b++) s += W[base + a * N + b] * phi[b * G + iy]
        T[a * G + iy] = s
      }
    }
    for (let iy = 0; iy < G; iy++) {
      for (let ix = 0; ix < G; ix++) {
        let u = 0
        for (let a = 0; a < N; a++) u += phi[a * G + ix] * T[a * G + iy]
        V[iy * G + ix] += u * u
      }
    }
  }
  return V
}

/** The plate's own mask on the grid: 1 on the plate, 0 off it (a disc's corners). */
export function plateMask(shape, G) {
  const m = new Float32Array(G * G)
  for (let iy = 0; iy < G; iy++) {
    for (let ix = 0; ix < G; ix++) {
      const x = -0.5 + (ix + 0.5) / G
      const y = -0.5 + (iy + 0.5) / G
      m[iy * G + ix] = shape === 'circle' ? (x * x + y * y <= 0.25 ? 1 : 0) : 1
    }
  }
  return m
}

/**
 * The settled sand under V (g²): grains hop wherever the peak acceleration √(2V) beats the
 * threshold, so the sand ends in the quiet set; the sprinkle that was already there stays, the
 * rest joins it. Returns density (1 = the even sprinkle) on the grid.
 *
 * A plate loud enough that almost nowhere is below the threshold never lets its sand rest, but the
 * sand still crowds where it shakes least (its hops shrink there, and the drift carries it down the
 * shaking): then the quiet set is the quietest `least` of the plate, its edge as much softer as it's
 * over the threshold, the haze the dancing grains make.
 */
export function settledSand(V, mask, { threshold = 1, least = 0.06 } = {}) {
  const n = V.length
  const q = new Float32Array(n)
  const gammas = []
  for (let i = 0; i < n; i++) if (mask[i]) gammas.push(Math.sqrt(2 * V[i]))
  gammas.sort((a, b) => a - b)
  const t = Math.max(threshold, gammas.length ? gammas[Math.floor(least * (gammas.length - 1))] : 0)
  const soft = 0.15 * threshold + 0.5 * (t - threshold)
  let plate = 0
  let quiet = 0
  for (let i = 0; i < n; i++) {
    if (!mask[i]) continue
    const gamma = Math.sqrt(2 * V[i])
    // a soft edge, 15% of the threshold wide (wider over it)
    const w = Math.min(1, Math.max(0, (t - gamma) / soft + 0.5))
    q[i] = w
    plate += 1
    quiet += w
  }
  const d = new Float32Array(n)
  if (!plate) return d
  const fill = quiet > 0 ? plate / quiet : 0 // all the sand, spread over the quiet set
  for (let i = 0; i < n; i++) d[i] = mask[i] ? q[i] * fill : 0
  return d
}

/**
 * The whole moment for a pattern: per plate { partials, snap, shapes, V } and the settled sand of
 * all its plates (one exposure). plates: the pattern's plates (plate.js); res: their resonances;
 * ladder: Plate notes' resonances (design.js ladderFor: the bow's, at the pattern's detail).
 */
export function twinMoment(d, plates, res, m, { G = 96, K = 32, ladder = ladderOf(res) } = {}) {
  const snapList = res.map((r) => r.f)
  const heard = rigPartials(d, m, snapList, ladder)
  const mask = plateMask(plates[0].shape, G)
  const sand = new Float32Array(G * G)
  const per = plates.map((plate, p) => {
    const partials = heard[p] || []
    const snap = plateMoment(plate, partials, d, { K })
    let V = null
    let shapes = null
    if (snap) {
      shapes = new Principal(plate, 4).shapes(snap)
      V = fieldGrid(plate, shapes, G)
    }
    const s = settledSand(V ?? new Float64Array(G * G), mask, { threshold: d.threshold })
    // several plates in one exposure: each spot shows the brightest plate's salt (the rig's view
    // lightens one picture with every plate; an idle plate's even sprinkle doesn't grey the rest)
    for (let i = 0; i < s.length; i++) sand[i] = Math.max(sand[i], s[i])
    return { partials, snap, shapes, V }
  })
  return { G, mask, sand, plates: per }
}
