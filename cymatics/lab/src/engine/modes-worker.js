// Computes plate mode sets off the main thread (a big brass plate's basis takes ~0.6 s).
// In: { id, model, nu, N }. Out: { id, modes: [{ cls, omega, coef, index, pair, nm }] } with the
// coefficient buffers transferred.
import { beamIntegrals, squareModes } from './ritz.js'
import { circleSet, textbookModes } from './plate.js'

self.onmessage = (e) => {
  const { id, model, nu, N } = e.data
  try {
    const modes = model === 'textbook' ? textbookModes(N) : model === 'circle' ? circleSet(nu, N) : squareModes(N, nu, beamIntegrals(N)).modes
    const out = modes.map(({ cls, omega, coef, index, pair, nm, exact, residual }) => ({ cls, omega, coef, index, pair, nm, exact, residual }))
    self.postMessage({ id, modes: out }, out.map((m) => m.coef.buffer))
  } catch (err) {
    self.postMessage({ id, error: String(err?.stack || err) })
  }
}
