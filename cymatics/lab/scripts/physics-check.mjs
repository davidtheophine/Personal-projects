// physics-check: is the simulated plate a real plate?
//
//   npm run physics-check
//
// Every claim the rig makes about accuracy is checked here against the literature or against an
// independent calculation. Exit code 1 if anything fails.
import { squareModes, beamIntegrals, evalCoef } from '../src/engine/ritz.js'
import { makePlate, bankSpec, modeSet, omegaReliable, omegaReliableCircle, circleSet, textbookModes } from '../src/engine/plate.js'
import { circleModes } from '../src/engine/circle.js'
import { resonances, meanSquareG, steadyCovariance, modalResponse } from '../src/engine/response.js'
import { ModalBank } from '../src/engine/modalBank.js'
import { Principal } from '../src/engine/principal.js'
import { quadrature } from '../src/engine/beams.js'
import { g0 } from '../src/engine/materials.js'
import { LIQUIDS, faraday, layerLoad } from '../src/engine/liquid.js'
import { LAYOUTS, blockPosts } from '../src/engine/sheet.js'

const rows = []
let failed = 0
function check(name, ok, detail) {
  rows.push([ok ? 'pass' : 'FAIL', name, detail])
  if (!ok) failed++
  console.log(`${ok ? 'pass' : 'FAIL'}  ${name}  ${detail}`)
}
const cents = (a, b) => 1200 * Math.log2(a / b)

// 1. The free square plate against Leissa (1969), ν = 0.3: Ω = ω a² √(ρh/D)
{
  const leissa = [
    ['B2', 13.468],
    ['B1', 19.596],
    ['A1', 24.27],
    ['E', 34.801],
    ['E', 61.093],
    ['A1', 63.686],
    ['A2', 69.272],
  ]
  const { modes } = squareModes(40, 0.3)
  const elastic = modes.filter((m) => m.omega > 1e-6 && !(m.cls === 'E' && m.pair < m.index))
  let worst = 0
  const got = leissa.map(([cls, om], k) => {
    const m = elastic[k]
    const err = (m.omega - om) / om
    if (m.cls !== cls) worst = Infinity
    worst = Math.max(worst, Math.abs(err))
    return `${m.cls} ${m.omega.toFixed(3)}`
  })
  check('square plate vs Leissa (first 7 elastic)', worst < 0.02, `worst ${(worst * 100).toFixed(2)}% · ${got.join(', ')}`)
  const rigid = modes.filter((m) => m.omega < 1e-6).map((m) => m.cls)
  check('three rigid modes (translation + two rotations)', rigid.length === 3 && rigid.filter((c) => c === 'E').length === 2, rigid.join(' '))
}

// 1b. The free circular plate against Leissa (ν = 0.33): λ² = ωR²√(ρh/D) = Ω/4 in plate units
{
  const leissa = [
    [2, 0, 5.253],
    [0, 1, 9.084],
    [3, 0, 12.23],
    [1, 1, 20.52],
  ]
  const modes = circleModes(0.33, 400)
  let worst = 0
  const got = leissa.map(([n, s, l2]) => {
    const m = modes.find((q) => q.n === n && q.s === s && q.omega > 0)
    const err = Math.abs(m.omega / 4 / l2 - 1)
    worst = Math.max(worst, err)
    return `(${n},${s}) ${(m.omega / 4).toFixed(3)}`
  })
  check('circular plate vs Leissa', worst < 0.005, `worst ${(worst * 100).toFixed(2)}% · ${got.join(', ')}`)
  const set = circleSet(0.33, 32)
  const lim = omegaReliableCircle(32)
  const worstRes = Math.max(...set.filter((m) => m.omega <= lim).map((m) => m.residual))
  check('circle drawn on the beam basis', worstRes < 0.02, `${set.length} modes to Ω ${lim.toFixed(0)}, worst projection error ${(worstRes * 100).toFixed(2)}%`)
  const centre = makePlate({ shape: 'circle', material: 'brass', drive: { at: [0, 0], kind: 'shaker' } })
  const ns = new Set(centre.modes.filter((m) => !m.rigid).map((m) => m.nm[0]))
  check('centre-bolted circle makes rings only', ns.size === 1 && ns.has(0), `nodal diameters reached: ${[...ns].join(' ')}`)
}

