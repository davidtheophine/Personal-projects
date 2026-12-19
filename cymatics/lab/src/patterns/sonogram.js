// What the timeline's grain ribbon (grainWave.js) reads its harmonics from: a spectrogram, time
// along, pitch up on a log scale (55 Hz – 7 kHz, seven octaves), one column per lane bin, each cell
// 0–255 bright. It isn't drawn any more (David, 2026-12-07: it "looks a bit like an X-ray"); the
// ribbon looks up each harmonic of the note in it, k·f for k = 1…9, so a bright vowel fans the
// strands out and u keeps them slim.
//
//   SONO_ROWS, rowOfF(f)                          the rows, and where a frequency sits (0 at 55 Hz)
//   columnFromMag(mag, binHz, n, out)             a column from an FFT's magnitudes (n points), in dBFS
//   columnFromDb(db, binHz, out)                  a column from an analyser's dB spectrum
//   shadeColumns(dbCols, out, top, span)          dB → 0–255: top is white, span dB under it nothing
//   heldNotes(pitchAt, bins, minBins), noteName(f)  the held notes of a pitch lane, and their names
//                                                 (the names over the ribbon)
export const SONO_ROWS = 144
export const SONO_LO = 55
const OCTAVES = 7
export const rowOfF = (f) => (Math.log2(f / SONO_LO) / OCTAVES) * SONO_ROWS
const fOfRow = (r) => SONO_LO * 2 ** ((r / SONO_ROWS) * OCTAVES)

// a column of dB values from a spectrum in dB per bin: each row the loudest bin in its band, or,
// where a row is narrower than a bin (low down), the spectrum read between the two nearest bins
function rowsFrom(dbAt, nBins, binHz, out) {
  for (let r = 0; r < SONO_ROWS; r++) {
    const f0 = fOfRow(r)
    const f1 = fOfRow(r + 1)
    if (f1 - f0 < binHz) {
      const k = Math.sqrt(f0 * f1) / binHz
      const k0 = Math.min(nBins - 2, Math.floor(k))
      const t = k - k0
      out[r] = dbAt(k0) * (1 - t) + dbAt(k0 + 1) * t
    } else {
      let m = -200
      for (let k = Math.ceil(f0 / binHz); k < f1 / binHz && k < nBins; k++) m = Math.max(m, dbAt(k))
      out[r] = m
    }
  }
  return out
}

/** A column from FFT magnitudes of an n-point Hann-windowed frame: dBFS (a full-scale sine is 0). */
export function columnFromMag(mag, binHz, n, out = new Float32Array(SONO_ROWS)) {
  const ref = n / 4 // a unit sine's peak through a Hann window
  return rowsFrom((k) => 20 * Math.log10(mag[k] / ref + 1e-12), mag.length, binHz, out)
}

/** A column from an AnalyserNode's dB spectrum (Blackman window: a full-scale sine peaks at −13.5). */
export function columnFromDb(db, binHz, out = new Float32Array(SONO_ROWS)) {
  return rowsFrom((k) => (Number.isFinite(db[k]) ? db[k] + 13.5 : -200), db.length, binHz, out)
}

/** dB columns → brightness 0–255: `top` dB is white, `span` dB under it is nothing. */
export function shadeColumns(dbCols, out, top, span) {
  for (let i = 0; i < dbCols.length; i++) {
    const v = (dbCols[i] - (top - span)) / span
    out[i] = v <= 0 ? 0 : v >= 1 ? 255 : Math.round(255 * v)
  }
  return out
}

// --- note names, for the labels along the voice ---------------------------------------------------
const NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
export const noteName = (f) => {
  const m = Math.round(69 + 12 * Math.log2(f / 440))
  return `${NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`
}

/**
 * The held notes in a pitch lane (Hz per bin, 0 where unvoiced): runs of at least `minBins` bins
 * within half a semitone of their running middle. [{ from, to, f }] in bin order (from ≤ to).
 */
export function heldNotes(pitchAt, bins, minBins) {
  const out = []
  let start = -1
  let sum = 0
  let n = 0
  const close = (end) => {
    if (start >= 0 && end - start + 1 >= minBins) out.push({ from: start, to: end, f: 2 ** (sum / n) })
    start = -1
    sum = 0
    n = 0
  }
  for (let i = 0; i < bins; i++) {
    const f = pitchAt(i)
    if (!(f > 0)) {
      close(i - 1)
      continue
    }
    const l = Math.log2(f)
    if (start >= 0 && Math.abs(l - sum / n) * 12 > 0.5) close(i - 1)
    if (start < 0) start = i
    sum += l
    n++
  }
  close(bins - 1)
  return out
}
