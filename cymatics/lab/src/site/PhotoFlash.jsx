// The moment a photograph is taken, over the screen (rendered inside .screen):
//   1. the press: a preflash, the screen lit white for a blink, at once (the plate then freezes while
//      it's developed: capture.js waits for this to show first);
//   2. developed: the flash fires, and the developed picture fades in under it, over the live plate,
//      exactly where the live figure lies;
//   3. a beat later (once it's kept) it shrinks and flies into the Gallery key in the top bar, whose
//      face becomes it as it lands (capture.landed), and the key gives under it.
// Reduced motion: no flash and no flight, the picture fades in and out.
// A failure says why, in a line over the screen's foot.
//
// The picture flies out of the screen, so it lives in a layer on the page (a portal), placed over the
// screen when it's shown.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { capture } from './capture.js'
import './gallery.css'

const HOLD_MS = 700 // the developed picture holds this long before it flies
const FADE_IN_MS = 460
const FLY_MS = 680
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// (for the checks: window.__capture.slow = 4 plays the moment four times slower)
const T = (ms) => ms * (window.__capture?.slow || 1)

function targetRect() {
  const key = document.querySelector('.gallery-key')
  if (!key) return null
  const el = key.querySelector('[data-gallery-thumb]') || key.querySelector('svg') || key
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return null
  return { r, key, radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 3 }
}