// 2. Convergence: the basis resolves what plate.js says it does
for (const [Na, Nb] of [
  [28, 36],
  [40, 48],
]) {
  const a = squareModes(Na, 0.3).modes
  const b = squareModes(Nb, 0.3).modes
  const lim = omegaReliable(Na)
  let worst = 0
  let count = 0
  for (const cls of ['A1', 'B1', 'B2', 'A2', 'E']) {
    const ma = a.filter((m) => m.cls === cls && m.omega > 1e-6 && m.omega < lim)
    const mb = b.filter((m) => m.cls === cls && m.omega > 1e-6)
    ma.forEach((m, i) => {
      worst = Math.max(worst, (m.omega - mb[i].omega) / mb[i].omega)
      count++
    })
  }
  check(`basis ${Na} vs ${Nb} agree up to Ω ${lim.toFixed(0)}`, worst < 0.01, `${count} modes, worst ${(worst * 100).toFixed(3)}%`)
}

// 3. Orthonormality of the modes over the plate (mean φ² = 1)
{
  const N = 32
  const ints = beamIntegrals(N)
  const { modes } = squareModes(N, 0.3, ints)
  const pick = [3, 5, 6, 9, 14, 30, 60].map((i) => modes[i])
  const q = quadrature(48, 8)
  let worst = 0
  for (let p = 0; p < pick.length; p++) {
    for (let r = p; r < pick.length; r++) {
      let s = 0
      for (let i = 0; i < q.x.length; i += 1) {
        for (let j = 0; j < q.x.length; j += 1) {
          s += q.w[i] * q.w[j] * evalCoef(ints.basis, pick[p].coef, q.x[i], q.x[j]).w * evalCoef(ints.basis, pick[r].coef, q.x[i], q.x[j]).w
        }
      }
      worst = Math.max(worst, Math.abs(s - (p === r ? 1 : 0)))
    }
  }
  check('modes orthonormal over the plate', worst < 1e-6, `worst |∫φᵢφⱼ − δ| ${worst.toExponential(1)}`)
}

// 4. The modal bank is the twin's time-domain self (held sine, steady state), for every drive
const benchPlates = {
  shaker: makePlate({ drive: { at: [0, 0], kind: 'shaker' } }),
  driver: makePlate({ drive: { at: [0, 0], kind: 'driver' } }),
  force: makePlate({ drive: { at: [0, 0], kind: 'force' } }),
  offCentre: makePlate({ drive: { at: [0.17, 0.09], kind: 'shaker' } }),
  circle: makePlate({ shape: 'circle', material: 'brass', size: 0.3, thickness: 1e-3, drive: { at: [0.15, 0.04], kind: 'shaker' } }),
}
function bankSteady(plate, f, level = 0.05, fs = 48000) {
  const bank = new ModalBank(bankSpec(plate), { sampleRate: fs })
  const a = level * g0
  const secs = Math.max(1.5, (14 * plate.Q) / (2 * Math.PI * f))
  const n = Math.round(secs * fs)
  const drive = new Float32Array(n)
  for (let i = 0; i < n; i++) drive[i] = a * Math.sin((2 * Math.PI * f * i) / fs)
  // measure over a whole number of periods, about 0.5 s
  const tail = Math.round(Math.max(1, Math.round(0.5 * f)) * (fs / f))
  bank.process(drive, null, 0, n - tail)
  let ms = 0
  let peakW0 = 0
  for (let s = n - tail; s < n; s++) {
    bank.process(drive, null, s, s + 1)
    let e = 0
    for (let i = 0; i < bank.n; i++) e += bank.acc[i] ** 2
    ms += e
    peakW0 = Math.max(peakW0, Math.abs(bank.bolt.w0))
  }
  return { ms: ms / tail / (g0 * g0), peakW0, bank }
}
for (const [name, plate] of Object.entries(benchPlates)) {
  const res = resonances(plate)
  let worst = 0
  const fs = [res[1].f, 0.5 * (res[1].f + res[2].f), res[3].f, res[6].f]
  for (const f of fs) {
    const { ms } = bankSteady(plate, f)
    worst = Math.max(worst, Math.abs(ms / meanSquareG(plate, f, 0.05) - 1))
  }
  check(`modal bank = twin, ${name} (${plate.modes.length} modes)`, worst < 0.01, `worst ${(worst * 100).toFixed(2)}% at ${fs.map((f) => f.toFixed(1)).join(', ')} Hz`)
}

