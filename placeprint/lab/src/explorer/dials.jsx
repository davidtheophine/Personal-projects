// Controls in the style of DialKit (dialkit.dev): rows you scrub anywhere, a fill for the value and
// the value in mono on the right; segmented rows with a sliding pill; pickers with a dropdown;
// switches (Off | On, as DialKit's); words; folders; and DialKit's hold-a-key shortcuts (hold a
// dial's key and scroll; press a switch's key). Written for the lab rather than imported, because a
// lab needs what DialKit leaves out: log scales, units, a two-handle range, a mark for the real
// value, and an explanation for every control (hover a row for its card; a panel's ? shows one line
// under each).
//
//   <ExplainProvider table={{ id: { title, what, picture, real, short, kind } }} tags={{ kind: label | [label, tone] }} inline={bool}> … </ExplainProvider>
//   <Dial id label value min max step|fn log format onChange mark shortcut />   shortcut: 'g' or
//       { key, mode: 'fine' | 'normal' | 'coarse' }: hold G and scroll (./shortcuts.js)
//   <Range id label lo hi min max step|fn log gap format onChange([lo, hi]) />
//   <Seg id label value options={[[v, label]]} onChange />          (no label: the row is the control)
//   <Pick id label value options={[[v, label, description?]]} onChange compact? />
//   <Switch id label value onChange shortcut />                    shortcut: a key that flips it
//   <Text id label value placeholder onChange />
//   <Folder title summary open onToggle tools>…</Folder>
//   <Note tone?>…</Note>
//   <NoInline>…</NoInline>               (hover cards only: no lines under the controls inside)
//   useExplain(id) → [hover handlers, the line]   (for a control of the adapter's own)
//   play(id) · usePlay(id, deps) → n     (Play on a motion row; the Stage replays when n changes)
//   toMotion(value)                      (a motion row's value as a transition for motion/react)
// What a dial can't hold (a colour picker, images, a pad, a spring) is DialKit's own, in
// ./dialkit.jsx: ColorRow, ImageRow, PadRow, MotionRow (and ./colour.jsx's row opens its picker).
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { modeOf, shortcutText, useShortcut } from './shortcuts.js'

/** a shortcut's key on a row's label, as DialKit draws it ('G+Scroll' on a dial, 'G' on a switch); lit while held */
export function KeyPill({ shortcut, kind = 'slider', lit = false }) {
  return shortcut ? <span className={cls('dk-key', lit && 'lit')}>{shortcutText(shortcut, kind)}</span> : null
}

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const decimals = (step) => (step >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9)))
const cls = (...xs) => xs.filter(Boolean).join(' ')

/** Two significant figures (three from 100 up to 1000): a step for log dials. */
export function nice(v) {
  if (!(v > 0)) return v
  const e = Math.floor(Math.log10(v))
  const unit = 10 ** (e - (v >= 100 && v < 1000 ? 2 : 1))
  return Math.round(v / unit) * unit
}

// --- explanations ------------------------------------------------------------------------------

// what a card's tag says (an explanation's kind): the adapter adds its own (explainTags), each a
// label or [label, tone]; the tone 'bent' is pink, for a liberty the lab takes with the truth
const TAGS = { view: 'Only the view' }
const Explain = createContext({ table: {}, tags: TAGS, inline: false, enter: () => {}, leave: () => {} })

