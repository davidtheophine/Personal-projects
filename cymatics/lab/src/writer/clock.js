// The audio clock between its steps. An AudioContext's currentTime moves in audio blocks (on this
// Mac 16–21 ms at a time), so read once a display frame it stood still on some frames and jumped on
// others, and the paper moved in jerks. The output's timestamp moves with it, block by block, and
// says when (on performance.now()'s clock) its block went out; so the timestamp plus the time since
// then runs on smoothly.
//
// currentTime itself can't be run on from the timestamp: read while the audio thread is still
// rendering a block's quanta, it's a quantum or two (2.7–5.3 ms) short, about one read in seven
// between frames here (measured 2026-12-11, recording and playing alike; never long). Its lead on the
// timestamp is otherwise fixed (12 quanta here), so the clock keeps the largest lead of the last half
// second and runs on from the timestamp, which moves as one.
//
//   const clock = new AudioClock(ctx)
//   clock.now()   currentTime as it would read now, between its steps (s). Never behind currentTime,
//                 never more than 50 ms past it, so a stalled context stops it; currentTime as it is
//                 until the output has started, or while the context isn't running
const AHEAD_S = 0.05 // the most it runs on past currentTime
const KEEP_MS = 500 // how long the largest lead is kept
const SAME_S = 1e-7 // (leads this close are the same: a quantum is 2.7 ms)

export class AudioClock {
  constructor(ctx) {
    this.ctx = ctx
    this.lead = null // { s, at }: currentTime's lead on the output's timestamp, the largest lately
  }

  now() {
    const ctx = this.ctx
    const ct = ctx.currentTime
    const ts = ctx.state === 'running' ? ctx.getOutputTimestamp?.() : null
    if (!ts || !(ts.performanceTime > 0)) return ct
    const p = performance.now()
    const lead = ct - ts.contextTime
    const L = this.lead
    if (!L || lead > L.s - SAME_S || p - L.at > KEEP_MS) this.lead = { s: lead, at: p }
    const since = Math.max(0, (p - ts.performanceTime) / 1000)
    return Math.min(ct + AHEAD_S, Math.max(ct, ts.contextTime + this.lead.s + since))
  }
}
