// A spring toward a target, set as Apple sets one: the time it takes and its bounce (0: critically
// damped). Ported from Placeprint's levels view (ushuaia/placeprint/lab/app/Levels.jsx). Stepped at
// 240 Hz whatever the frame rate, so a slow frame never overshoots.
//
//   const s = new Spring(x0, duration = 0.6, bounce = 0)
//   s.to = 1; s.step(dt)      s.x is where it is now, s.v how fast it's going
//   s.tune(duration, bounce)  retune in flight (it keeps its place and speed)
//   s.snap(x)                 there now, at rest
//   s.moving                  still on its way
export class Spring {
  constructor(x, duration = 0.6, bounce = 0) {
    this.x = x
    this.v = 0
    this.to = x
    this.tune(duration, bounce)
  }
  tune(duration, bounce = 0) {
    const w = (2 * Math.PI) / duration
    this.k = w * w
    this.c = (4 * Math.PI * (1 - bounce)) / duration
    return this
  }
  step(dt) {
    for (let t = dt; t > 1e-6; t -= 1 / 240) {
      const h = Math.min(t, 1 / 240)
      this.v += (-this.k * (this.x - this.to) - this.c * this.v) * h
      this.x += this.v * h
    }
    if (Math.abs(this.x - this.to) < 2e-4 && Math.abs(this.v) < 2e-3) this.snap(this.to)
  }
  snap(x) {
    this.x = this.to = x
    this.v = 0
  }
  get moving() {
    return this.x !== this.to || this.v !== 0
  }
}