/** Explanations for the rows inside: a card beside the panel on hover, or a line under each. */
export function ExplainProvider({ table, tags, inline = false, children }) {
  const allTags = { ...TAGS, ...(tags || {}) }
  const [card, setCard] = useState(null)
  const timer = useRef(0)
  const enter = useCallback(
    (id, el) => {
      clearTimeout(timer.current)
      if (!id || !table?.[id] || !el) return
      timer.current = setTimeout(() => {
        if (!el.isConnected) return
        const panel = el.closest('.x-float') || el
        const pr = panel.getBoundingClientRect()
        const r = el.getBoundingClientRect()
        const left = pr.left + pr.width / 2 > window.innerWidth / 2
        setCard({ id, top: r.top, x: left ? pr.left - 10 : pr.right + 10, left, bottom: pr.top > window.innerHeight / 2 })
      }, 480)
    },
    [table],
  )
  const leave = useCallback(() => {
    clearTimeout(timer.current)
    setCard(null)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <Explain.Provider value={{ table: table || {}, tags: allTags, inline, enter, leave }}>
      {children}
      {card ? createPortal(<ExplainCard card={card} e={table[card.id]} tags={allTags} />, document.body) : null}
    </Explain.Provider>
  )
}

/** Hover cards only, whatever the panel says: for a compact strip (the dock), where a line under a
 * control would push the rest out of its row. */
export function NoInline({ children }) {
  const x = useContext(Explain)
  return <Explain.Provider value={{ ...x, inline: false }}>{children}</Explain.Provider>
}

function ExplainCard({ card, e, tags }) {
  const box = useRef(null)
  const [top, setTop] = useState(card.top)
  useLayoutEffect(() => {
    const h = box.current?.offsetHeight ?? 0
    const want = card.bottom ? card.top + 34 - h : card.top
    setTop(clamp(want, 10, window.innerHeight - h - 10))
  }, [card])
  const style = card.left ? { top, right: window.innerWidth - card.x } : { top, left: card.x }
  return (
    <div className="dk-card" ref={box} style={style} role="tooltip">
      <header>
        <h4>{e.title}</h4>
        {e.kind ? <Tag kind={e.kind} tags={tags} /> : null}
      </header>
      {e.what ? <p>{e.what}</p> : null}
      {e.picture ? (
        <p>
          <b>On the picture:</b> {e.picture}
        </p>
      ) : null}
      {e.real ? <p className="dk-card-real">{e.real}</p> : null}
    </div>
  )
}

function Tag({ kind, tags }) {
  const t = tags[kind] ?? kind
  const [label, tone] = Array.isArray(t) ? t : [t, null]
  return <span className={cls('dk-tag', tone)}>{label}</span>
}

// a row's explanation: hover handlers, and the line to show under it when the panel says so (for a
// control of the adapter's own, too: spread the handlers on it)
export function useExplain(id) {
  const x = useContext(Explain)
  const e = id ? x.table[id] : null
  const on = e
    ? {
        'data-explain': id,
        onPointerEnter: (ev) => x.enter(id, ev.currentTarget),
        onPointerLeave: x.leave,
        onPointerDownCapture: x.leave,
      }
    : {}
  return [on, x.inline && e ? e.short ?? e.picture : null]
}

function Line({ text }) {
  return text ? <p className="dk-line">{text}</p> : null
}

// --- a dial: scrub anywhere on the row ---------------------------------------------------------

export function Dial({ id, label, value, min, max, step = 0.01, log = false, format, onChange, mark, disabled = false, shortcut }) {
  const [on, line] = useExplain(id)
  const wrap = useRef(null)
  const g = useRef(null)
  const [hover, setHover] = useState(false)
  const [drag, setDrag] = useState(false)
  const [stretch, setStretch] = useState(0)
  const [edit, setEdit] = useState(null)
  const [editable, setEditable] = useState(false)
  const valueTimer = useRef(0)
  const v0 = Number.isFinite(value) ? value : min
  const pos = (v) => clamp(log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min), 0, 1)
  const val = (p) => (log ? min * (max / min) ** p : min + p * (max - min))
  const snap = (v) => {
    const s = typeof step === 'function' ? step(v) : Math.round(v / step) * step
    return clamp(typeof step === 'number' ? Number(s.toFixed(decimals(step))) : s, min, max)
  }
  const p = pos(v0)
  const steps = typeof step === 'number' && !log ? Math.round((max - min) / step) : 0
  const discrete = steps > 0 && steps <= 10
  const ticks = discrete ? Array.from({ length: steps - 1 }, (_, i) => (i + 1) / steps) : Array.from({ length: 9 }, (_, i) => (i + 1) / 10)
  const shown = format ? format(v0) : String(Number(v0.toFixed(typeof step === 'number' ? decimals(step) : 2)))
  const at = (x, r = g.current.rect) => clamp((x - r.left) / r.width, 0, 1)
  useEffect(() => () => clearTimeout(valueTimer.current), [])

  const down = (e) => {
    if (disabled || edit !== null || e.button !== 0) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    g.current = { x: e.clientX, y: e.clientY, click: true, rect: wrap.current.getBoundingClientRect() }
  }
  const move = (e) => {
    const s = g.current
    if (!s) return
    if (s.click && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 3) {
      s.click = false
      setDrag(true)
    }
    if (s.click) return
    const r = s.rect
    const over = e.clientX < r.left ? e.clientX - r.left : e.clientX > r.right ? e.clientX - r.right : 0
    setStretch(Math.sign(over) * 8 * Math.sqrt(Math.min(1, Math.max(0, Math.abs(over) - 6) / 200)))
    const v = snap(val(at(e.clientX)))
    if (v !== value) onChange(v)
  }
  const up = (e) => {
    const s = g.current
    g.current = null
    if (!s) return
    if (s.click) {
      // a click jumps to the nearest tenth (or step), and the fill springs there
      const q = at(e.clientX, s.rect)
      const to = discrete ? Math.round(q * steps) / steps : Math.round(q * 10) / 10
      const v = snap(val(to))
      if (v !== value) onChange(v)
    }
    setDrag(false)
    setStretch(0)
  }
  const key = (e) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (!d || disabled) return
    e.preventDefault()
    const k = discrete ? 1 / steps : e.shiftKey ? 0.1 : 0.02
    let v = snap(val(clamp(p + d * k, 0, 1)))
    if (v === value && typeof step === 'number') v = clamp(Number((v0 + d * step).toFixed(decimals(step))), min, max)
    onChange(v)
  }
  // its shortcut: n steps (DialKit's modes: normal is one step, fine 1% of the range, coarse 10%)
  const live = useRef(v0)
  live.current = v0
  const nudge = (n) => {
    if (disabled) return
    const mode = modeOf(shortcut)
    const cur = live.current
    let v
    if (log || typeof step !== 'number') v = snap(val(clamp(pos(cur) + n * (mode === 'coarse' ? 0.1 : mode === 'fine' ? 0.01 : 0.02), 0, 1)))
    else {
      const range = max - min
      const by = mode === 'fine' ? Math.max(step, range * 0.01) : mode === 'coarse' ? Math.max(step, range * 0.1) : step
      v = snap(clamp(cur + n * by, min, max))
    }
    if (v !== cur) {
      live.current = v
      onChange(v)
    }
  }
  const lit = useShortcut(disabled ? null : shortcut, { slider: nudge })
  const commitEdit = () => {
    const n = parseFloat(String(edit).replace('−', '-').replace(',', '.'))
    if (Number.isFinite(n)) onChange(snap(clamp(n, min, max)))
    setEdit(null)
    setEditable(false)
  }
  const dodge = p < 0.32 || p > 0.74
  return (
    <div className="dk-item" {...on}>
      <div
        ref={wrap}
        className={cls('dk-dial', (hover || drag || lit) && 'active', drag && 'dragging', dodge && 'dodge', disabled && 'off')}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={v0}
        aria-valuetext={shown}
        aria-disabled={disabled || undefined}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
        onKeyDown={key}
        style={stretch ? { transform: `translateX(${Math.min(0, stretch)}px)`, width: `calc(100% + ${Math.abs(stretch)}px)` } : undefined}
      >
        <div className="dk-ticks" aria-hidden="true">
          {ticks.map((t) => (
            <i key={t} style={{ left: `${t * 100}%` }} />
          ))}
        </div>
        <div className="dk-fill" style={{ width: `${p * 100}%` }} />
        {mark !== undefined && mark !== null ? <i className="dk-mark" style={{ left: `${pos(mark) * 100}%` }} aria-hidden="true" /> : null}
        <div className="dk-handle" style={{ left: `max(5px, calc(${p * 100}% - 9px))` }} />
        <span className="dk-label">
          {label}
          <KeyPill shortcut={shortcut} lit={lit} />
        </span>
        {edit !== null ? (
          <input
            autoFocus
            className="dk-edit"
            value={edit}
            onChange={(e) => setEdit(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation()
              if (e.key === 'Enter') commitEdit()
              else if (e.key === 'Escape') setEdit(null)
            }}
            onBlur={commitEdit}
            onPointerDown={(e) => e.stopPropagation()}
          />
        ) : (
          <span
            className={cls('dk-value', editable && 'editable')}
            onPointerEnter={() => {
              clearTimeout(valueTimer.current)
              valueTimer.current = setTimeout(() => setEditable(true), 800)
            }}
            onPointerLeave={() => {
              clearTimeout(valueTimer.current)
              setEditable(false)
            }}
            onPointerDown={(e) => {
              if (!editable) return
              e.stopPropagation()
              e.preventDefault()
              setEdit(String(Number(v0.toFixed(typeof step === 'number' ? decimals(step) : 3))))
            }}
          >
            {shown}
          </span>
        )}
      </div>
      <Line text={line} />
    </div>
  )
}

