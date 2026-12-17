// Colour, live: DialKit's colour row (the colour's name or hex, and its swatch), the asset's inks as
// chips under it, and a tone track to take the colour lighter or darker in place, in OKLCH (even
// steps to the eye). The swatch opens DialKit's own picker beside the panel (Hex, OKLCH or Display
// P3, with hue and opacity); the chips and the track still work while it's open, and it follows them.
//
//   <Colour id label value inks={{ name: hex }} onChange tone? />
//   hexToOklch(hex) → { l, c, h } · oklchToHex({ l, c, h }) (brought into sRGB by easing the chroma)
//   colourToOklch(hex | 'oklch(…)') → { l, c, h } (what DialKit's picker gives in its OKLCH tab)
import { lazy, Suspense, useRef, useState } from 'react'
import { useExplain } from './dials.jsx'
import './pickers.css'

// DialKit's picker, loaded the first time a swatch is clicked (./dialkit.jsx)
const ColorPop = lazy(() => import('./dialkit.jsx').then((m) => ({ default: m.ColorPop })))

const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const cls = (...xs) => xs.filter(Boolean).join(' ')

// --- OKLCH ------------------------------------------------------------------------------------------

const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const toGam = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055)
export function hexToRgb(hex) {
  let h = String(hex || '').replace('#', '').trim()
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  if (!/^[0-9a-f]{6}/i.test(h)) return null
  const n = parseInt(h.slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
export const rgbToHex = (rgb) => `#${rgb.map((x) => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
function linToLab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function labToLin([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
}
const lchToLin = ({ l, c, h }) => labToLin([l, c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)])
const inGamut = (rgb, e = 1e-4) => rgb[0] >= -e && rgb[0] <= 1 + e && rgb[1] >= -e && rgb[1] <= 1 + e && rgb[2] >= -e && rgb[2] <= 1 + e
export function hexToOklch(hex) {
  const rgb = hexToRgb(hex)
  if (!rgb) return null
  const [l, a, b] = linToLab(rgb.map(toLin))
  const c = Math.hypot(a, b)
  return { l, c, h: c < 2e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 }
}
/** the most colourful a colour can be at this lightness and hue, in sRGB */
export function maxChroma(l, h) {
  let lo = 0
  let hi = 0.4
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2
    if (inGamut(lchToLin({ l, c: mid, h }))) lo = mid
    else hi = mid
  }
  return lo
}
/** a hex, or an oklch() as DialKit's picker writes it (lightness 0–1 or %, chroma, hue in degrees) */
export function colourToOklch(v) {
  const m = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/i.exec(String(v || '').trim())
  if (m) return { l: Number(m[1]) / (m[2] ? 100 : 1), c: Number(m[3]), h: Number(m[4]) }
  return hexToOklch(v)
}
const oklchText = (o) => `oklch(${o.l.toFixed(3)} ${o.c.toFixed(3)} ${o.h.toFixed(1)})`
export function oklchToHex(o) {
  let rgb = lchToLin(o)
  if (!inGamut(rgb)) rgb = lchToLin({ ...o, c: Math.min(o.c, maxChroma(o.l, o.h)) })
  return rgbToHex(rgb.map(toGam))
}

// --- the row -----------------------------------------------------------------------------------------

export function Colour({ id, label, value, inks = {}, onChange, tone = true }) {
  const [on, line] = useExplain(id)
  const row = useRef(null)
  const [open, setOpen] = useState(false)
  const v = String(value || '').toLowerCase()
  const named = Object.entries(inks).find(([, h]) => h.toLowerCase() === v)
  const n = Object.keys(inks).length
  return (
    <div className="dk-item" data-control={id} {...on}>
      <div className={cls('dk-group dk-colour', open && 'open')} ref={row}>
        <div className="dk-head">
          <span className="dk-label">{label}</span>
          <button type="button" className="dk-colour-now" onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open} title="Any colour: DialKit's picker">
            {/* (an OKLCH colour reads as its hex here, short enough for the row; the picker has its numbers) */}
            <span className={named ? '' : 'hex'} title={/^oklch\(/.test(v) ? v : undefined}>
              {named ? named[0] : /^oklch\(/.test(v) ? oklchToHex(colourToOklch(v)) : v}
            </span>
            <i style={{ '--c': value || 'transparent' }} />
          </button>
        </div>
        {n ? (
          <div className="dk-chips" role="radiogroup" aria-label={label} style={{ '--n': n }}>
            {Object.entries(inks).map(([name, hex]) => (
              <button key={name} type="button" role="radio" aria-checked={hex.toLowerCase() === v} title={name} aria-label={name} className={cls('dk-chip', hex.toLowerCase() === v && 'on')} style={{ background: hex }} onClick={() => onChange(hex)} />
            ))}
          </div>
        ) : null}
        {tone ? <Tone value={value} onChange={onChange} /> : null}
      </div>
      {open ? (
        <Suspense fallback={null}>
          <ColorPop anchor={row} label={label} value={value || '#000000'} onChange={onChange} onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
      {line ? <p className="dk-line">{line}</p> : null}
    </div>
  )
}

// lighter or darker in place: the track is the colour from deep to pale, at its own hue
function Tone({ value, onChange }) {
  const o = colourToOklch(value) || { l: 0.5, c: 0, h: 0 }
  const asIt = /^oklch\(/i.test(String(value || '').trim()) ? oklchText : oklchToHex // keep the colour in the form it came
  const bar = useRef(null)
  const g = useRef(null)
  const stops = [0.18, 0.32, 0.46, 0.6, 0.74, 0.86, 0.96].map((l) => oklchToHex({ l, c: o.c, h: o.h }))
  const at = (x) => clamp((x - g.current.left) / g.current.width, 0, 1)
  const lOf = (p) => 0.12 + p * 0.86
  const set = (p) => onChange(asIt({ l: lOf(p), c: o.c, h: o.h }))
  return (
    <div
      ref={bar}
      className="dk-tone"
      role="slider"
      tabIndex={0}
      aria-label="Lighter or darker"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(o.l * 100)}
      style={{ background: `linear-gradient(90deg, ${stops.join(', ')})` }}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.currentTarget.setPointerCapture(e.pointerId)
        g.current = bar.current.getBoundingClientRect()
        set(at(e.clientX))
      }}
      onPointerMove={(e) => g.current && set(at(e.clientX))}
      onPointerUp={() => (g.current = null)}
      onPointerCancel={() => (g.current = null)}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
        if (!d) return
        e.preventDefault()
        onChange(asIt({ l: clamp(o.l + d * 0.02, 0.12, 0.98), c: o.c, h: o.h }))
      }}
    >
      <i style={{ left: `calc(6px + ${clamp((o.l - 0.12) / 0.86, 0, 1)} * (100% - 12px))`, background: value }} />
    </div>
  )
}
