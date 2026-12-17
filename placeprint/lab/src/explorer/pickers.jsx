// Controls that show what a choice looks like instead of listing it: a carousel of thumbnails (the
// asset itself, drawn with each option), a position grid shaped like the asset, a stepped row for
// ordered choices, chips for a few words, and a tick ruler. Same rows, corners and
// tokens as ./dials.jsx; every control is explained on hover by its id, like the dials.
//
//   <PickerProvider Thumb aspect peek>…</PickerProvider>   the lab: how to draw a design small (the
//       adapter's Thumb), and peek(design | null): show a design on the stage for a moment
//   <Strip id label value options onChange onPeek live design make zoom at preview badge aspect shuffle />
//       options [[value, label, note?]]; live: each tile is make(design, value) drawn by the Thumb
//       (zoom: a close-up, of the middle or at [x, y]); preview(value, label): a drawn tile;
//       badge(value, label): a small mark along a tile's foot (a palette under a live tile)
//       onPeek(value | null): the pointer is resting on an option (null: it has left them all), so
//       the lab can show it big before it's picked; Spot and Chips take it too
//   <Spot id label value cells cols aspect off offLabel names decor onChange onPeek />
//       cells: the grid's options row by row (null: no option there); a click on the one that's on
//       turns it off; decor { index: node }: what sits in an empty cell (the asset's mark)
//   <Steps id label value options format live onChange disabled />   ordered: the fill grows with it
//   <Chips id label value options onChange />                         a few words, all at once
//   <Ruler id label value min max step major px labelAt format onChange disabled />
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useExplain } from './dials.jsx'
import './pickers.css'

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const cls = (...xs) => xs.filter(Boolean).join(' ')
const Line = ({ text }) => (text ? <p className="dk-line">{text}</p> : null)

// --- what the lab lends every control: how to draw a design small (the adapter's Thumb), and the
// stage, to show a choice big while the pointer rests on it --------------------------------------

const PickerCtx = createContext(null)
export function PickerProvider({ Thumb, aspect = 1, peek = null, children }) {
  const value = useMemo(() => ({ Thumb: Thumb || null, aspect, peek }), [Thumb, aspect, peek])
  return <PickerCtx.Provider value={value}>{children}</PickerCtx.Provider>
}
export const usePicker = () => useContext(PickerCtx)

/** value, but only once it has stopped changing for ms (a dragged dial doesn't redraw every tile). */
export function useSettled(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => {
    if (v === value) return undefined
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms]) // eslint-disable-line react-hooks/exhaustive-deps
  return v
}

// a group: a head (the label, what's shown, tools) over its body, on one surface
function Head({ label, value, peek, tools, note }) {
  return (
    <div className="dk-head">
      <span className="dk-label">{label}</span>
      {value !== undefined && value !== null ? <span className={cls('dk-head-value', peek && 'peek')}>{value}</span> : null}
      {note ? <span className="dk-head-note">{note}</span> : null}
      {tools ? <span className="dk-head-tools">{tools}</span> : null}
    </div>
  )
}

// --- a carousel of thumbnails --------------------------------------------------------------------

