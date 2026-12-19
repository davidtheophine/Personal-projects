// Lab-only controls. Writes straight into the render loop's mutable object, so dragging a
// slider never re-renders the canvas.
//
// Values that win here get baked into beer-compass-native/src/scene/config.js — the phone
// has no dials.
import { useEffect, useRef, useState } from 'react'

const ROW = { display: 'flex', alignItems: 'center', gap: 10, margin: '7px 0', fontSize: 11 }
const LABEL = { width: 66, color: 'rgba(255,240,215,0.62)', letterSpacing: 0.5 }
const BTN = {
  background: 'rgba(255,214,140,0.12)',
  border: '1px solid rgba(255,214,140,0.3)',
  color: '#f0ce78',
  borderRadius: 6,
  cursor: 'pointer',
  padding: '1px 7px',
}
const VALUE = { width: 46, textAlign: 'right', color: '#f0ce78', fontVariantNumeric: 'tabular-nums' }

function Slider({ name, min, max, step, value, onChange, format }) {
  return (
    <label style={ROW}>
      <span style={LABEL}>{name}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: 150 }}
      />
      <span style={VALUE}>{format ? format(value) : value}</span>
    </label>
  )
}

// Dev-only URL overrides, so a screenshot can target an exact state:
//   ?angle=90&dive=0.8&tilt=-20&clean
const params = new URLSearchParams(location.search)
const num = (key, fallback) => (params.has(key) ? Number(params.get(key)) : fallback)

export default function Dials({ controls, orbit, setOrbit, bar, barIndex, setBarIndex, barCount }) {
  const [angle, setAngle] = useState(num('angle', 0))
  const [zoom, setZoom] = useState(num('dive', 0))
  const [tiltDeg, setTiltDeg] = useState(num('tilt', 0))
  const [autoSpin, setAutoSpin] = useState(false)
  const raf = useRef(0)

  // angle + zoom straight through
  useEffect(() => {
    controls.current.angle = angle
  }, [angle, controls])
  useEffect(() => {
    controls.current.zoom = zoom
  }, [zoom, controls])

  // "tilt the phone": rotate the up vector away from vertical
  useEffect(() => {
    const r = (tiltDeg * Math.PI) / 180
    controls.current.up = { x: Math.sin(r), y: Math.cos(r), z: 0 }
  }, [tiltDeg, controls])

  // Auto-spin sweeps the needle so the slosh can be watched settling, which is the whole
  // point of having a lab.
  useEffect(() => {
    if (!autoSpin) return
    let last = performance.now()
    const tick = (now) => {
      const dt = (now - last) / 1000
      last = now
      setAngle((a) => a + dt * 95)
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [autoSpin])

  if (params.has('clean')) return null

  return (
    <div
      style={{
        position: 'absolute',
        left: 14,
        bottom: 14,
        padding: '12px 14px',
        borderRadius: 14,
        background: 'rgba(14,7,4,0.82)',
        border: '1px solid rgba(255,214,140,0.22)',
        backdropFilter: 'blur(10px)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        color: '#fdf7ea',
        userSelect: 'none',
      }}
    >
      <div style={{ ...ROW, marginBottom: 10 }}>
        <span style={LABEL}>bar</span>
        <button onClick={() => setBarIndex(barIndex - 1)} style={BTN}>‹</button>
        <span style={{ flex: 1, color: '#fdf7ea', fontSize: 11 }}>{bar?.name}</span>
        <button onClick={() => setBarIndex(barIndex + 1)} style={BTN}>›</button>
      </div>
      <Slider name="bearing" min={-360} max={360} step={1} value={Math.round(angle)} onChange={setAngle} format={(v) => `${v}°`} />
      <Slider name="dive" min={0} max={1} step={0.01} value={zoom} onChange={setZoom} format={(v) => v.toFixed(2)} />
      <Slider name="phone tilt" min={-60} max={60} step={1} value={tiltDeg} onChange={setTiltDeg} format={(v) => `${v}°`} />
      <div style={{ ...ROW, marginTop: 10, gap: 14 }}>
        <label style={{ ...ROW, margin: 0, gap: 5 }}>
          <input type="checkbox" checked={autoSpin} onChange={(e) => setAutoSpin(e.target.checked)} />
          <span style={{ color: 'rgba(255,240,215,0.62)' }}>auto-spin</span>
        </label>
        <label style={{ ...ROW, margin: 0, gap: 5 }}>
          <input type="checkbox" checked={orbit} onChange={(e) => setOrbit(e.target.checked)} />
          <span style={{ color: 'rgba(255,240,215,0.62)' }}>orbit</span>
        </label>
      </div>
      <div style={{ marginTop: 8, fontSize: 10, color: 'rgba(255,240,215,0.3)' }}>?clean hides this</div>
    </div>
  )
}