// 5. Ring-down matches Q (force drive, so the plate rings at its own resonances)
{
  const plate = benchPlates.force
  const r = resonances(plate)[2]
  const fs = 48000
  const bank = new ModalBank(bankSpec(plate), { sampleRate: fs })
  const n = Math.round(((12 * plate.Q) / (2 * Math.PI * r.f)) * fs)
  const drive = new Float32Array(n)
  for (let i = 0; i < n; i++) drive[i] = 0.05 * g0 * Math.sin((2 * Math.PI * r.f * i) / fs)
  bank.process(drive)
  const quiet = new Float32Array(Math.round(0.002 * fs))
  const energy = () => {
    let e = 0
    for (let i = 0; i < bank.n; i++) e += bank.acc[i] ** 2
    return e
  }
  // average the energy over whole periods at two times, fit the exponential
  const period = Math.round(fs / r.f) * 4
  const measure = () => {
    let s = 0
    const one = new Float32Array(1)
    for (let k = 0; k < period; k++) {
      bank.process(one)
      s += energy()
    }
    return s / period
  }
  bank.process(quiet)
  const t1 = 0.002 + period / fs / 2
  const e1 = measure()
  const gap = Math.round(0.4 * fs)
  bank.process(new Float32Array(gap))
  const e2 = measure()
  const dt = (gap + period) / fs
  const rate = Math.log(e1 / e2) / dt // energy decays at ω/Q
  const expected = (2 * Math.PI * r.f) / plate.Q
  check('ring-down matches Q', Math.abs(rate / expected - 1) < 0.02, `decay ${rate.toFixed(3)}/s vs ω/Q ${expected.toFixed(3)}/s (t₁ ${t1.toFixed(3)} s)`)
}

// 6. The stiff shaker holds the bolt to its own motion (the suspension-filtered signal)
{
  const plate = benchPlates.shaker
  const fs = 48000
  for (const f of [200, 1000, resonances(plate)[3].f]) {
    const { peakW0 } = bankSteady(plate, f)
    const w = 2 * Math.PI * f
    const T = 1 / fs
    const wt = (2 * Math.sin(0.5 * w * T)) / T
    const d = plate.driver
    const expect = (0.05 * g0) / Math.hypot(d.ws * d.ws - wt * wt, (2 * d.zs * d.ws * Math.sin(w * T)) / T)
    check(`shaker holds the bolt at ${f.toFixed(1)} Hz`, Math.abs(peakW0 / expect - 1) < 0.01, `|w0| ${(peakW0 * 1e6).toFixed(4)} µm vs ${(expect * 1e6).toFixed(4)} µm`)
  }
}

// 7. The bank's resonances are the ideal plate's (impulse-invariant discretisation)
{
  for (const [name, plate] of Object.entries({ shaker: benchPlates.shaker, force: benchPlates.force })) {
    const a = resonances(plate)
    const b = resonances(plate, { fs: Infinity })
    let worstLow = 0
    let worst = 0
    for (const r of a) {
      const m = b.reduce((p, q) => (Math.abs(q.f - r.f) < Math.abs(p.f - r.f) ? q : p))
      const c = Math.abs(cents(r.f, m.f))
      worst = Math.max(worst, c)
      if (r.f < 2500) worstLow = Math.max(worstLow, c)
    }
    check(`simulated vs ideal resonances, ${name}`, worstLow < 3 && worst < 15 && a.length === b.length, `${a.length} vs ${b.length}; ≤${worstLow.toFixed(2)} cents below 2.5 kHz, ≤${worst.toFixed(2)} to ${plate.fmax.toFixed(0)} Hz`)
  }
}