// --- a range: two handles on one row -------------------------------------------------------------

export function Range({ id, label, lo, hi, min, max, step = 1, log = false, gap = 0, format, onChange }) {
  const [on, line] = useExplain(id)
  const wrap = useRef(null)
  const g = useRef(null)
  const [hover, setHover] = useState(false)
  const [drag, setDrag] = useState(null)
  const pos = (v) => clamp(log ? Math.log(v / min) / Math.log(max / min) : (v - min) / (max - min), 0, 1)
  const val = (p) => (log ? min * (max / min) ** p : min + p * (max - min))
  const snap = (v) => clamp(typeof step === 'function' ? step(v) : Number((Math.round(v / step) * step).toFixed(decimals(step))), min, max)
  const a = pos(lo)
  const b = pos(hi)
  const at = (x, r = g.current.rect) => clamp((x - r.left) / r.width, 0, 1)
  const set = (which, v) => {
    let x = lo
    let y = hi
    if (which === 'lo') x = Math.min(snap(v), log ? hi / Math.max(1, gap) : hi - gap)
    else y = Math.max(snap(v), log ? lo * Math.max(1, gap) : lo + gap)
    x = clamp(x, min, max)
    y = clamp(y, min, max)
    if (x !== lo || y !== hi) onChange([x, y])
  }
  const down = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    g.current = { x: e.clientX, rect: wrap.current.getBoundingClientRect(), click: true }
    const q = at(e.clientX)
    g.current.which = Math.abs(q - a) < Math.abs(q - b) || (q < a && Math.abs(q - a) === Math.abs(q - b)) ? 'lo' : 'hi'
  }
  const move = (e) => {
    const s = g.current
    if (!s) return
    if (s.click && Math.abs(e.clientX - s.x) > 3) {
      s.click = false
      setDrag(s.which)
    }
    if (!s.click) set(s.which, val(at(e.clientX)))
  }
  const up = (e) => {
    const s = g.current
    g.current = null
    if (!s) return
    if (s.click) set(s.which, val(Math.round(at(e.clientX, s.rect) * 10) / 10))
    setDrag(null)
  }
  const shown = format ? format(lo, hi) : `${lo}–${hi}`
  return (
    <div className="dk-item" {...on}>
      <div
        ref={wrap}
        className={cls('dk-dial dk-range', (hover || drag) && 'active', drag && 'dragging')}
        role="group"
        aria-label={`${label}: ${shown}`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        <div className="dk-ticks" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ left: `${(i + 1) * 10}%` }} />
          ))}
        </div>
        <div className="dk-fill" style={{ left: `${a * 100}%`, width: `${(b - a) * 100}%` }} />
        <div className={cls('dk-handle', drag === 'lo' && 'held')} style={{ left: `calc(${a * 100}% + 3px)` }} />
        <div className={cls('dk-handle', drag === 'hi' && 'held')} style={{ left: `calc(${b * 100}% - 6px)` }} />
        <span className="dk-label">{label}</span>
        <span className="dk-value">{shown}</span>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- a segmented row ---------------------------------------------------------------------------

