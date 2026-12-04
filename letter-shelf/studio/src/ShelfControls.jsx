// The shelf playground's dials: how the shelves look and how they move, played with by hand on
// the phone beside them. They outlive a reload (shelfPlay.js); Copy for Expo puts them on the
// clipboard as the app's config takes them.

import { useState } from 'react'
import { SHELF_TUNE, forExpo } from './shelfPlay.js'

const LOOK = [
  ['angle', 'Turn', 40, 88, 1, '°', 'How far a shelved envelope is turned back (90 is edge-on)'],
  ['depth', 'Depth', 0, 300, 1, 'pt', 'How far back into the page the shelves sit'],
  ['gap', 'Gap', 10, 120, 1, 'pt', 'Between envelopes on a shelf, before perspective'],
  ['perspective', 'Perspective', 400, 2000, 10, 'pt', 'Camera distance: lower is more dramatic'],
  ['space', 'Space', 0, 80, 1, 'pt', 'Between the envelope in the middle and each shelf'],
  ['visible', 'Each side', 1, 5, 1, 'envelopes', 'How many envelopes each shelf shows, balanced about the middle'],
]
const CAPTIONS = [['captionGap', 'Caption room', 0, 140, 1, 'pt', 'Extra gap that makes room for a caption']]
const MOTION = [
  ['perCard', 'Drag per card', 40, 220, 1, 'pt', 'Finger travel that moves the shelf one card'],
  ['throwSec', 'Flick coast', 0, 0.6, 0.01, 's', 'How long a flick coasts at its release speed'],
  ['throwMax', 'Flick reach', 1, 8, 1, 'cards', 'The furthest a flick goes from where the drag began'],
  ['settleSec', 'Settle', 0.2, 1.6, 0.01, 's', 'The spring that lands it on a card (critically damped)'],
  ['pauseMs', 'Hold to stop', 0, 300, 5, 'ms', 'A finger resting this long before lifting throws nothing'],
]

function Dial({ k, label, min, max, step, unit, hint, tune, set }) {
  const v = tune[k]
  const shown = step < 1 ? v.toFixed(2) : String(Math.round(v))
  return (
    <label className="shelf-dial" title={hint}>
      <span className="shelf-dial-row">
        <span>{label}</span>
        <span className="shelf-dial-value">
          {shown} {unit}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set({ ...tune, [k]: Number(e.target.value) })} />
    </label>
  )
}

export default function ShelfControls({ tune, onTune, onReset, style }) {
  const [copied, setCopied] = useState(false)
  const set = (t) => onTune(t)
  const group = (rows) => rows.map(([k, label, min, max, step, unit, hint]) => <Dial key={k} {...{ k, label, min, max, step, unit, hint, tune, set }} />)
  const changed = Object.keys(SHELF_TUNE).some((k) => tune[k] !== SHELF_TUNE[k])
  return (
    <div className="motion-controls shelf-controls" style={style}>
      <h2>Shelf</h2>
      <p>Drag the phone’s shelf up and down: it follows your finger, and a flick coasts on and lands on an envelope, a couple at most from where you began. Tap an envelope on a shelf to bring it to the middle. A trackpad scroll works too.</p>
      <h3>Look</h3>
      {group(LOOK)}
      <label className="shelf-check">
        <input type="checkbox" checked={tune.captions} onChange={(e) => set({ ...tune, captions: e.target.checked })} />
        Captions under the envelopes
      </label>
      {tune.captions && group(CAPTIONS)}
      <h3>Motion</h3>
      {group(MOTION)}
      <div className="shelf-actions">
        <button
          className="ghost"
          onClick={async () => {
            await navigator.clipboard?.writeText(JSON.stringify(forExpo(tune), null, 2))
            setCopied(true)
            setTimeout(() => setCopied(false), 1600)
          }}
        >
          {copied ? 'Copied' : 'Copy for Expo'}
        </button>
        <button className="ghost" disabled={!changed} onClick={onReset}>
          Reset
        </button>
      </div>
    </div>
  )
}
