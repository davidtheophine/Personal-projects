// The open and close's controls: scrub through it a frame at a time (the timeline, its steps to
// jump to, ‹ › or the arrow keys for a frame either way), or try it by hand on the phone; and
// Reduce Motion's version. The clock is shared with the canvas, which reads it every frame; this
// reads it too, through refs, so scrubbing never re-renders the studio.

import { useEffect, useMemo, useRef, useState } from 'react'
import { sheetCycle, sheetCyclePhases } from '@app/src/lib/sheetMotion.js'

const FRAME = 1000 / 60 // ms: one frame at 60 fps

/** The scrubber's clock: ms into the open, read, close and rest, wherever it was put. */
export function makeClock() {
  return {
    total: sheetCycle().total,
    playing: false,
    base: 0,
    now() {
      return ((this.base % this.total) + this.total) % this.total
    },
    seek(t) {
      this.base = Math.min(this.total - 1, Math.max(0, t))
    },
  }
}

export default function MotionControls({ clock, play, onChange, onMode, style }) {
  const phases = useMemo(() => sheetCyclePhases(), [])
  const [mode, setMode] = useState(play.mode)
  const [reduce, setReduce] = useState(play.reduce)
  const range = useRef(null)
  const steps = useRef(null)
  const readout = useRef(null)
  const phaseName = useRef(null)
  const frames = Math.round(clock.total / FRAME)

  // follow the clock: the timeline's thumb, the frame it's on, and which step that's in
  const show = () => {
    const t = clock.now()
    if (range.current) range.current.value = String(Math.round(t))
    let k = 0
    for (let i = 0; i < phases.length; i++) if (phases[i].at <= t) k = i
    steps.current?.querySelectorAll('button').forEach((b) => (b.dataset.on = b.dataset.i === String(k) ? 'true' : 'false'))
    if (readout.current) readout.current.textContent = `Frame ${Math.round(t / FRAME)} of ${frames} · ${(t / 1000).toFixed(2)} s`
    if (phaseName.current) phaseName.current.textContent = phases[k].label
  }
  const seek = (t) => {
    clock.seek(t)
    show()
    onChange()
  }
  const stepBy = (n) => seek(Math.round(clock.now() / FRAME + n) * FRAME)
  // and whatever else moves the clock (a jump from elsewhere): follow it
  useEffect(() => {
    let raf = 0
    let last = NaN
    const tick = () => {
      if (clock.now() !== last) {
        last = clock.now()
        show()
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  })

  // ← and → a frame, with shift ten (not while typing into a dial)
  useEffect(() => {
    if (mode !== 'scrub') return undefined
    const on = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (e.target instanceof HTMLElement && e.target.closest('input:not([type=range]), textarea, select, [contenteditable]')) return
      e.preventDefault()
      stepBy((e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1))
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  const chooseMode = (m) => {
    play.mode = m
    play.reset()
    setMode(m)
    onMode?.(m)
    onChange()
  }
  const step = (p, i) => (
    <button key={p.key} data-i={i} onClick={() => seek(p.at + 1)}>
      {p.label}
    </button>
  )
  return (
    <div className="motion-controls" style={style}>
      <h2>Open & close</h2>
      <p>The envelope turns over on its shelf, its flap opening, and drops away off the screen, leaving the letter in the middle. The letter comes toward you and opens out from the middle like an accordion into a sheet, its handle pressed into the top; scrolled, the page slides up as a whole. Pulled down from the top, it folds back into the middle as the envelope comes up under it, then slides up round it and turns back onto the shelf. About 0.9 s each way.</p>
      <div className="seg motion-mode" role="tablist" aria-label="Scrub or try">
        <button role="tab" aria-selected={mode === 'scrub'} onClick={() => chooseMode('scrub')}>
          Scrub
        </button>
        <button role="tab" aria-selected={mode === 'try'} onClick={() => chooseMode('try')}>
          Try it
        </button>
      </div>
      <label className="motion-reduce">
        <input
          type="checkbox"
          checked={reduce}
          onChange={(e) => {
            play.reduce = e.target.checked
            setReduce(play.reduce)
            onChange()
          }}
        />
        Reduce Motion (a crossfade, nothing moves)
      </label>
      {mode === 'try' ? (
        <div className="motion-try">
          <p>On the phone: tap the envelope to open it. Drag the sheet to read; the page slides up as a whole and stops at its end. At the top, pull it down to put it away: past a third of the way, or with a flick, it goes, and short of that it springs back.</p>
          <button
            className="ghost"
            onClick={() => {
              play.reset()
              onChange()
            }}
          >
            Back to the shelf
          </button>
        </div>
      ) : (
        <>
          <div className="scrub">
            <div className="scrub-track">
              <input ref={range} className="motion-scrub" type="range" min={0} max={Math.round(clock.total) - 1} step={1} defaultValue={0} aria-label="Scrub through the open and close" onInput={(e) => seek(Number(e.target.value))} />
              <div className="scrub-ticks" aria-hidden="true">
                {phases.map((p) => (
                  <i key={p.key} style={{ left: `${(100 * p.at) / clock.total}%` }} data-open={p.open ? 'true' : 'false'} />
                ))}
              </div>
            </div>
            <div className="scrub-row">
              <button className="frame-step" aria-label="Back a frame" onClick={() => stepBy(-1)}>
                ‹
              </button>
              <button className="frame-step" aria-label="On a frame" onClick={() => stepBy(1)}>
                ›
              </button>
              <span className="scrub-readout">
                <span ref={readout} />
                <span ref={phaseName} className="scrub-phase" />
              </span>
            </div>
            <p className="scrub-hint">← → a frame at a time, with shift ten.</p>
          </div>
          <div className="motion-steps" ref={steps}>
            <div>
              <h3>Open</h3>
              {phases.map((p, i) => (p.open ? step(p, i) : null))}
            </div>
            <div>
              <h3>Close</h3>
              {phases.map((p, i) => (!p.open ? step(p, i) : null))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