// 8. A shaker's resonances are the plate pinned at the bolt: they interlace with the free ones
{
  const s = resonances(benchPlates.shaker).map((r) => r.f)
  const f = resonances(benchPlates.force).map((r) => r.f)
  let ok = true
  for (let i = 0; i + 1 < Math.min(s.length, f.length); i++) if (!(f[i] < s[i + 1] && s[i + 1] < f[i + 1] + 1e-9)) ok = false
  check('pinned resonances interlace the free ones', ok, `free ${f.slice(0, 5).map((x) => x.toFixed(0)).join(' ')} · pinned ${s.slice(0, 5).map((x) => x.toFixed(0)).join(' ')} Hz`)
}

// 9. A centre bolt reaches only the fully symmetric modes; an off-centre one reaches every class
{
  const c = new Set(benchPlates.shaker.modes.filter((m) => !m.rigid).map((m) => m.cls))
  const o = new Set(benchPlates.offCentre.modes.filter((m) => !m.rigid).map((m) => m.cls))
  check('centre drive couples to A1 only', c.size === 1 && c.has('A1'), [...c].join(' '))
  check('off-centre drive couples to every class', o.size === 5, [...o].join(' '))
}

// 10. A held tone's covariance has rank 2, and two principal shapes carry all of V
{
  const plate = benchPlates.offCentre
  const r = resonances(plate)[4]
  const cov = steadyCovariance(plate, [{ f: r.f, a: 0.05 * g0 }])
  const P = new Principal(plate)
  const out = P.shapes(cov)
  const share = (out.lambda[0] + out.lambda[1]) / out.total
  check('one tone → two shapes carry V', share > 0.999999, `share ${(share * 100).toFixed(5)}% · Γ_rms ${Math.sqrt(out.total).toFixed(2)} g`)
  const two = steadyCovariance(plate, [
    { f: r.f, a: 0.05 * g0 },
    { f: resonances(plate)[7].f, a: 0.05 * g0 },
  ])
  const out2 = new Principal(plate).shapes(two)
  const share2 = out2.lambda.reduce((s, x) => s + x, 0) / out2.total
  check('two tones → four shapes carry V', share2 > 0.999999, `share ${(share2 * 100).toFixed(5)}%`)
}

// 11. Stable: loud noise on every drive, then silence decays to nothing (no growing mode)
{
  const fs = 48000
  const noiseBlocks = 200 // 20 s
  const total = 1200 // then 100 s of silence
  for (const [name, plate] of Object.entries(benchPlates)) {
    const bank = new ModalBank(bankSpec(plate), { sampleRate: fs })
    const block = new Float32Array(4800)
    let s = 99
    let peak = 0
    let e = 0
    for (let k = 0; k < total; k++) {
      if (k < noiseBlocks) {
        for (let i = 0; i < block.length; i++) {
          s = (s * 1103515245 + 12345) >>> 0
          block[i] = ((s / 2 ** 32) * 2 - 1) * 2 * g0 // 2 g at the bolt
        }
      } else if (k === noiseBlocks) block.fill(0)
      bank.process(block)
      e = 0
      for (let i = 0; i < bank.n; i++) e += bank.q1[i] * bank.q1[i]
      if (k < noiseBlocks) peak = Math.max(peak, e)
    }
    const ratio = e / peak
    check(`stable, ${name}`, Number.isFinite(e) && ratio < 1e-12, `20 s of 2 g noise, then 100 s of silence: ${ratio.toExponential(1)} of the peak energy left`)
  }
}

