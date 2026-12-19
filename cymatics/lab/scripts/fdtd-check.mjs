// fdtd-check: the modal bank against an independent finite-difference simulation.
//
//   node scripts/fdtd-check.mjs
//
// A simply supported square plate (exact modes 2·sin(mπx)·sin(nπy), Ω = π²(m² + n²)) in plate
// units (ρh = D = a = 1), driven by a point force:
//   FDTD:  u_tt + 2σ u_t = −∇⁴u + f(t) δ(x − x0), leapfrog on a grid, ∇⁴ as the 5-point Laplacian
//          applied twice with u = ∇²u = 0 on the edges (exactly the simply supported condition);
//   bank:  the same plate as a sum of its exact modes in modalBank.js, force drive.
// They share nothing but the physics. Steady state and ring-down must agree within 1%.
import { ModalBank } from '../src/engine/modalBank.js'

const NX = 32
const h = 1 / NX
const k = (0.9 * h * h) / 4 // leapfrog limit for the plate is h²/4
const n1 = NX - 1 // interior nodes per side
const drive = [Math.round(0.31 * NX), Math.round(0.42 * NX)]
const watch = [Math.round(0.73 * NX), Math.round(0.21 * NX)]
let failed = 0

function fdtd(sigma, force, steps, onStep) {
  const size = (NX + 1) * (NX + 1)
  let u0 = new Float64Array(size) // u^{n−1}
  let u1 = new Float64Array(size) // u^n
  let u2 = new Float64Array(size) // u^{n+1}
  const L = new Float64Array(size)
  const at = (i, j) => i * (NX + 1) + j
  const ih2 = 1 / (h * h)
  const a = 1 + sigma * k
  const b = 1 - sigma * k
  const di = at(drive[0], drive[1])
  for (let n = 0; n < steps; n++) {
    // L = ∇²u with u = 0 on the edges; L = 0 on the edges too
    for (let i = 1; i <= n1; i++) {
      for (let j = 1; j <= n1; j++) {
        const c = at(i, j)
        L[c] = (u1[c - (NX + 1)] + u1[c + (NX + 1)] + u1[c - 1] + u1[c + 1] - 4 * u1[c]) * ih2
      }
    }
    for (let i = 1; i <= n1; i++) {
      for (let j = 1; j <= n1; j++) {
        const c = at(i, j)
        const bih = (L[c - (NX + 1)] + L[c + (NX + 1)] + L[c - 1] + L[c + 1] - 4 * L[c]) * ih2
        u2[c] = (2 * u1[c] - b * u0[c] - k * k * bih) / a
      }
    }
    u2[di] += (k * k * force(n) * ih2) / a
    const t = u0
    u0 = u1
    u1 = u2
    u2 = t
    onStep?.(n, u1[at(watch[0], watch[1])])
  }
}

function bank(sigma, force, steps, onStep, modesPerSide = 24) {
  const w = []
  const phi0 = []
  const phiW = []
  const x0 = drive.map((d) => d * h)
  const x1 = watch.map((d) => d * h)
  for (let m = 1; m <= modesPerSide; m++) {
    for (let n = 1; n <= modesPerSide; n++) {
      const om = Math.PI * Math.PI * (m * m + n * n)
      w.push(om)
      phi0.push(2 * Math.sin(m * Math.PI * x0[0]) * Math.sin(n * Math.PI * x0[1]))
      phiW.push(2 * Math.sin(m * Math.PI * x1[0]) * Math.sin(n * Math.PI * x1[1]))
    }
  }
  const nm = w.length
  const spec = {
    n: nm,
    w: Float64Array.from(w),
    zeta: Float64Array.from(w, (om) => sigma / om),
    phi0: Float64Array.from(phi0),
    phiPick: Float64Array.from(phiW),
    M: 1,
    R: 0,
    mu: 0, // a pure force: F = drive
    kappa: 1,
    ws: 0,
    zs: 0,
  }
  const b = new ModalBank(spec, { sampleRate: 1 / k, K: 4 })
  const one = new Float32Array(1)
  const f64 = new Float64Array(1)
  for (let n = 0; n < steps; n++) {
    f64[0] = force(n)
    one[0] = f64[0]
    b.process(one)
    let u = 0
    for (let i = 0; i < nm; i++) u += phiW[i] * b.q1[i]
    onStep?.(n, u)
  }
}

