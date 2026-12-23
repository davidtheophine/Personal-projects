/*
 * Playing in real time, the wall's clips move on the 30 fps grid the film is rendered on: each is seeked 30 times a
 * second, not on every refresh (60), and half of them (a chequerboard) half a frame out of step with the rest, so on
 * any one refresh only half of them seek. Seeking every clip on every refresh dropped frames from 37.4 to 39.6.
 * Seeked (a render, a scrub, a paused frame) a clip shows exactly t, as before.
 */
let prevT = Number.NaN
let prevNow = 0
let run = 0

/** true once the last few renders each moved t on by the real time since the one before: the player is playing */
export function playingLive(t: number): boolean {
  const now = performance.now()
  const dt = t - prevT
  if (dt === 0) return run >= 2
  const dw = (now - prevNow) / 1000
  run = dt > 0 && dt < 0.1 && Math.abs(dt - dw) < 0.012 ? run + 1 : 0
  prevT = t
  prevNow = now
  return run >= 2
}

/** the film frame on show at t */
export const onFrame = (t: number) => Math.floor(t * 30 + 1e-6) / 30
/** the same, half a frame out of step */
export const onHalfFrame = (t: number) => Math.round(t * 30) / 30
