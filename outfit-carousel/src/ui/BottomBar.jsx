import { money } from '../catalog.js'
import { BRAND, SEASON, PALETTE } from '../config.js'

// DOM rather than WebGL: crisper type, real backdrop-filter, and text that the
// browser can actually scale with the user's settings.

const bar = {
  position: 'fixed', left: 0, right: 0, bottom: 0,
  padding: '1.15rem 1.5rem 1.35rem',
  display: 'flex', alignItems: 'center', gap: '1rem',
  // Translucent layer with the scene visible beneath, not an opaque strip.
  background: 'rgba(249, 246, 240, 0.62)',
  backdropFilter: 'blur(22px) saturate(150%)',
  WebkitBackdropFilter: 'blur(22px) saturate(150%)',
  borderTop: '1px solid rgba(255,255,255,0.55)', // light catching the material
  boxShadow: '0 -18px 40px -24px rgba(26,23,18,0.30)',
}

// Solid, NOT translucent: light glass stacked on light glass destroys legibility.
const pill = {
  display: 'flex', alignItems: 'center', gap: '0.6rem',
  background: PALETTE.card,
  border: '1px solid rgba(26,23,18,0.10)',
  borderRadius: 999,
  padding: '0.5rem 0.55rem 0.5rem 0.7rem',
  boxShadow: '0 1px 2px rgba(26,23,18,0.05)',
  flex: '0 1 440px', minWidth: 0,
}

const round = {
  width: 26, height: 26, borderRadius: 999, border: 'none', cursor: 'pointer',
  background: 'rgba(26,23,18,0.06)', color: PALETTE.ink,
  font: '15px/1 system-ui', display: 'grid', placeItems: 'center', flex: '0 0 auto',
}

export default function BottomBar({ total, readout, onBuy, bought }) {
  return (
    <div style={bar}>
      <div style={{ flex: '0 0 auto', minWidth: 0 }}>
        <div style={{
          fontSize: '1.05rem', fontWeight: 500, letterSpacing: '0.16em',
          lineHeight: 1.0, textTransform: 'uppercase',
        }}>{BRAND}</div>
        <div style={{
          fontSize: '0.66rem', letterSpacing: '0.14em', lineHeight: 1.2,
          textTransform: 'uppercase', color: PALETTE.muted, marginTop: 3,
        }}>{SEASON}</div>
      </div>

      <div style={pill}>
        <button style={round} aria-label="Add">+</button>
        <div style={{
          flex: 1, minWidth: 0, fontSize: '0.78rem', letterSpacing: '0.02em',
          fontVariantNumeric: 'tabular-nums',
          color: readout ? PALETTE.ink : PALETTE.muted,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
        }}>
          {readout || 'Hover a rail, then scroll'}
        </div>
        <button style={round} aria-label="Search">⌕</button>
      </div>

      <div style={{ flex: 1 }} />

      <div style={{ textAlign: 'right', flex: '0 0 auto' }}>
        <div style={{
          fontSize: '0.62rem', letterSpacing: '0.14em', textTransform: 'uppercase',
          color: PALETTE.muted, lineHeight: 1.2,
        }}>Outfit</div>
        <div style={{
          // large text wants negative tracking and tight leading
          fontSize: '1.6rem', fontWeight: 400, letterSpacing: '-0.02em', lineHeight: 1.05,
          fontVariantNumeric: 'tabular-nums',
        }}>{money(total)}</div>
      </div>

      <button
        onClick={onBuy}
        style={{
          flex: '0 0 auto', cursor: 'pointer', border: 'none', borderRadius: 999,
          padding: '0.85rem 1.6rem', background: bought ? PALETTE.accent : PALETTE.ink,
          color: '#f7f4ee', fontSize: '0.82rem', letterSpacing: '0.10em',
          textTransform: 'uppercase', transition: 'background 180ms ease-out',
        }}
      >
        {bought ? 'Added' : 'Buy'}
      </button>
    </div>
  )
}