// 12. The bank is deterministic, sample for sample
{
  const plate = benchPlates.offCentre
  const fs = 48000
  const n = fs / 4
  const drive = new Float32Array(n)
  let s = 12345
  for (let i = 0; i < n; i++) {
    s = (s * 1103515245 + 12345) >>> 0
    drive[i] = ((s / 2 ** 32) * 2 - 1) * g0 * 0.1
  }
  const run = () => {
    const b = new ModalBank(bankSpec(plate), { sampleRate: fs })
    const out = new Float32Array(n)
    b.process(drive, out)
    return out
  }
  const a = run()
  const b = run()
  let same = true
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) same = false
  check('bank is deterministic', same, `${n} samples of noise, bit-identical`)
}

// 13. The Textbook model is what it says: Ω = π²(n² + m²), orthonormal products
{
  const t = textbookModes(12)
  const ok = t.every((m) => Math.abs(m.omega - Math.PI ** 2 * (m.nm[0] ** 2 + m.nm[1] ** 2)) < 1e-9)
  const set = modeSet('textbook', null, 12)
  check('textbook modes', ok && set.modes.length === t.length, `${t.length} modes, first ${t.slice(1, 6).map((m) => `(${m.nm})${m.cls}`).join(' ')}`)
}

// 14. Speed: the biggest plate the rig offers, off-centre (every mode couples), in real time?
{
  const plate = makePlate({ material: 'brass', size: 0.5, thickness: 1.2e-3, drive: { at: [0.17, 0.09], kind: 'shaker' } })
  const fs = 48000
  const bank = new ModalBank(bankSpec(plate), { sampleRate: fs })
  const n = fs
  const drive = new Float32Array(n)
  for (let i = 0; i < n; i++) drive[i] = 0.05 * g0 * Math.sin(i * 0.05)
  const t0 = performance.now()
  for (let s = 0; s < n; s += 128) bank.process(drive, null, s, s + 128)
  const ms = performance.now() - t0
  check('big plate runs in real time', ms < 600, `${plate.modes.length} modes to ${plate.fmax.toFixed(0)} Hz (N=${plate.N}): 1 s of audio in ${ms.toFixed(0)} ms`)
}

// 15. A liquid layer only adds its mass: every resonance lower by √(1 + load/ρh), the shapes the same
{
  const liquid = LIQUIDS.mercury
  const load = layerLoad(liquid)
  const spec = { material: 'steel', size: 0.24, thickness: 0.8e-3, drive: { at: [0, 0], kind: 'shaker' } }
  const bare = makePlate(spec)
  const wet = makePlate({ ...spec, load })
  const want = 1 / Math.sqrt(1 + load / (7850 * 0.8e-3))
  const byIndex = new Map(wet.modes.map((m) => [m.index, m]))
  let worst = 0
  let same = true
  let n = 0
  for (const m of bare.modes) {
    const w = byIndex.get(m.index)
    if (m.rigid || !w) continue
    n++
    worst = Math.max(worst, Math.abs(w.f / m.f / want - 1))
    if (w.nz.length !== m.nz.length || w.nzv.some((v, k) => v !== m.nzv[k])) same = false
  }
  check('a liquid layer lowers every note by √(1 + load/ρh)', worst < 1e-9 && same && n > 10, `${liquid.depthMm} mm of mercury (${load.toFixed(1)} kg/m²): ×${want.toFixed(4)}, ${n} modes, worst ${worst.toExponential(1)}, shapes ${same ? 'identical' : 'CHANGED'}`)
  // mercury pools on steel to 2 l_c sin(θ/2), θ ≈ 150°
  const lc = Math.sqrt(liquid.sigma / (liquid.rho * g0))
  const pool = 2 * lc * Math.sin((150 / 2) * (Math.PI / 180)) * 1000
  check('mercury as deep as it pools', Math.abs(liquid.depthMm / pool - 1) < 0.01, `${liquid.depthMm} mm vs 2 l_c sin 75° = ${pool.toFixed(2)} mm`)
}