export default function PhotoFlash() {
  const mark = useRef(null)
  const flash = useRef(null) // the preflash, in the screen
  const layer = useRef(null) // the picture's clip, on the page
  const canvas = useRef(null)
  const main = useRef(null) // the main flash, over the picture
  const run = useRef({ seq: 0, shownAt: 0, kept: false, flying: false, timer: 0 })
  const [shot, setShot] = useState(null) // { seq, box: { left, top, width, height }, side, radius, w, h }
  const [note, setNote] = useState('')
  const cap = useSyncExternalStore(capture.subscribe, capture.get)
  const m = cap.moment

  useEffect(() => capture.mountFlash(), [])

  // the press: a preflash at once
  useEffect(() => {
    if (!m) return
    const R = run.current
    if (m.phase === 'press') {
      clearTimeout(R.timer)
      R.seq = m.seq
      R.kept = false
      R.flying = false
      setNote('')
      if (!reduced())
        flash.current?.animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.15 }, { opacity: 0 }], { duration: T(340), easing: 'cubic-bezier(0.2, 0, 0.2, 1)' })
    } else if (m.phase === 'shown' && m.seq === R.seq) {
      const screen = mark.current?.parentElement
      if (!screen) return
      const s = screen.getBoundingClientRect()
      // the picture's square, as big as the live figure is on the screen, clipped to the screen
      const side = Math.min(s.width, s.height) * (m.scale || 1)
      const aspect = (m.w || 1) / (m.h || 1)
      const pw = aspect >= 1 ? side * aspect : side
      const ph = aspect >= 1 ? side : side / aspect
      const width = Math.min(pw, s.width)
      const height = Math.min(ph, s.height)
      const box = { left: s.left + (s.width - width) / 2, top: s.top + (s.height - height) / 2, width, height }
      const radius = parseFloat(getComputedStyle(screen).borderTopLeftRadius) || 0
      R.shownAt = performance.now()
      R.radius = radius
      const screenBox = { left: s.left, top: s.top, width: s.width, height: s.height }
      setShot({ seq: m.seq, picture: m.picture, box, screenBox, pw, ph, radius })
    } else if (m.phase === 'kept' && m.seq === R.seq) {
      R.kept = true
      maybeFly()
    } else if (m.phase === 'failed') {
      if (m.seq === R.seq || !R.seq) dismiss()
      setNote(m.error || 'The photograph didn’t work. Try again.')
      clearTimeout(R.noteTimer)
      R.noteTimer = setTimeout(() => setNote(''), 4200)
    }
  }, [m])

  // the developed picture: drawn, then faded in under the main flash
  useEffect(() => {
    if (!shot) return
    const c = canvas.current
    if (c && shot.picture) {
      c.width = shot.picture.width
      c.height = shot.picture.height
      c.getContext('2d').drawImage(shot.picture, 0, 0)
    }
    const el = layer.current
    if (!el) return
    if (reduced()) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'both' })
    else {
      // the flash fires over the whole screen, and lights the developed salt as it comes in
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T(FADE_IN_MS * 0.6), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' })
      c?.animate(
        [
          { filter: 'brightness(2.4) blur(6px)', transform: 'scale(1.01)' },
          { filter: 'brightness(1) blur(0px)', transform: 'scale(1)' },
        ],
        { duration: T(FADE_IN_MS + 200), easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' },
      )
      main.current?.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: T(300), easing: 'cubic-bezier(0, 0, 0.3, 1)', fill: 'both' })
    }
    maybeFly()
  }, [shot])

  function maybeFly() {
    const R = run.current
    if (!R.kept || R.flying || !layer.current || !R.shownAt) return
    const wait = Math.max(0, R.shownAt + T(FADE_IN_MS + HOLD_MS) - performance.now())
    clearTimeout(R.timer)
    R.timer = setTimeout(fly, wait)
  }

  function fly() {
    const R = run.current
    const el = layer.current
    if (!el || R.flying) return
    R.flying = true
    const seq = R.seq
    const t = reduced() ? null : targetRect()
    if (!t) {
      // no flight: a fade, and the key's face changes
      const a = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' })
      a.finished.then(() => {
        capture.landed(seq)
        finish(seq)
      }, () => finish(seq))
      return
    }
    const b = el.getBoundingClientRect()
    const k = Math.max(t.r.width / b.width, t.r.height / b.height)
    const dx = t.r.left + t.r.width / 2 - (b.left + b.width / 2)
    const dy = t.r.top + t.r.height / 2 - (b.top + b.height / 2)
    const r0 = R.radius ?? 0
    // across with a soft start, up with a quick one: the picture rises in a curve to the key
    const across = el.animate([{ translate: '0px 0px' }, { translate: `${dx}px 0px` }], { duration: T(FLY_MS), easing: 'cubic-bezier(0.45, 0, 0.2, 1)', fill: 'forwards' })
    const inner = el.firstElementChild
    inner.animate(
      [
        { transform: 'translateY(0px) scale(1)', borderRadius: `${r0}px` },
        { transform: `translateY(${dy}px) scale(${k})`, borderRadius: `${t.radius / k}px` },
      ],
      { duration: T(FLY_MS), easing: 'cubic-bezier(0.25, 0.6, 0.15, 1)', fill: 'forwards' },
    )
    across.finished.then(() => {
      capture.landed(seq)
      t.key.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.94)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: T(320), easing: 'cubic-bezier(0.3, 0, 0.2, 1)' })
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.then(() => finish(seq), () => finish(seq))
    }, () => finish(seq))
  }

  function dismiss() {
    const el = layer.current
    if (!el) return setShot(null)
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'forwards' }).finished.then(() => setShot(null), () => setShot(null))
  }

  function finish(seq) {
    if (run.current.seq !== seq) return
    run.current.shownAt = 0
    setShot((s) => (s && s.seq === seq ? null : s))
  }

  useEffect(() => () => clearTimeout(run.current.timer), [])

  return (
    <>
      <span ref={mark} hidden />
      <div ref={flash} className="pf-flash" aria-hidden="true" />
      {note ? (
        <p className="pf-note" role="status">
          {note}
        </p>
      ) : null}
      {shot
        ? createPortal(
            <>
              <div ref={layer} className="pf-layer" style={{ left: shot.box.left, top: shot.box.top, width: shot.box.width, height: shot.box.height }} aria-hidden="true">
                <div className="pf-clip" style={{ borderRadius: shot.radius }}>
                  <canvas ref={canvas} className="pf-picture" style={{ width: shot.pw, height: shot.ph, left: (shot.box.width - shot.pw) / 2, top: (shot.box.height - shot.ph) / 2 }} />
                </div>
              </div>
              <div ref={main} className="pf-main" style={{ left: shot.screenBox.left, top: shot.screenBox.top, width: shot.screenBox.width, height: shot.screenBox.height, borderRadius: shot.radius }} aria-hidden="true" />
            </>,
            document.body,
          )
        : null}
    </>
  )
}
