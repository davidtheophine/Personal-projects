// The presets: David's saved looks and patterns as small pictures of themselves in a shallow slot
// (show, don't list). The kept one is latched in. Resting the pointer on one names it beside the slot,
// with what it is in its title; a click keeps it. No hover preview: a preset can change the plates
// themselves, and the sand needs a moment to lie down on new ones.
//
// The pictures are the presets' own latent figures (./presets/<key>.jpg, 108 px): shot with
// scripts/site-shots.mjs (click each .preset, wait 7 s, shot), the screen cropped to its middle 68%.
// Until a picture exists, the slot shows a dark square with the preset's initial.
import { useState } from 'react'
import { SITE_PRESETS } from './presets.js'

const PICTURES = Object.fromEntries(
  Object.entries(import.meta.glob('./presets/*.jpg', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.slice(10, -4), url]),
)

export default function Presets({ value, onPick }) {
  const [named, setNamed] = useState(null)
  return (
    <div className="preset-set">
      <span className="preset-name" data-on={named ? '' : undefined} aria-hidden="true">
        {SITE_PRESETS.find((p) => p.key === named)?.label ?? ''}
      </span>
      <div className="presets" role="radiogroup" aria-label="Preset" onPointerLeave={() => setNamed(null)}>
        {SITE_PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            role="radio"
            aria-checked={value === p.key}
            aria-label={p.label}
            title={p.hint}
            className="preset"
            onPointerEnter={(e) => e.pointerType === 'mouse' && setNamed(p.key)}
            onFocus={() => setNamed(p.key)}
            onBlur={() => setNamed(null)}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick?.(p.key)}
          >
            {PICTURES[p.key] ? <img src={PICTURES[p.key]} alt="" draggable="false" /> : <span className="preset-blank">{p.label[0]}</span>}
          </button>
        ))}
      </div>
    </div>
  )
}