// 16. Faraday ripples: the dispersion relation solved, the threshold against hand numbers and its f^5/3 law
{
  const w = LIQUIDS.water
  const z = faraday(w, 1000)
  const wF = Math.PI * 1000
  const d = w.depthMm / 1000
  const s = w.sigma / w.rho
  const resid = Math.abs(((g0 * z.k + s * z.k ** 3) * Math.tanh(z.k * d)) / (wF * wF) - 1)
  // deep capillary waves by hand: k = (ω²/(σ/ρ))^⅓, Γ_c = 8νkω/g
  const k0 = Math.cbrt((wF * wF) / s)
  const lam0 = (2 * Math.PI * 1000) / k0
  const gc0 = (8 * w.nu * k0 * wF) / g0
  check('Faraday: the dispersion relation holds', resid < 1e-9, `water at 1 kHz: residual ${resid.toExponential(1)}, ripples ${z.lambdaMm.toFixed(3)} mm at ${z.fF} Hz`)
  check('Faraday: water at 1 kHz by hand', Math.abs(z.lambdaMm / lam0 - 1) < 0.01 && Math.abs(z.gammaC / gc0 - 1) < 0.02, `λ ${z.lambdaMm.toFixed(3)} mm (hand ${lam0.toFixed(3)}), Γ_c ${z.gammaC.toFixed(2)} g (hand ${gc0.toFixed(2)})`)
  const law = faraday(w, 2000).gammaC / z.gammaC
  check('Faraday: the threshold goes as f^5/3', Math.abs(law / 2 ** (5 / 3) - 1) < 0.02, `Γ_c(2 kHz)/Γ_c(1 kHz) = ${law.toFixed(3)} vs 2^5/3 = ${(2 ** (5 / 3)).toFixed(3)}`)
}

// 17. The sheet: one square of an endless plate, its modes the plane waves exactly
{
  // fmax as the app sets it (6 kHz): there the square's basis (L = 7) and the 2×2 block's (L = 14)
  // end at the same wavenumber, so their estimates of the give beyond the basis agree too
  const sheet = makePlate({ shape: 'sheet', bloch: 'together', material: 'steel', size: 0.24, thickness: 0.8e-3, drive: { at: [0, 0], kind: 'shaker' }, fmax: 6000 })
  let worst = 0
  let even = true
  const elastic = sheet.modes.filter((m) => !m.rigid)
  for (const m of elastic) {
    worst = Math.max(worst, Math.abs(m.omega / (Math.PI ** 2 * m.shell) - 1))
    if (m.shell % 4 !== 0) even = false // together: both wavenumbers 2πn, so q_a² + q_b² ≡ 0 (mod 4)
  }
  check('sheet modes are the plane waves', worst < 1e-12 && even && elastic.length > 5, `${elastic.length} shells to 6 kHz, Ω = π²(q_a² + q_b²) to ${worst.toExponential(1)}, first ${elastic.slice(0, 4).map((m) => m.f.toFixed(0)).join(', ')} Hz`)

  // a block of 2×2 squares, a post at each centre, all together, through the lever frame: it is
  // the one square repeated, so it rings at the same notes and shakes as hard (the odd waves cancel
  // between the posts)
  const C = 2
  const block = makePlate({
    shape: 'sheet',
    bloch: 'together',
    material: 'steel',
    size: C * 0.24,
    thickness: 0.8e-3,
    drive: { at: [0, 0], kind: 'shaker' },
    posts: blockPosts(C, 'together', 0, 1).map(({ at, sign }) => ({ at, sign })),
    fmax: 6000,
  })
  const fa = elastic.map((m) => m.f)
  const fb = block.modes.filter((m) => !m.rigid).map((m) => m.f)
  let worstF = fa.length === fb.length ? 0 : Infinity
  for (let i = 0; i < Math.min(fa.length, fb.length); i++) worstF = Math.max(worstF, Math.abs(fb[i] / fa[i] - 1))
  check('a 2×2 block on its lever frame rings as one square', worstF < 1e-9, `${fb.length} vs ${fa.length} shells, worst ${worstF.toExponential(1)}`)
  // as hard: the shaker holds its post to the signal whatever it carries (plate.js DRIVERS)
  let worstG = 0
  const probe = [0.5 * (fa[0] + fa[1]), 0.5 * (fa[2] + fa[3]), 0.97 * fa[4]]
  for (const f of probe) worstG = Math.max(worstG, Math.abs(meanSquareG(block, f) / meanSquareG(sheet, f) - 1))
  check('… and shakes as hard', worstG < 0.01, `mean-square acceleration at ${probe.map((f) => f.toFixed(0)).join(', ')} Hz: worst ${(worstG * 100).toFixed(3)}%`)
}

