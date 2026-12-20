// The score's cues: the moments both tracks play to, on the film's own times (script.js), so a retimed film
// takes them with it. On the film's 120 BPM grid (a beat is half a second, a sixteenth an eighth), the
// harmony's turns on its sixteenths.
import { CLOSE, CLOSE_T, K, LAND, STORY, STORY_AT, closeEase, easeOut } from './script.js'

export const S16 = 0.125 // a sixteenth
export const T = (s) => STORY_AT + s // the story's clock, on the film's
export const grid = (t) => Math.round(t / S16) * S16 // the nearest sixteenth

export const WIND = T(1) // the wind's scene
export const STRANDS = T(2.75) // the strands'
export const BLOOM = T(STORY.form[0][0]) // they start to be laid, in colour
export const III = grid(T(K(6.5))) // the colour's climb, three steps up to the land: the first,
export const IV = grid(T(STORY.windGo[0])) // the second, as the wind's lines go,
export const V = grid(T(K(7.75))) // and the last, as it presses flat
export const LANDS = T(LAND) // the print, landed

/** the strands' front as they're laid (script.js formAt, at the close view's mark: field units along the
 * wind), and the times it goes each tenth further, on the sixteenths, from BLOOM to `until`: a glint each */
export function glintTimes(until = V) {
  const F = STORY.form
  const front = (t) => {
    if (t <= F[0][0]) return F[0][1]
    if (t >= F[F.length - 1][0]) return F[F.length - 1][1]
    let i = 0
    while (i < F.length - 2 && t >= F[i + 1][0]) i++
    const u = (t - F[i][0]) / (F[i + 1][0] - F[i][0])
    const e = i === 0 ? easeOut(u) : i === F.length - 2 ? u * u : u
    return F[i][1] + (F[i + 1][1] - F[i][1]) * e
  }
  const out = []
  for (let k = Math.ceil(F[0][1] * 10 + 1e-6); k * 0.1 < F[F.length - 1][1] - 1e-6; k++) {
    let lo = F[0][0]
    let hi = F[F.length - 1][0]
    for (let j = 0; j < 40; j++) {
      const mid = (lo + hi) / 2
      if (front(mid) < k * 0.1) lo = mid
      else hi = mid
    }
    const t = grid(T(hi))
    if (t > BLOOM + 1e-6 && t < until - 1e-6 && !out.includes(t)) out.push(t)
  }
  return out
}

/** the close's quickest moment, and where it lands (closeEase reaches 0.97) */
export function closeMoments() {
  let fast = 0
  let most = 0
  let lands = 1
  for (let u = 0; u < 1; u += 0.001) {
    const v = closeEase(u + 0.001) - closeEase(u)
    if (v > most) [most, fast] = [v, u]
    if (lands === 1 && closeEase(u) >= 0.97) lands = u
  }
  return { fast: CLOSE + fast * CLOSE_T, lands: CLOSE + lands * CLOSE_T }
}
