// DialKit's own controls (dialkit.dev), for what a dial can't hold: a colour picker (Hex, OKLCH or
// Display P3, with hue and opacity), a choice of images with Upload and drop, a two-axis pad, and a
// spring or an ease drawn as its curve. They're DialKit's plain-JS build (dialkit/vanilla: no React
// of its own, and no fonts from the web) set in the lab's rows, so they hover-explain, undo and
// save like the rest. Nothing loads this file until a lab shows one: Panel.jsx and the swatches' +
// import it lazily.
//
//   <ColorRow id label value onChange />                        a colour, in any format: the row opens the picker
//   <ColorPop anchor label value onChange onClose />            the picker alone, beside the panel (the swatches' +)
//   <ImageRow id label value images={[[value, label, src?]]} prepare? maxSize? onChange />
//   <PadRow id label value={{ x, y }} x={[def, min, max, step]} y={…} labels? aspect? onChange />
//   <MotionRow id label value onChange />                       a spring or an ease, its curve, and Play
//   downscale(url, max) → Promise<url>                           an upload made small enough to save
//
// The pickers open in the lab's own popover beside the panel (as the hover cards do), with
// DialKit's picker inside: DialKit would look for its own panel to sit beside.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { mountColorControl, mountDialPad, mountEasingVisualization, mountImageControl, mountSpringVisualization } from 'dialkit/vanilla'
import 'dialkit/vanilla/styles.css'
import './dialkit.css'
import { Dial, Seg, play, useExplain } from './dials.jsx'

const cls = (...xs) => xs.filter(Boolean).join(' ')
const Line = ({ text }) => (text ? <p className="dk-line">{text}</p> : null)

// one of DialKit's controls, mounted in a host element and given new props when deps change (its
// onChange is always the latest one)
function useMount(mount, props, deps, presentation) {
  const host = useRef(null)
  const ctl = useRef(null)
  const latest = useRef(props)
  latest.current = props
  const live = (p) => (p.onChange ? { ...p, onChange: (v) => latest.current.onChange(v) } : p)
  useEffect(() => {
    const el = host.current
    ctl.current = mount(el, live(latest.current), presentation)
    return () => {
      ctl.current?.destroy()
      ctl.current = null
      el.replaceChildren()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    ctl.current?.update(live(latest.current))
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return host
}

// --- the popover: beside the panel the row is in, level with the row, kept on screen; a click
// outside or Escape shuts it, and so does hiding the panel ------------------------------------------

function Pop({ anchor, label, width, onClose, children }) {
  const box = useRef(null)
  const [at, setAt] = useState(null)
  const shut = useRef(onClose)
  shut.current = onClose
  useLayoutEffect(() => {
    const a = anchor.current
    const panel = a?.closest('.x-float')
    const place = () => {
      if (!a || !box.current) return
      const pr = (panel || a).getBoundingClientRect()
      const r = a.getBoundingClientRect()
      const h = box.current.offsetHeight
      const top = Math.round(Math.max(10, Math.min(r.top - 10, window.innerHeight - h - 10)))
      const onRight = pr.left + pr.width / 2 > window.innerWidth / 2
      setAt({ top, left: Math.round(onRight ? Math.max(10, pr.left - 10 - width) : Math.min(window.innerWidth - width - 10, pr.right + 10)) })
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(box.current)
    const scroller = a?.closest('.x-float-scroll')
    scroller?.addEventListener('scroll', place, { passive: true })
    window.addEventListener('resize', place)
    // the panel hidden (its own button, or H): the popover goes with it
    const gone = () => panel && (panel.classList.contains('shut') || !!panel.closest('.bare'))
    const mo = new MutationObserver(() => gone() && shut.current())
    if (panel) {
      mo.observe(panel, { attributes: true, attributeFilter: ['class'] })
      const shell = panel.closest('.x-floating')
      if (shell) mo.observe(shell, { attributes: true, attributeFilter: ['class'] })
    }
    return () => {
      ro.disconnect()
      mo.disconnect()
      scroller?.removeEventListener('scroll', place)
      window.removeEventListener('resize', place)
    }
  }, [anchor, width])
  useEffect(() => {
    const down = (e) => {
      if (box.current?.contains(e.target) || anchor.current?.contains(e.target)) return
      shut.current()
    }
    const key = (e) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      shut.current()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('keydown', key, true)
    }
  }, [anchor])
  return createPortal(
    <div ref={box} className="dialkit-root dkx-pop" data-theme="dark" role="dialog" aria-label={label} style={{ width, top: at?.top ?? 0, left: at?.left ?? 0, visibility: at ? undefined : 'hidden' }}>
      {children}
    </div>,
    document.body,
  )
}

// --- colour --------------------------------------------------------------------------------------

function ColorPicker({ label, value, onChange }) {
  const host = useMount(mountColorControl, { label, value, onChange }, [label, value], 'inline')
  return <div ref={host} className="dkx-host" />
}

/** DialKit's colour picker alone, in a popover beside the panel the anchor is in. */
export function ColorPop({ anchor, label, value, onChange, onClose }) {
  return (
    <Pop anchor={anchor} label={`${label}: any colour`} width={276} onClose={onClose}>
      <ColorPicker label={label} value={value} onChange={onChange} />
    </Pop>
  )
}

/** A colour in any format (hex, OKLCH, Display P3): the row shows it, and opens the picker. */
export function ColorRow({ id, label, value, onChange }) {
  const [on, line] = useExplain(id)
  const row = useRef(null)
  const [open, setOpen] = useState(false)
  return (
    <div className="dk-item" data-control={id} {...on}>
      <button ref={row} type="button" className={cls('dk-row dk-pick dkx-color', open && 'open')} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="dk-label">{label}</span>
        <span className="dk-pick-value">
          <span className="dkx-value">{value || 'none'}</span>
          <i className="dkx-swatch" style={{ background: value || 'transparent' }} aria-hidden="true" />
        </span>
      </button>
      {open ? <ColorPop anchor={row} label={label} value={value || '#000000'} onChange={onChange} onClose={() => setOpen(false)} /> : null}
      <Line text={line} />
    </div>
  )
}

// --- images --------------------------------------------------------------------------------------

/** An upload made small enough to save in a design (the longer side at most max px). */
export function downscale(url, max = 480, type = 'image/png') {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const w = img.naturalWidth || max
      const h = img.naturalHeight || max
      const s = Math.min(1, max / Math.max(w, h))
      if (s === 1 && url.length < 400000) return resolve(url)
      const c = document.createElement('canvas')
      c.width = Math.max(1, Math.round(w * s))
      c.height = Math.max(1, Math.round(h * s))
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
      resolve(c.toDataURL(type))
    }
    img.onerror = () => resolve('')
    img.src = url
  })
}