// 18. The posts' layouts: posts in order make a figure in order. The shaking the salt feels,
// V = |u|², has the posts' symmetry at every note: the kaleidoscope's mirrors across its middle,
// the pinwheel's quarter turn round it (and no mirror), and wild posts neither.
{
  const sheetOf = (layout) => {
    const C = LAYOUTS[layout].block
    return makePlate({
      shape: 'sheet',
      bloch: 'together',
      material: 'steel',
      size: C * 0.24,
      thickness: 0.8e-3,
      drive: { at: [0, 0], kind: 'shaker' },
      posts: blockPosts(C, 'together', 0.6, 1, layout).map(({ at, sign }) => ({ at, sign })),
      fmax: 6000,
    })
  }
  // V at (x, y) for the plate held at f
  const field = (plate, f) => {
    const { re, im } = modalResponse(plate, 2 * Math.PI * f)
    return (x, y) => {
      let ur = 0
      let ui = 0
      plate.modes.forEach((m, i) => {
        if (!(re[i] || im[i])) return
        const { w } = evalCoef(plate.set.basis, m.coef, x, y)
        ur += re[i] * w
        ui += im[i] * w
      })
      return ur * ur + ui * ui
    }
  }
  // how far V is from its image under a map, against V's own spread, over a grid of the block
  const asym = (V, map) => {
    let d = 0
    let s = 0
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        const x = -0.47 + (0.94 * i) / 8 + 0.013
        const y = -0.47 + (0.94 * j) / 8 + 0.029
        const a = V(x, y)
        const [mx, my] = map(x, y)
        d += (a - V(mx, my)) ** 2
        s += a * a
      }
    }
    return Math.sqrt(d / Math.max(s, 1e-300))
  }
  const mirror = (x, y) => [-x, y]
  const turn = (x, y) => [-y, x]
  const notes = (plate) => {
    const el = plate.modes.filter((m) => !m.rigid)
    return [0.5 * (el[3].f + el[4].f), 0.98 * el[8].f, 1.01 * el[12].f]
  }
  const kal = sheetOf('mirror')
  const pin = sheetOf('pinwheel')
  const wild = sheetOf('wild')
  let kalM = 0
  let pinT = 0
  let pinM = Infinity
  for (const f of notes(kal)) kalM = Math.max(kalM, asym(field(kal, f), mirror), asym(field(kal, f), (x, y) => [x, -y]))
  for (const f of notes(pin)) {
    const V = field(pin, f)
    pinT = Math.max(pinT, asym(V, turn))
    pinM = Math.min(pinM, asym(V, mirror))
  }
  let wildBest = Infinity
  for (const f of notes(wild)) {
    const V = field(wild, f)
    wildBest = Math.min(wildBest, Math.max(asym(V, mirror), asym(V, turn)))
  }
  check('the kaleidoscope is mirrored across its middle', kalM < 1e-6, `worst ${kalM.toExponential(1)} at three notes`)
  check('the pinwheel turns a quarter and is no mirror', pinT < 1e-6 && pinM > 0.05, `turned ${pinT.toExponential(1)}, mirrored at best ${pinM.toFixed(2)} away`)
  check('wild posts keep neither', wildBest > 0.05, `the most symmetric of three notes is ${wildBest.toFixed(2)} away`)
}

console.log(failed ? `\n${failed} check(s) failed` : `\nall ${rows.length} checks pass`)
process.exit(failed ? 1 : 0)