export function Strip({ id, label, value, options, onChange, onPeek, live = false, design, make, zoom, at, preview, badge, aspect, shuffle = false }) {
  const [on, line] = useExplain(id)
  const T = usePicker()
  const drawn = live && T && T.Thumb && design && make
  const ar = aspect ?? (drawn ? T.aspect : 1)
  const box = useRef(null)
  const [hover, setHover] = useState(null)
  const [all, setAll] = useState(false)
  const [edges, setEdges] = useState({ l: false, r: false })
  const settled = useSettled(design, 350)
  const cur = options.find((o) => o[0] === value)
  const peekAt = hover !== null && hover !== value ? options.find((o) => o[0] === hover) : null
  const shown = peekAt || cur

  const measure = useCallback(() => {
    const el = box.current
    if (!el) return
    const max = el.scrollWidth - el.clientWidth
    setEdges((e) => {
      const n = { l: el.scrollLeft > 2, r: el.scrollLeft < max - 2 }
      return n.l === e.l && n.r === e.r ? e : n
    })
  }, [])
  useEffect(() => {
    const el = box.current
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [measure])
  // the one that's on stays in view: centred when the strip first shows, scrolled to when it changes
  // from elsewhere (a suggestion, Undo); a click on a tile in view doesn't move the strip under you
  const first = useRef(true)
  useLayoutEffect(() => {
    const el = box.current
    if (!el || all) return
    const t = el.querySelector('.dk-tile.on')
    if (t) {
      const l = t.offsetLeft
      const r = l + t.offsetWidth
      const inView = l >= el.scrollLeft && r <= el.scrollLeft + el.clientWidth
      if (first.current || !inView) el.scrollTo({ left: l - (el.clientWidth - t.offsetWidth) / 2, behavior: first.current ? 'auto' : 'smooth' })
    }
    first.current = false
    measure()
  }, [value, all, measure])

  // the stage shows the tile the pointer rests on; it lets go when the pointer leaves the strip (not
  // each tile, so passing from one to the next doesn't flicker), and when the strip goes
  const peekRef = useRef(onPeek)
  peekRef.current = onPeek
  useEffect(() => () => peekRef.current?.(null), [])
  const enter = (v) => {
    setHover(v)
    if (!drag.current?.moved) onPeek?.(v === value ? null : v)
  }
  const leave = () => {
    setHover(null)
    onPeek?.(null)
  }

  // with a mouse, drag the strip along (a click still picks); it coasts a little when let go
  const drag = useRef(null)
  const down = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || all) return
    drag.current = { x: e.clientX, left: box.current.scrollLeft, moved: false, id: e.pointerId, t: performance.now(), last: e.clientX, v: 0 }
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) > 3) {
      d.moved = true
      onPeek?.(null)
      box.current.setPointerCapture(d.id)
      box.current.classList.add('dragging')
    }
    if (!d.moved) return
    const now = performance.now()
    d.v = 0.7 * ((d.last - e.clientX) / Math.max(1, now - d.t)) + 0.3 * d.v
    d.t = now
    d.last = e.clientX
    box.current.scrollLeft = d.left - dx
  }
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d || !d.moved) return
    const el = box.current
    el.classList.remove('dragging')
    const stop = (ev) => {
      ev.stopPropagation()
      ev.preventDefault()
    }
    el.addEventListener('click', stop, { capture: true, once: true })
    setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0)
    let v = clamp(d.v * 16, -60, 60)
    if (Math.abs(v) < 1) return
    el.classList.add('coasting')
    const step = () => {
      if (Math.abs(v) < 0.4 || !el.isConnected) {
        el.classList.remove('coasting')
        return
      }
      el.scrollLeft += v
      v *= 0.9
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }
  const key = (e, i) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? options.length - 1 : d ? clamp(i + d, 0, options.length - 1) : null
    if (to === null) return
    e.preventDefault()
    if (options[to][0] !== value) onChange(options[to][0])
    box.current.querySelectorAll('.dk-tile')[to]?.focus({ preventScroll: true })
  }
  const another = () => {
    const rest = options.filter((o) => o[0] !== value)
    if (rest.length) onChange(rest[Math.floor(Math.random() * rest.length)][0])
  }
  const tabAt = Math.max(0, options.findIndex((o) => o[0] === value))
  const tools = (
    <>
      {shuffle ? (
        <button type="button" className="dk-icon" onClick={another} title="Another one" aria-label={`Another ${String(label).toLowerCase()}`}>
          <ShuffleIcon />
        </button>
      ) : null}
      {options.length > 5 ? (
        <button type="button" className={cls('dk-icon', all && 'on')} onClick={() => setAll((x) => !x)} title={all ? 'As a strip' : 'See them all'} aria-pressed={all}>
          {all ? <StripIcon /> : <GridIcon />}
        </button>
      ) : null}
    </>
  )
  return (
    <div className="dk-item" {...on}>
      <div className="dk-group dk-stripgroup">
        <Head label={label} value={shown ? shown[1] : ''} peek={!!peekAt} tools={tools} />
        <div
          ref={box}
          className={cls('dk-strip', all && 'all', edges.l && 'fade-l', edges.r && 'fade-r')}
          role="radiogroup"
          aria-label={label}
          style={{ '--ar': ar, '--tile-w': `${ar > 1 ? Math.round(Math.min(112, 52 * Math.sqrt(ar))) : 52}px` }}
          onScroll={measure}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={leave}
        >
          {options.map(([v, l, note], i) => {
            const isOn = v === value
            return (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={isOn}
                aria-label={l}
                title={note ? `${l}: ${note}` : l}
                tabIndex={i === tabAt ? 0 : -1}
                className={cls('dk-tile', isOn && 'on', !drawn && !preview && 'word')}
                onClick={() => {
                  onPeek?.(null)
                  if (!isOn) onChange(v)
                }}
                onKeyDown={(e) => key(e, i)}
                onPointerEnter={() => enter(v)}
              >
                {drawn ? <LiveArt T={T} make={make} v={v} design={settled} zoom={zoom} at={at} root={all ? null : box} /> : preview ? <span className="dk-tile-art">{preview(v, l)}</span> : <span className="dk-tile-word">{l}</span>}
                {badge ? <span className="dk-tile-badge">{badge(v, l)}</span> : null}
              </button>
            )
          })}
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// a tile's drawing: drawn once it comes near the strip's window, and redrawn for a new design only
// while it's there (one out of sight keeps the last it drew until it's back)
function LiveArt({ T, make, v, design, zoom, at, root }) {
  const ref = useRef(null)
  const [near, setNear] = useState(false)
  const [d, setD] = useState(null)
  useEffect(() => {
    const io = new IntersectionObserver((es) => setNear(es[es.length - 1].isIntersecting), { root: root?.current || null, rootMargin: '40px 160px' })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [root])
  useEffect(() => {
    if (near) setD(make(design, v))
  }, [near, design, v]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <span className="dk-tile-art" ref={ref}>
      {d ? <T.Thumb design={d} small zoom={zoom} at={at} /> : null}
    </span>
  )
}

// --- a position grid: the asset's shape, a cell for each place it can go -------------------------

export function Spot({ id, label, value, cells, cols = 3, aspect = 1, off = null, offLabel = 'None', names = {}, decor = {}, onChange, onPeek }) {
  const [on, line] = useExplain(id)
  const rows = Math.ceil(cells.length / cols)
  const [hover, setHover] = useState(null)
  const grid = useRef(null)
  const nameOf = (v) => (v === off ? offLabel : names[v] ?? String(v))
  const peekRef = useRef(onPeek)
  peekRef.current = onPeek
  useEffect(() => () => peekRef.current?.(null), [])
  const shown = hover !== null ? nameOf(hover) : nameOf(value)
  const at = cells.indexOf(value)
  // press and slide across the grid: the stage follows the cell under the pointer, letting go sets
  // it, Escape puts it back (DialKit 3's anchor). A press that doesn't move is a click.
  const press = useRef(null)
  const cellAt = (e) => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.dk-spot-cell')
    const i = el && grid.current && grid.current.contains(el) ? [...grid.current.querySelectorAll('.dk-spot-cell')].indexOf(el) : -1
    return i >= 0 && cells[i] != null ? cells[i] : undefined
  }
  const end = () => {
    window.removeEventListener('keydown', escape, true)
    press.current = null
  }
  const escape = (e) => {
    if (e.key !== 'Escape' || !press.current) return
    e.stopPropagation()
    const p = press.current
    if (p.dragging) {
      p.cancelled = true
      setHover(null)
      onPeek?.(null)
    }
  }
  const onDown = (e) => {
    if (e.button !== 0) return
    press.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false, cancelled: false, cell: undefined }
    window.addEventListener('keydown', escape, true)
  }
  const onMove = (e) => {
    const p = press.current
    if (!p || p.cancelled) return
    if (!p.dragging) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 4) return
      p.dragging = true
      grid.current?.setPointerCapture?.(p.id)
    }
    const c = cellAt(e)
    if (c === undefined || c === p.cell) return
    p.cell = c
    setHover(c)
    onPeek?.(c === value ? null : c)
  }
  const onUp = () => {
    const p = press.current
    end()
    if (!p || !p.dragging) return // (a click: the cell's own)
    grid.current.dataset.dragged = '1' // the click that follows a drag isn't one
    setTimeout(() => grid.current && delete grid.current.dataset.dragged, 0)
    setHover(null)
    onPeek?.(null)
    if (!p.cancelled && p.cell !== undefined && p.cell !== value) onChange(p.cell)
  }
  useEffect(() => () => window.removeEventListener('keydown', escape, true), []) // eslint-disable-line react-hooks/exhaustive-deps
  // arrows walk to the nearest cell that has an option, that way
  const key = (e, i) => {
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (!d) return
    e.preventDefault()
    let c = i % cols
    let r = Math.floor(i / cols)
    for (let k = 0; k < cols * rows; k++) {
      c += d[0]
      r += d[1]
      if (c < 0 || c >= cols || r < 0 || r >= rows) return
      const j = r * cols + c
      if (cells[j] != null) {
        onChange(cells[j])
        grid.current.querySelectorAll('.dk-spot-cell')[j]?.focus({ preventScroll: true })
        return
      }
    }
  }
  return (
    <div className="dk-item" {...on}>
      <div className="dk-group dk-spotgroup">
        <div className="dk-spot-words">
          <span className="dk-label">{label}</span>
          {hover !== null || value !== off ? <span className={cls('dk-head-value', hover !== null && hover !== value && 'peek')}>{shown}</span> : null}
          {off !== null ? (
            <button type="button" className={cls('dk-chip-btn', value === off && 'on')} onClick={() => value !== off && onChange(off)} aria-pressed={value === off}>
              {offLabel}
            </button>
          ) : null}
        </div>
        <div
          ref={grid}
          className={cls('dk-spot', value === off && 'none')}
          role="radiogroup"
          aria-label={label}
          style={{ '--cols': cols, '--rows': rows, '--spot-w': `${aspect > 1 ? Math.round(Math.min(110, 62 * Math.sqrt(aspect))) : 62}px`, aspectRatio: aspect }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => {
            end()
            setHover(null)
            onPeek?.(null)
          }}
          onPointerLeave={() => {
            if (press.current && press.current.dragging) return
            setHover(null)
            onPeek?.(null)
          }}
        >
          {cells.map((c, i) => {
            const col = i % cols
            const row = Math.floor(i / cols)
            const style = { justifyContent: col === 0 ? 'flex-start' : col === cols - 1 ? 'flex-end' : 'center', alignItems: row === 0 ? 'flex-start' : row === rows - 1 ? 'flex-end' : 'center' }
            if (c == null)
              return (
                <span key={i} className="dk-spot-cell empty" style={{ justifyContent: 'center', alignItems: 'center' }}>
                  {decor[i] ?? null}
                </span>
              )
            const isOn = c === value
            return (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={isOn}
                aria-label={nameOf(c)}
                tabIndex={isOn || (at < 0 && i === cells.findIndex((x) => x != null)) ? 0 : -1}
                className={cls('dk-spot-cell', isOn && 'on')}
                style={style}
                onClick={() => {
                  if (grid.current && grid.current.dataset.dragged) return
                  onPeek?.(null)
                  onChange(isOn && off !== null ? off : c)
                }}
                onKeyDown={(e) => key(e, i)}
                onPointerEnter={() => {
                  if (press.current && press.current.dragging) return
                  setHover(c)
                  onPeek?.(isOn ? null : c)
                }}
              >
                <i />
              </button>
            )
          })}
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- ordered choices: every stop named, the fill growing to the one that's on --------------------

export function Steps({ id, label, value, options, onChange, format, live = true, disabled = false }) {
  const [on, line] = useExplain(id)
  const n = options.length
  const i = Math.max(0, options.findIndex((o) => o[0] === value))
  const [held, setHeld] = useState(null) // the stop under the pointer while it scrubs
  const shownI = held ?? i
  const wrap = useRef(null)
  const g = useRef(null)
  const at = (x) => {
    const r = g.current.rect
    return clamp(Math.floor(((x - r.left) / r.width) * n), 0, n - 1)
  }
  const pick = (j) => options[j][0] !== value && onChange(options[j][0])
  const down = (e) => {
    if (disabled || e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    g.current = { rect: wrap.current.getBoundingClientRect() }
    const j = at(e.clientX)
    setHeld(j)
    if (live) pick(j)
  }
  const move = (e) => {
    if (!g.current) return
    const j = at(e.clientX)
    if (j === held) return
    setHeld(j)
    if (live) pick(j)
  }
  const up = () => {
    if (!g.current) return
    g.current = null
    if (!live && held !== null) pick(held)
    setHeld(null)
  }
  const key = (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (!d || disabled) return
    e.preventDefault()
    pick(clamp(i + d, 0, n - 1))
  }
  const said = format ? format(options[shownI][0], shownI) : null
  return (
    <div className="dk-item" {...on}>
      <div className={cls('dk-group dk-stepsgroup', disabled && 'off')}>
        <Head label={label} value={said} peek={held !== null && held !== i} />
        <div
          ref={wrap}
          className={cls('dk-steps', held !== null && 'held')}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          aria-valuenow={shownI}
          aria-valuetext={options[shownI][1]}
          aria-disabled={disabled || undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
        >
          <i className="dk-steps-fill" style={{ width: `${((shownI + 1) / n) * 100}%` }} />
          {options.map(([v, l], j) => (
            <span key={String(v)} className={cls('dk-steps-stop', j <= shownI && 'in', j === shownI && 'on')}>
              {l}
            </span>
          ))}
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- chips: a few words, all at once (no list to open) ---------------------------------------------

export function Chips({ id, label, value, options, onChange, onPeek }) {
  const [on, line] = useExplain(id)
  const peekRef = useRef(onPeek)
  peekRef.current = onPeek
  useEffect(() => () => peekRef.current?.(null), [])
  return (
    <div className="dk-item" {...on}>
      <div className="dk-group">
        <Head label={label} />
        <div className="dk-chipset" role="radiogroup" aria-label={label} onPointerLeave={() => onPeek?.(null)}>
          {options.map(([v, l, d]) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={v === value}
              title={d || undefined}
              className={cls('dk-chip-btn', v === value && 'on')}
              onPointerEnter={() => onPeek?.(v === value ? null : v)}
              onClick={() => {
                onPeek?.(null)
                if (v !== value) onChange(v)
              }}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- a tick ruler: the ticks move under a fixed pin, longer and brighter toward it ---------------
// (time, an angle, anything with many small steps). Drag it, click a tick to go there, arrows step
// (shift: a big step). Past the ends it gives a little and comes back.

export function Ruler({ id, label, value, min, max, step = 1, major = 5, px = 9, labelAt, format, onChange, disabled = false }) {
  const [on, line] = useExplain(id)
  const wrap = useRef(null)
  const [w, setW] = useState(280)
  const [pos, setPos] = useState(null) // where the ruler is while it's held or settling (between steps)
  const g = useRef(null)
  const anim = useRef(0)
  useEffect(() => {
    const ro = new ResizeObserver(() => wrap.current && setW(wrap.current.clientWidth))
    ro.observe(wrap.current)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(anim.current)
    }
  }, [])
  const v0 = Number.isFinite(value) ? value : min
  const v = pos ?? v0
  const snap = (x) => clamp(Math.round(x / step) * step, min, max)
  const give = (x) => (x < min ? min - Math.sqrt(min - x) * step * 0.6 : x > max ? max + Math.sqrt(x - max) * step * 0.6 : x)
  const settle = (to) => {
    cancelAnimationFrame(anim.current)
    const from = v
    const t0 = performance.now()
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / 220)
      const e = 1 - (1 - k) ** 3
      if (k < 1) {
        setPos(from + (to - from) * e)
        anim.current = requestAnimationFrame(tick)
      } else setPos(null)
    }
    anim.current = requestAnimationFrame(tick)
  }
  const down = (e) => {
    if (disabled || e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    cancelAnimationFrame(anim.current)
    g.current = { x: e.clientX, v: v, moved: false, rect: wrap.current.getBoundingClientRect() }
  }
  const move = (e) => {
    const s = g.current
    if (!s) return
    const dx = e.clientX - s.x
    if (!s.moved && Math.abs(dx) < 3) return
    s.moved = true
    const raw = s.v - (dx / px) * step
    setPos(give(raw))
    const to = snap(raw)
    if (to !== v0) onChange(to)
  }
  const up = (e) => {
    const s = g.current
    g.current = null
    if (!s) return
    if (!s.moved) {
      // a click: go to the tick under it
      const to = snap(v + ((e.clientX - s.rect.left - s.rect.width / 2) / px) * step)
      if (to !== v0) onChange(to)
      settle(to)
      return
    }
    settle(snap(pos ?? v))
  }
  const key = (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (!d || disabled) return
    e.preventDefault()
    const to = snap(v0 + d * step * (e.shiftKey ? major : 1))
    if (to !== v0) onChange(to)
  }
  const H = 40
  const mid = 15
  const ticks = []
  const half = Math.ceil(w / 2 / px) + 1
  const base = Math.round(v / step)
  for (let k = -half; k <= half; k++) {
    const t = (base + k) * step
    if (t < min - 1e-9 || t > max + 1e-9) continue
    const x = w / 2 + ((t - v) / step) * px
    const d = clamp(Math.abs(x - w / 2) / (w / 2), 0, 1)
    const big = Math.round(t / step) % major === 0
    const near = Math.max(0, 1 - Math.abs(x - w / 2) / (px * 2.5))
    ticks.push({ t, x, h: (big ? 13 : 7) * (1 - 0.4 * d) + 5 * near, a: (big ? 0.78 : 0.42) * (1 - 0.75 * d) + 0.2 * near, big, d })
  }
  return (
    <div className="dk-item" {...on}>
      <div className={cls('dk-group dk-rulergroup', disabled && 'off')}>
        <Head label={label} value={format ? format(pos !== null ? snap(pos) : v0) : String(v0)} />
        <div
          ref={wrap}
          className={cls('dk-ruler', g.current && 'held')}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={v0}
          aria-valuetext={format ? format(v0) : undefined}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
        >
          <svg width={w} height={H} aria-hidden="true">
            {ticks.map((t) => (
              <line key={t.t} x1={t.x} x2={t.x} y1={mid - t.h / 2} y2={mid + t.h / 2} stroke="currentColor" strokeOpacity={t.a} strokeWidth={t.big ? 1.25 : 1} strokeLinecap="round" />
            ))}
            {labelAt
              ? ticks.map((t) => {
                  const s = labelAt(t.t)
                  return s ? (
                    <text key={`l${t.t}`} x={t.x} y={H - 3} textAnchor="middle" fill="currentColor" fillOpacity={0.62 * (1 - 0.7 * t.d)} fontSize="10">
                      {s}
                    </text>
                  ) : null
                })
              : null}
            <line className="dk-ruler-pin" x1={w / 2} x2={w / 2} y1={mid - 11} y2={mid + 11} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- small icons -----------------------------------------------------------------------------------

export function ShuffleIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M1.5 4h2.2c1.5 0 2.4.7 3.3 2l.9 1.4c.9 1.3 1.8 2 3.3 2h1.3M1.5 9.4h2.2c.9 0 1.6-.3 2.2-.8M8.1 4.8c.6-.5 1.3-.8 2.2-.8h1.8M10.8 2.3 12.5 4l-1.7 1.7M10.8 7.7l1.7 1.7-1.7 1.7" />
    </svg>
  )
}
export function GridIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="2" y="2" width="4" height="4" rx="1" />
      <rect x="8" y="2" width="4" height="4" rx="1" />
      <rect x="2" y="8" width="4" height="4" rx="1" />
      <rect x="8" y="8" width="4" height="4" rx="1" />
    </svg>
  )
}
export function StripIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.2">
      <rect x="1.5" y="4" width="3" height="6" rx="0.8" />
      <rect x="5.5" y="4" width="3" height="6" rx="0.8" />
      <rect x="9.5" y="4" width="3" height="6" rx="0.8" />
    </svg>
  )
}
