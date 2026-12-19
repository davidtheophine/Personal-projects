// The player on the mic (David, 2026-12-17: "Make the dot grid visualizer expand and take more of the
// screen and show more of the visualizations there"): the display's dots grown into a dot-matrix
// screen as wide as the card. What the mic hears, low to high, as columns of dots, a peak dot falling
// back over each, in parts: one for each plate, the band it hears (the rig's crossover cuts) spread
// over an equal share of the screen, its dots brighter while its plate shakes, its range named under. Unlit dots stay faintly
// there, as on a real dot-matrix screen (DotDigits.jsx). Drawn on a canvas each frame while it shows.
import { useEffect, useRef, useState } from 'react'
import { crossovers } from '../engine/crossover.js'
import { session } from '../patterns/session.js'

const F0 = 50 // Hz, the screen's left edge
const F1 = 10000 // and its right
const PITCH = 7 // CSS px between dots
const SPAN = 48 // dB from the floor to the top, under the loudest of the last few seconds
const FALL = 1.4 // a column's fall, screen heights a second
const HOLD = 0.45 // s a peak dot holds before it falls
const PEAK_FALL = 0.5

const hz = (f) => (f >= 1000 ? `${+(f / 1000).toFixed(f >= 10000 ? 0 : 1)} kHz` : `${Math.round(f)} Hz`)
const num = (f) => (f >= 1000 ? `${+(f / 1000).toFixed(1)}k` : `${Math.round(f)}`)

/** the bands the plates hear, as { lo, hi, words } low to high */
function bandsOf(d) {
  const cuts = d ? crossovers(d) : []
  const edges = [F0, ...cuts.filter((c) => c > F0 && c < F1), F1]
  return edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1]
    const words = edges.length === 2 ? 'Everything it hears' : i === 0 ? `below ${hz(hi)}` : i === edges.length - 2 ? `above ${hz(lo)}` : `${num(lo)}–${hz(hi)}`
    return { lo, hi, words }
  })
}

export default function MicScope() {
  const canvas = useRef(null)
  const [bands, setBands] = useState(() => bandsOf(session.design))

  useEffect(() => {
    const el = canvas.current
    const ctx = el.getContext('2d')
    let raf = 0
    let last = performance.now()
    let W = 0
    let H = 0
    let cols = 0
    let rows = 0
    let dpr = 1
    let col = [] // each column: { lo, hi, band, v, peak, held }
    let ref = -40 // the loudest of the last few seconds, dB
    let key = ''
    let spec = null

    const layout = () => {
      const r = el.getBoundingClientRect()
      dpr = Math.min(2, window.devicePixelRatio || 1)
      W = r.width
      H = r.height
      el.width = Math.round(W * dpr)
      el.height = Math.round(H * dpr)
      const b = bandsOf(session.design)
      const n = Math.max(8, Math.floor((W + PITCH * 0.5) / PITCH))
      rows = Math.max(4, Math.floor((H + PITCH * 0.5) / PITCH))
      // each plate's band an equal part of the screen (a narrow band would be a sliver on one scale),
      // low to high within it, with one dark column between parts
      col = []
      const per = Math.max(2, Math.floor((n - (b.length - 1)) / b.length))
      const used = per * b.length + (b.length - 1)
      for (let i = 0; i < b.length; i++) {
        if (i) col.push(null)
        for (let c = 0; c < per; c++) {
          const lo = b[i].lo * (b[i].hi / b[i].lo) ** (c / per)
          const hi = b[i].lo * (b[i].hi / b[i].lo) ** ((c + 1) / per)
          col.push({ lo, hi, band: i, v: 0, peak: 0, held: 0 })
        }
      }
      cols = used
      key = `${W}|${H}|${b.map((x) => x.lo).join(',')}`
      setBands((old) => (old.map((x) => x.words).join() === b.map((x) => x.words).join() ? old : b))
    }

    const draw = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const b = bandsOf(session.design)
      if (`${W}|${H}|${b.map((x) => x.lo).join(',')}` !== key) layout()
      const a = session.audio
      const sr = a?.ctx?.sampleRate || 48000
      spec = a?.spectrum?.(spec) ?? null
      const binHz = spec ? sr / 2 / spec.length : 1
      // each column's level: the mean power of its bins (the nearest one where a column is narrower)
      let loud = -200
      const lv = col.map((c) => {
        if (!c || !spec) return -200
        const i0 = Math.max(1, Math.floor(c.lo / binHz))
        const i1 = Math.max(i0, Math.min(spec.length - 1, Math.floor(c.hi / binHz)))
        let p = 0
        for (let i = i0; i <= i1; i++) p += 10 ** (spec[i] / 10)
        // + 3 dB an octave: music thins out up high, so its top would never light otherwise
        const db = 10 * Math.log10(p / (i1 - i0 + 1) + 1e-20) + 3 * Math.log2(Math.sqrt(c.lo * c.hi) / F0)
        if (db > loud) loud = db
        return db
      })
      // the screen's top rides the loudest of the last few seconds (up at once, down over ~4 s), never
      // so low that a quiet room fills it
      ref = loud > ref ? loud : Math.max(loud, ref - 4 * dt)
      ref = Math.max(ref, -62)
      const shake = (session.lastSnap?.plates ?? []).map((p) => Math.min(1, (p?.gamma ?? 0) / 3))

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, W, H)
      const ox = (W - (cols - 1) * PITCH) / 2
      const oy = H - (H - (rows - 1) * PITCH) / 2
      const r0 = 1.25
      const r1 = 1.75
      for (let c = 0; c < cols; c++) {
        const k = col[c]
        if (!k) continue
        const target = Math.max(0, Math.min(1, (lv[c] - (ref - SPAN)) / SPAN))
        k.v = target > k.v ? target : Math.max(target, k.v - FALL * dt)
        if (k.v >= k.peak) {
          k.peak = k.v
          k.held = HOLD
        } else if ((k.held -= dt) < 0) k.peak = Math.max(k.v, k.peak - PEAK_FALL * dt)
        const lit = Math.round(k.v * rows)
        const top = Math.min(rows - 1, Math.round(k.peak * rows))
        const glow = 0.6 + 0.4 * (shake[k.band] ?? 0)
        const x = ox + c * PITCH
        for (let r = 0; r < rows; r++) {
          const y = oy - r * PITCH
          let alpha = 0.075
          let rad = r0
          if (r < lit) {
            alpha = (0.42 + 0.58 * ((r + 1) / rows)) * glow
            rad = r1
          } else if (r === top && top > 0) {
            alpha = 0.95
            rad = r1
          }
          ctx.fillStyle = `rgba(245,245,247,${alpha})`
          ctx.beginPath()
          ctx.arc(x, y, rad, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      raf = requestAnimationFrame(draw)
    }
    layout()
    const ro = new ResizeObserver(() => layout())
    ro.observe(el)
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  return (
    <div className="scope">
      <canvas ref={canvas} className="scope-dots" aria-hidden="true" />
      <div className="scope-bands" aria-label="What each plate hears">
        {bands.map((b, i) => (
          <span key={i} style={{ left: `${(i / bands.length) * 100}%`, width: `${100 / bands.length}%` }}>
            {bands.length > 1 ? <b>Plate {i + 1}</b> : null}
            {b.words}
          </span>
        ))}
      </div>
    </div>
  )
}
