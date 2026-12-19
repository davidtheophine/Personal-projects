// Decides what a touch means: draw, pull the sea in, or a two-finger full wash. Pure, so it's
// unit-tested; SandView feeds it raw touches from one RNGH manual gesture and polls `tick`.
//
// - A touch that starts in the sea band pulls the water (immediately).
// - Any other touch is held back for `holdMs` before it starts drawing, so a second finger that
//   lands a moment later turns it into a two-finger gesture without leaving a mark (no undo).
// - Two fingers that both travel `twoFingerDistance` pt down trigger one full wash.
// - A touch that lands on the stick lying on the sand (`hitStick`) is a tap (pick it up) or,
//   once it moves, a drag (slide the stick along).
// - A drawing touch says so at once (`touchDown`) even though its stroke waits: a stick held in
//   the hand flies to the finger during the wait.
// - Once drawing, extra fingers are ignored. Cancel counts as lifting the finger.
//
// Times are seconds, positions pt. Output is a list of actions, drained by the engine.

const STICK_DRAG = 8 // pt a touch on the stick moves before it's a drag, not a tap

export function createGestureRouter({ bandTop = 0, bandBottom = 90, holdMs = 70, twoFingerDistance = 60, hitStick = null } = {}) {
  let cfg = { bandTop, bandBottom, hold: holdMs / 1000, twoFingerDistance, hitStick }
  let mode = 'idle' // idle | pending | draw | pull | stick | stickDrag | two | done
  let primary = null // id of the finger that owns the gesture
  let downT = 0
  const touches = new Map() // id -> { x0, y0, x, y }
  let buffer = [] // pending samples [x, y, t]
  let pullSamples = [] // recent [y, t] for release velocity
  let fired = false
  let actions = []

  const emit = (a) => actions.push(a)

  function flushPending() {
    if (buffer.length === 0) return
    const [x0, y0, t0] = buffer[0]
    emit({ type: 'strokeBegin', x: x0, y: y0, t: t0 })
    for (let i = 1; i < buffer.length; i++) {
      const [x, y, t] = buffer[i]
      emit({ type: 'strokeMove', x, y, t })
    }
    buffer = []
  }

  function releaseVelocity() {
    if (pullSamples.length < 2) return 0
    const [y1, t1] = pullSamples[pullSamples.length - 1]
    // compare against a sample ~60 ms back for a stable estimate
    let j = pullSamples.length - 2
    while (j > 0 && t1 - pullSamples[j][1] < 0.06) j--
    const [y0, t0] = pullSamples[j]
    const dt = t1 - t0
    return dt > 1e-3 ? (y1 - y0) / dt : 0
  }

  function reset() {
    mode = 'idle'
    primary = null
    buffer = []
    pullSamples = []
    fired = false
  }

  return {
    configure(next) {
      cfg = { ...cfg, ...next, hold: next.holdMs !== undefined ? next.holdMs / 1000 : cfg.hold }
    },

    get mode() {
      return mode
    },

    down(id, x, y, t) {
      touches.set(id, { x0: x, y0: y, x, y })
      if (mode === 'idle') {
        primary = id
        downT = t
        if (y >= cfg.bandTop && y <= cfg.bandBottom) {
          mode = 'pull'
          pullSamples = [[y, t]]
          emit({ type: 'pullStart', x, y, t })
        } else if (cfg.hitStick && cfg.hitStick(x, y)) {
          mode = 'stick'
        } else {
          mode = 'pending'
          buffer = [[x, y, t]]
          emit({ type: 'touchDown', x, y, t })
        }
        return
      }
      if ((mode === 'pending' || mode === 'stick') && touches.size >= 2) {
        // a second finger arrived before the stroke committed: it's a two-finger gesture
        if (mode === 'pending') emit({ type: 'touchRelease', t })
        mode = 'two'
        buffer = []
        fired = false
        for (const tch of touches.values()) {
          tch.x0 = tch.x
          tch.y0 = tch.y
        }
      }
      // in draw / pull / two, extra fingers are ignored
    },

    move(id, x, y, t) {
      const tch = touches.get(id)
      if (!tch) return
      tch.x = x
      tch.y = y
      if (mode === 'pending' && id === primary) {
        buffer.push([x, y, t])
        if (t - downT >= cfg.hold) {
          mode = 'draw'
          flushPending()
        }
      } else if (mode === 'draw' && id === primary) {
        emit({ type: 'strokeMove', x, y, t })
      } else if (mode === 'stick' && id === primary) {
        if (Math.hypot(x - tch.x0, y - tch.y0) > STICK_DRAG) {
          mode = 'stickDrag'
          emit({ type: 'stickDragStart', x: tch.x0, y: tch.y0, t })
          emit({ type: 'stickDragMove', x, y, t })
        }
      } else if (mode === 'stickDrag' && id === primary) {
        emit({ type: 'stickDragMove', x, y, t })
      } else if (mode === 'pull' && id === primary) {
        pullSamples.push([y, t])
        if (pullSamples.length > 12) pullSamples.shift()
        emit({ type: 'pullMove', x, y, t })
      } else if (mode === 'two' && !fired) {
        let all = touches.size >= 2
        let dySum = 0
        for (const v of touches.values()) {
          const dy = v.y - v.y0
          dySum += dy
          if (dy < cfg.twoFingerDistance) all = false
        }
        if (all) {
          fired = true
          const vy = dySum / touches.size / Math.max(0.05, t - downT)
          emit({ type: 'wave', vy, t })
          mode = 'done'
        }
      }
    },

    up(id, t) {
      if (!touches.has(id)) return
      touches.delete(id)
      if (id === primary) {
        if (mode === 'pending') {
          // a quick tap: it still presses a dimple
          flushPending()
          emit({ type: 'strokeEnd', t })
        } else if (mode === 'draw') {
          emit({ type: 'strokeEnd', t })
        } else if (mode === 'pull') {
          emit({ type: 'pullEnd', vy: releaseVelocity(), t })
        } else if (mode === 'stick') {
          emit({ type: 'stickTap', t })
        } else if (mode === 'stickDrag') {
          emit({ type: 'stickDragEnd', t })
        }
        if (mode !== 'two' && mode !== 'done') reset()
      }
      if (touches.size === 0) reset()
    },

    cancel(id, t) {
      if (!touches.has(id)) return
      if (id === primary) {
        if (mode === 'pending' || mode === 'draw') {
          if (mode === 'pending') flushPending()
          emit({ type: 'strokeEnd', t })
        } else if (mode === 'pull') {
          emit({ type: 'pullEnd', vy: 0, t })
        } else if (mode === 'stickDrag') {
          emit({ type: 'stickDragEnd', t })
        }
        touches.delete(id)
        if (mode !== 'two' && mode !== 'done') reset()
      } else {
        touches.delete(id)
      }
      if (touches.size === 0) reset()
    },

    // commit a pending stroke once the hold has passed even if the finger hasn't moved
    tick(t) {
      if (mode === 'pending' && t - downT >= cfg.hold) {
        mode = 'draw'
        flushPending()
      }
    },

    drain() {
      const out = actions
      actions = []
      return out
    },
  }
}
