// A clip's lanes for the timeline, made once when it loads (session.setClip): its loudness, pitch and
// clarity in LANE_BINS columns, its beats (spectral-flux onsets), its spectrogram, and the moment the
// thumbnails show. Plain JS, so the checks run it in Node.
import { Onsets, mpm, spectrum } from '../engine/features.js'
import { bestMomentSliced, momentAt } from '../engine/twin.js'
import { SONO_ROWS, columnFromMag, shadeColumns } from './sonogram.js'

export const LANE_BINS = 480 // timeline resolution
const SLICE_MS = 5 // it yields this often, so a page keeps its frames while a clip is analysed

export async function analyseClip(x, fs) {
  let sliced = performance.now()
  const breathe = async () => {
    if (performance.now() - sliced < SLICE_MS) return
    await new Promise((r) => setTimeout(r, 0))
    sliced = performance.now()
  }
  const dur = x.length / fs
  const bins = LANE_BINS
  const env = new Float32Array(bins)
  const pitch = new Float32Array(bins)
  const clarity = new Float32Array(bins)
  for (let b = 0; b < bins; b++) {
    const c = Math.round(((b + 0.5) / bins) * x.length)
    const from = Math.max(0, Math.min(x.length - 2048, c - 1024))
    let s = 0
    for (let i = from; i < from + 2048; i++) s += x[i] * x[i]
    env[b] = Math.sqrt(s / 2048)
    if (env[b] > 2e-3) {
      const r = mpm(x, from, 2048, fs, { fmin: 60, fmax: 1500 })
      pitch[b] = r.clarity > 0.8 ? r.f : 0
      clarity[b] = r.clarity
    }
    await breathe()
  }
  // beats: spectral-flux onsets on 1024-point frames, hop 512
  const hop = 512
  const on = new Onsets(hop / fs)
  const mag = new Float64Array(513)
  const beats = []
  for (let i = 0, k = 0; i + 1024 <= x.length; i += hop, k++) {
    spectrum(x, i, 1024, mag)
    const s = on.push(mag)
    if (s > 0) beats.push({ t: (i - hop + 512) / fs, s })
    await breathe()
  }
  // the spectrogram (sonogram.js, the timeline's harmonics): a 4096-point frame at each bin's middle, shaded against the clip's
  // loudest cell, 60 dB down to nothing
  const N = 4096
  const frame = new Float64Array(N / 2 + 1)
  const db = new Float32Array(bins * SONO_ROWS)
  for (let b = 0; b < bins; b++) {
    const c = Math.round(((b + 0.5) / bins) * x.length)
    spectrum(x, Math.max(0, Math.min(x.length - N, c - N / 2)), N, frame)
    columnFromMag(frame, fs / N, N, db.subarray(b * SONO_ROWS, (b + 1) * SONO_ROWS))
    await breathe()
  }
  let top = -120
  for (let i = 0; i < db.length; i++) if (db[i] > top) top = db[i]
  const spec = shadeColumns(db, new Uint8Array(db.length), top, 60)
  const at = await bestMomentSliced(x, fs, breathe)
  return { duration: dur, bins, env, pitch, clarity, beats, spec, moment: momentAt(x, fs, at) }
}