function ImagePicker({ label, value, opts, srcOf, prepare, maxSize, onChange, onKept }) {
  const host = useMount(
    mountImageControl,
    {
      label,
      value: srcOf(value),
      options: opts.map((o) => ({ value: o.src, label: o.label })),
      onChange: async (url) => {
        const o = opts.find((x) => x.src === url)
        if (o || !url) return onChange(o ? o.v : '')
        if (url === srcOf(value)) return undefined
        // an upload: made small (or into what the asset wants) before it's kept
        const kept = await (prepare ? prepare(url) : downscale(url, maxSize))
        if (kept) onChange(kept)
        onKept()
        return undefined
      },
    },
    [label, value],
    'inline',
  )
  return <div ref={host} className="dkx-host" />
}

/** A choice of images (each [value, label, src?]: src is what's shown, the value is what the design
 * keeps) and your own, uploaded or dropped on the picker. An upload is kept as a data URL, made
 * small first (prepare(url) → Promise<url> does it for the asset instead). */
export function ImageRow({ id, label, value, images = [], prepare, maxSize = 480, onChange }) {
  const [on, line] = useExplain(id)
  const row = useRef(null)
  const [open, setOpen] = useState(false)
  const [mount, setMount] = useState(0) // a fresh picker after an upload, holding only what was kept
  const opts = images.map(([v, l, src]) => ({ v, label: l, src: src ?? v }))
  const srcOf = (x) => opts.find((o) => o.v === x)?.src ?? x ?? ''
  const cur = opts.find((o) => o.v === value)
  const name = cur ? cur.label : value ? 'Your image' : 'None'
  return (
    <div className="dk-item" data-control={id} {...on}>
      <button ref={row} type="button" className={cls('dk-row dk-pick dkx-image', open && 'open')} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="dk-label">{label}</span>
        <span className="dk-pick-value">
          {name}
          <span className={cls('dkx-thumb', !value && 'none')} aria-hidden="true">
            {value ? <img src={srcOf(value)} alt="" /> : null}
          </span>
        </span>
      </button>
      {open ? (
        <Pop anchor={row} label={`${label}: images`} width={300} onClose={() => setOpen(false)}>
          <ImagePicker key={mount} label={label} value={value} opts={opts} srcOf={srcOf} prepare={prepare} maxSize={maxSize} onChange={onChange} onKept={() => setMount((m) => m + 1)} />
        </Pop>
      ) : null}
      <Line text={line} />
    </div>
  )
}

// --- a pad: two values at once (a place, a direction) ---------------------------------------------

/** DialKit's pad: drag the point, or type X and Y. Each axis is [default, min, max, step]; y counts
 * up. aspect: the pad's shape, width ÷ height (the asset's, when it places something on it). */
