// The two aspects that draw their own section: the cap (a chip per crown, in its colour) and
// Motion (its three fields, plus buttons that play the live bottle: none of those are design
// fields, so they never save, undo or vary).
import { useSyncExternalStore } from 'react'
import { CAPS } from '@engine/look.js'
import { Slider } from '../explorer/controls.jsx'
import * as bottle from './engines.js'

// ---- Cap -------------------------------------------------------------------------------------
const srgb = (c) => {
  const v = Math.min(1, Math.max(0, c))
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055
}
const hex = (rgb) => `#${rgb.map((c) => Math.round(srgb(c) * 255).toString(16).padStart(2, '0')).join('')}`
// a crown's colour (the engine's are linear), with a brushed sheen when it's bare metal
function crown(cap) {
  const base = hex(cap.color)
  if (cap.metal < 0.5) return base
  return `linear-gradient(135deg, ${hex(cap.color.map((c) => c * 1.2 + 0.05))} 0%, ${base} 48%, ${hex(cap.color.map((c) => c * 0.5))} 100%)`
}

export function CapSection({ design, update }) {
  const v = design.cap
  return (
    <div className="x-swatches">
      <span className="x-label">Crown</span>
      <div className="x-chips b-caps">
        {Object.entries(CAPS).map(([k, c]) => (
          <button key={k} type="button" title={c.label} aria-label={c.label} aria-pressed={k === v} className={k === v ? 'x-chip on' : 'x-chip'} style={{ background: crown(c) }} onClick={() => update({ cap: k })} />
        ))}
        <span className="b-cap-name">{CAPS[v] ? CAPS[v].label : ''}</span>
      </div>
    </div>
  )
}

// ---- Motion ----------------------------------------------------------------------------------
const times = (v) => `${Number(v).toFixed(2)}×`
const tiltText = (d) => (d <= 0 ? 'Upright' : d >= 90 ? 'Flat' : `${Math.round(d)}°`)

export function MotionSection({ design, update }) {
  const s = useSyncExternalStore(bottle.subscribe, bottle.getSnapshot)
  const off = !s.live
  return (
    <>
      <Slider label="Lively" value={design.lively} min={0.6} max={1.5} step={0.01} format={times} onChange={(v) => update({ lively: v })} />
      <Slider label="Damping" value={design.damping} min={0.04} max={0.45} step={0.01} onChange={(v) => update({ damping: v })} />
      <Slider label="Spin turns" value={design.spinTurns} min={1} max={5} step={1} onChange={(v) => update({ spinTurns: v })} />
      <div className="b-acts" role="group" aria-label="Play the bottle">
        <button type="button" className="x-button" disabled={off} onClick={bottle.spin} title="Spin the bottle: it slows, and the needle catches it on the bar">
          Spin
        </button>
        <button type="button" className="x-button" disabled={off} onClick={bottle.shake} title="Shake the phone: foam, and a burst of bubbles">
          Shake
        </button>
        <button type="button" className="x-button" disabled={off} onClick={bottle.swing} title="Turn to face somewhere new: the bottle swings round to the bar">
          Swing
        </button>
        <button type="button" className={s.walking ? 'x-button primary' : 'x-button'} aria-pressed={s.walking} disabled={off} onClick={() => bottle.setWalking(!s.walking)} title="A slow stroll: the bearing drifts and every step bounces the beer">
          Walk
        </button>
        <button type="button" className={s.arrived ? 'x-button primary' : 'x-button'} aria-pressed={s.arrived} disabled={off} onClick={() => (s.arrived ? bottle.leave() : bottle.arrive())} title={s.arrived ? 'Walk on: the cap goes back on' : 'You’re here: the bottle stands up and the cap comes off'}>
          {s.arrived ? 'Leave' : 'Arrive'}
        </button>
      </div>
      <label className="x-slider b-tilt">
        <span className="x-label">Tilt</span>
        <input type="range" min={0} max={90} step={1} value={s.tilt} onChange={(e) => bottle.setTilt(Number(e.target.value))} aria-label="Tilt the phone from upright to flat" />
        <span className="x-value">{tiltText(s.tilt)}</span>
      </label>
      {off ? <p className="x-note">These play the live bottle, in Alone and In the island.</p> : null}
    </>
  )
}