export function Seg({ id, label, value, options, onChange, disabled = [], titles = {}, after = null }) {
  const [on, line] = useExplain(id)
  const box = useRef(null)
  const [pill, setPill] = useState(null)
  const measure = () => {
    const el = box.current?.querySelector('button.on')
    setPill(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
  }
  useLayoutEffect(measure, [value, options.map((o) => o[1]).join('|'), label])
  useEffect(() => {
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [])
  return (
    <div className="dk-item" {...on}>
      <div className={cls('dk-row dk-segrow', !label && 'bare')}>
        {label ? (
          <span className="dk-label">
            {label}
            {after}
          </span>
        ) : null}
        <div className="dk-seg" role="radiogroup" aria-label={label || undefined} ref={box}>
          {pill ? <i className="dk-pill" style={{ transform: `translateX(${pill.x}px)`, width: pill.w }} /> : null}
          {options.map(([v, l]) => (
            <button key={String(v)} type="button" role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} disabled={disabled.includes(v)} title={titles[v]} onClick={() => v !== value && onChange(v)}>
              {l}
            </button>
          ))}
        </div>
      </div>
      <Line text={line} />
    </div>
  )
}

// --- a picker: a row that opens a list (with a line on what each choice does) --------------------

export function Pick({ id, label, value, options, onChange, compact = false, align = 'left' }) {
  const [on, line] = useExplain(id)
  const row = useRef(null)
  const menu = useRef(null)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState(null)
  const cur = options.find((o) => o[0] === value)
  const place = () => {
    const r = row.current.getBoundingClientRect()
    const w = compact ? Math.max(240, r.width) : r.width
    setAt({ left: align === 'right' ? r.right - w : r.left, top: r.bottom + 4, width: w, above: r.top })
  }
  useLayoutEffect(() => {
    if (!open || !menu.current || !at) return
    const h = menu.current.offsetHeight
    if (at.top + h > window.innerHeight - 8 && at.above - h - 4 > 8) setAt((x) => ({ ...x, top: x.above - h - 4, above: Infinity }))
  }, [open, at])
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => {
      if (row.current?.contains(e.target) || menu.current?.contains(e.target)) return
      setOpen(false)
    }
    const esc = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        setOpen(false)
      }
    }
    window.addEventListener('pointerdown', close, true)
    window.addEventListener('keydown', esc, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('pointerdown', close, true)
      window.removeEventListener('keydown', esc, true)
      window.removeEventListener('resize', close)
    }
  }, [open])
  return (
    <div className={cls('dk-item', compact && 'compact')} {...on}>
      <button
        ref={row}
        type="button"
        className={cls('dk-row dk-pick', open && 'open', compact && 'compact')}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!open) place()
          setOpen((o) => !o)
        }}
      >
        <span className="dk-label">{label}</span>
        <span className="dk-pick-value">
          {cur ? cur[1] : String(value)}
          <Chevron />
        </span>
      </button>
      {open && at
        ? createPortal(
            <div className="dk-menu" ref={menu} role="listbox" style={{ left: at.left, top: at.top, width: at.width }}>
              {options.map(([v, l, d]) => (
                <button
                  key={String(v)}
                  type="button"
                  role="option"
                  aria-selected={v === value}
                  className={v === value ? 'on' : ''}
                  onClick={() => {
                    setOpen(false)
                    if (v !== value) onChange(v)
                  }}
                >
                  <span>{l}</span>
                  {d ? <small>{d}</small> : null}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
      <Line text={line} />
    </div>
  )
}

// --- a switch ----------------------------------------------------------------------------------

export function Switch({ id, label, value, onChange, shortcut }) {
  // DialKit's toggle: the label, and Off | On with the sliding pill; its key (if it has one) flips it
  const lit = useShortcut(shortcut, { toggle: () => onChange(!value) })
  return <Seg id={id} label={label} value={value ? 'on' : 'off'} options={[['off', 'Off'], ['on', 'On']]} onChange={(x) => onChange(x === 'on')} after={<KeyPill shortcut={shortcut} kind="toggle" lit={lit} />} />
}

// --- Play: a motion row's button, heard by the Stage --------------------------------------------

const plays = new Map()
/** Play the motion a row holds: whatever is listening (the Stage, with usePlay) plays it again. */
export function play(id) {
  plays.get(id)?.forEach((f) => f())
}
/** A count that goes up with every Play of this id, and (a moment later) when deps change: key the
 * thing that moves by it, so it plays again. 0 until then: nothing moves on load. */
export function usePlay(id, deps = []) {
  const [n, setN] = useState(0)
  useEffect(() => {
    const f = () => setN((x) => x + 1)
    if (!plays.has(id)) plays.set(id, new Set())
    plays.get(id).add(f)
    return () => plays.get(id).delete(f)
  }, [id])
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return undefined
    }
    const t = setTimeout(() => setN((x) => x + 1), 160) // after a drag pauses, not every frame
    return () => clearTimeout(t)
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return n
}

/** A motion row's value (DialKit's spring or ease) as a transition for motion/react. */
export function toMotion(t) {
  if (!t || typeof t !== 'object') return { type: 'spring', visualDuration: 0.5, bounce: 0.25 }
  if (t.type === 'easing') return { type: 'tween', duration: t.duration ?? 0.4, ease: t.ease || [0.25, 0.1, 0.25, 1] }
  if (t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined) return { type: 'spring', stiffness: t.stiffness ?? 200, damping: t.damping ?? 25, mass: t.mass ?? 1 }
  return { type: 'spring', visualDuration: t.visualDuration ?? 0.5, bounce: t.bounce ?? 0.25 }
}

// --- words: a label and the text, typed in place (long words wrap in the row, never cut off;
// Enter is done) ----------------------------------------------------------------------------------

export function Text({ id, label, value, placeholder, onChange }) {
  const [on, line] = useExplain(id)
  return (
    <div className="dk-item" {...on}>
      <label className="dk-row dk-text">
        <span className="dk-label">{label}</span>
        <textarea
          rows={1}
          value={value ?? ''}
          placeholder={placeholder}
          spellCheck={false}
          onChange={(e) => onChange(e.target.value.replace(/\s*\n\s*/g, ' '))}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            e.currentTarget.blur()
          }}
        />
      </label>
      <Line text={line} />
    </div>
  )
}

// --- a folder: a title that opens and shuts, its tools on the right ---------------------------------

export function Folder({ title, summary, open = true, onToggle, tools, locked, children, className }) {
  return (
    <section className={cls('x-section dk-folder', open ? 'open' : 'shut', locked && 'locked', className)}>
      <header className="dk-folder-head">
        <button type="button" className="dk-folder-toggle" onClick={onToggle} aria-expanded={open}>
          <Chevron className="dk-chev" />
          <h3>{title}</h3>
          {summary ? <span className="dk-folder-sum">{summary}</span> : null}
        </button>
        {tools ? <div className="x-section-tools">{tools}</div> : null}
      </header>
      <div className="dk-folder-body" inert={open ? undefined : true}>
        <div className="dk-folder-inner">
          <div className="dk-folder-pad">{children}</div>
        </div>
      </div>
    </section>
  )
}

/** A line of words among the controls (a live readout, a caution). */
export function Note({ children, tone }) {
  return <p className={cls('dk-note', tone)}>{children}</p>
}

export function Chevron({ className }) {
  return (
    <svg className={className} width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.2 3.6 5 6.4l2.8-2.8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