export function PadRow({ id, label, value, x = [0, -1, 1, 0.01], y = [0, -1, 1, 0.01], labels, aspect = 1, onChange }) {
  const [on, line] = useExplain(id)
  const v = value && Number.isFinite(value.x) && Number.isFinite(value.y) ? value : { x: x[0], y: y[0] }
  const host = useMount(mountDialPad, { label, value: v, x, y, labels, onChange }, [label, v.x, v.y])
  return (
    <div className="dk-item" data-control={id} {...on}>
      <div ref={host} className="dialkit-root dkx-pad" data-theme="dark" style={{ '--pad-aspect': aspect }} />
      <Line text={line} />
    </div>
  )
}

// --- motion: a spring or an ease, drawn as its curve ------------------------------------------------

const MOTION = {
  time: { type: 'spring', visualDuration: 0.5, bounce: 0.25 },
  physics: { type: 'spring', stiffness: 200, damping: 25, mass: 1 },
  ease: { type: 'easing', duration: 0.4, ease: [0.23, 1, 0.32, 1] },
}
const modeOf = (t) => (t?.type === 'easing' ? 'ease' : t && (t.stiffness !== undefined || t.damping !== undefined || t.mass !== undefined) ? 'physics' : 'time')

function SpringCurve({ t, simple }) {
  const host = useMount(mountSpringVisualization, { spring: t, isSimpleMode: simple }, [JSON.stringify(t), simple])
  return <div ref={host} className="dkx-host" />
}
function EaseCurve({ t, onChange }) {
  const host = useMount(mountEasingVisualization, { easing: t, onChange }, [JSON.stringify(t)])
  return <div ref={host} className="dkx-host" />
}

/** How something moves: a spring by time and bounce, or by its physics, or an ease you shape by its
 * handles. The value is DialKit's (toMotion in dials.jsx makes it a motion/react transition); Play
 * plays it on the Stage (usePlay(id) there). */
export function MotionRow({ id, label, value, onChange }) {
  const [on, line] = useExplain(id)
  const t = value && value.type ? value : MOTION.time
  const mode = modeOf(t)
  const last = useRef({}) // each type keeps its own values while you try the others
  last.current[mode] = t
  const set = (patch) => onChange({ ...t, ...patch })
  const secs = (v) => `${v.toFixed(2)} s`
  return (
    <div className="dk-item dkx-motion" data-control={id} {...on}>
      <div className="dk-row dkx-curve-head">
        <span className="dk-label">{label}</span>
        <button type="button" className="dkx-play" onClick={() => play(id)} title="Play it again (it plays when you change it, too)">
          <svg width="9" height="10" viewBox="0 0 9 10" aria-hidden="true">
            <path d="M1.5 1.2v7.6L8 5z" fill="currentColor" />
          </svg>
          Play
        </button>
      </div>
      <div className="dialkit-root dkx-curve" data-theme="dark">
        {mode === 'ease' ? <EaseCurve t={t} onChange={(ease) => set({ ease })} /> : <SpringCurve t={t} simple={mode === 'time'} />}
      </div>
      <Seg
        label="Type"
        value={mode}
        options={[
          ['time', 'Time'],
          ['physics', 'Physics'],
          ['ease', 'Ease'],
        ]}
        onChange={(m) => onChange(last.current[m] || MOTION[m])}
      />
      {mode === 'time' ? (
        <>
          <Dial label="Duration" value={t.visualDuration ?? 0.5} min={0.1} max={1.5} step={0.05} format={secs} onChange={(v) => set({ visualDuration: v })} />
          <Dial label="Bounce" value={t.bounce ?? 0.25} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set({ bounce: v })} />
        </>
      ) : mode === 'physics' ? (
        <>
          <Dial label="Stiffness" value={t.stiffness ?? 200} min={10} max={1000} step={10} onChange={(v) => set({ stiffness: v })} />
          <Dial label="Damping" value={t.damping ?? 25} min={1} max={100} step={1} onChange={(v) => set({ damping: v })} />
          <Dial label="Mass" value={t.mass ?? 1} min={0.1} max={5} step={0.1} onChange={(v) => set({ mass: v })} />
        </>
      ) : (
        <Dial label="Duration" value={t.duration ?? 0.4} min={0.1} max={2} step={0.05} format={secs} onChange={(v) => set({ duration: v })} />
      )}
      <Line text={line} />
    </div>
  )
}

// --- for Panel.jsx: an adapter's control of one of these types ------------------------------------

export default function KitControl({ c, value, set }) {
  switch (c.type) {
    case 'color':
      return <ColorRow id={c.key} label={c.label} value={value} onChange={set} />
    case 'image':
      return <ImageRow id={c.key} label={c.label} value={value} images={c.images} prepare={c.prepare} maxSize={c.maxSize} onChange={set} />
    case 'pad':
      return <PadRow id={c.key} label={c.label} value={value} x={c.x} y={c.y} labels={c.labels} aspect={c.aspect} onChange={set} />
    case 'motion':
      return <MotionRow id={c.key} label={c.label} value={value} onChange={set} />
    default:
      return null
  }
}