function report(name, ok, detail) {
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  ${detail}`)
}

// 1. Steady state between the first two resonances
{
  const sigma = 1.5
  const W = 3.5 * Math.PI * Math.PI // between (1,1) at 2π² and (1,2) at 5π²
  const steps = Math.round(9 / k)
  const period = (2 * Math.PI) / W
  const tailSteps = Math.round((6 * period) / k)
  const force = (n) => Math.sin(W * n * k)
  const amp = (run) => {
    let lo = Infinity
    let hi = -Infinity
    run(sigma, force, steps, (n, u) => {
      if (n >= steps - tailSteps) {
        lo = Math.min(lo, u)
        hi = Math.max(hi, u)
      }
    })
    return (hi - lo) / 2
  }
  const t0 = performance.now()
  const a = amp(fdtd)
  const b = amp(bank)
  report('steady state, off resonance', Math.abs(b / a - 1) < 0.01, `FDTD ${a.toExponential(4)} vs bank ${b.toExponential(4)} (${((b / a - 1) * 100).toFixed(2)}%) in ${((performance.now() - t0) / 1000).toFixed(1)} s`)
}

// 2. Near the (1,1) resonance
{
  const sigma = 1.0
  const W = 2 * Math.PI * Math.PI * 1.02
  const steps = Math.round(12 / k)
  const period = (2 * Math.PI) / W
  const tailSteps = Math.round((6 * period) / k)
  const force = (n) => Math.sin(W * n * k)
  const amp = (run) => {
    let lo = Infinity
    let hi = -Infinity
    run(sigma, force, steps, (n, u) => {
      if (n >= steps - tailSteps) {
        lo = Math.min(lo, u)
        hi = Math.max(hi, u)
      }
    })
    return (hi - lo) / 2
  }
  const a = amp(fdtd)
  const b = amp(bank)
  report('steady state, near the first resonance', Math.abs(b / a - 1) < 0.01, `FDTD ${a.toExponential(4)} vs bank ${b.toExponential(4)} (${((b / a - 1) * 100).toFixed(2)}%)`)
}

// 3. Ring-down after the drive stops
{
  const sigma = 0.6
  const W = 2 * Math.PI * Math.PI
  const on = Math.round(6 / k)
  const steps = on + Math.round(3 / k)
  const force = (n) => (n < on ? Math.sin(W * n * k) : 0)
  const decay = (run) => {
    // peak |u| in two windows a while after the drive stops
    const win = Math.round((2 * Math.PI) / W / k) * 2
    const s1 = on + Math.round(0.5 / k)
    const s2 = on + Math.round(2.5 / k)
    let p1 = 0
    let p2 = 0
    run(sigma, force, steps, (n, u) => {
      if (n >= s1 && n < s1 + win) p1 = Math.max(p1, Math.abs(u))
      if (n >= s2 && n < s2 + win) p2 = Math.max(p2, Math.abs(u))
    })
    return { rate: Math.log(p1 / p2) / ((s2 - s1) * k), p1 }
  }
  const a = decay(fdtd)
  const b = decay(bank)
  report('ring-down rate', Math.abs(b.rate / a.rate - 1) < 0.01 && Math.abs(a.rate / sigma - 1) < 0.03, `FDTD ${a.rate.toFixed(4)}/s, bank ${b.rate.toFixed(4)}/s, σ ${sigma}`)
  report('ring-down amplitude', Math.abs(b.p1 / a.p1 - 1) < 0.01, `FDTD ${a.p1.toExponential(4)} vs bank ${b.p1.toExponential(4)} (${((b.p1 / a.p1 - 1) * 100).toFixed(2)}%)`)
}

console.log(failed ? `\n${failed} check(s) failed` : '\nFDTD and the modal bank agree')
process.exit(failed ? 1 : 0)
