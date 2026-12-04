// The board's panel, while no stamp is open: how the field is arranged (its own dials), which
// envelopes the stamps are posted in, the lens, how the stamps turn, how it moves.
import { ARRANGEMENTS, ARRANGE_DIALS, GOLDEN_DEG, arrangement, glyph, settingsOf } from '@app/src/lib/arrange.js'
import { ENVELOPE_TYPES } from '@app/src/look/envelopeTypes.js'
import { Section, Segmented, Slider, Toggle } from '../explorer/controls.jsx'

// a tiny diagram of an arrangement: its first seeds, the middle one larger (masonry: its blocks)
function MasonryGlyph({ settings }) {
  const a = arrangement('masonry', settings)
  const rects = []
  for (let n = 0; n < 160; n++) {
    const [x, y] = a.at(n)
    const [w, h] = a.box(n)
    rects.push([x, y, w, h, n])
  }
  const k = 4.2
  return (
    <svg width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
      {rects
        .filter(([x, y, w, h]) => Math.abs(x * k) < 24 + (w * k) / 2 && Math.abs(y * k) < 16 + (h * k) / 2)
        .map(([x, y, w, h, n]) => (
          <rect key={n} x={24 + (x - w / 2) * k} y={16 + (y - h / 2) * k} width={w * k} height={h * k} rx="0.6" fill="currentColor" opacity={n === 0 ? 1 : 0.62} />
        ))}
    </svg>
  )
}
function Glyph({ kind, settings }) {
  if (kind === 'masonry') return <MasonryGlyph settings={settings} />
  const pts = glyph(kind, settings, 64, 48, 32)
  return (
    <svg width="48" height="32" viewBox="0 0 48 32" aria-hidden="true">
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 0 ? 2.1 : 1.05} fill="currentColor" opacity={i === 0 ? 1 : 0.78} />
      ))}
    </svg>
  )
}

const TYPE_SWATCHES = ENVELOPE_TYPES.filter((t) => t.swatch).map((t) => t.swatch)

export default function FieldPanel({ arrange, settingsFor, onArrange, onSettings, look, onLook, show, envelopes, onEnvelopes }) {
  const kind = arrange.kind
  const settings = settingsOf(kind, arrange.settings)
  const dials = ARRANGE_DIALS[kind] || {}
  const note = (ARRANGEMENTS.find((a) => a.key === kind) || {}).note
  return (
    <aside className="x-panel x-field-panel">
      <Section title="Arrangement">
        <div className="x-arrange" role="radiogroup">
          {ARRANGEMENTS.map((a, i) => (
            <button key={a.key} type="button" role="radio" aria-checked={a.key === kind} className={a.key === kind ? 'on' : ''} onClick={() => onArrange(a.key)} title={`${a.label} (${i + 1})`}>
              <Glyph kind={a.key} settings={settingsFor(a.key)} />
              <span>{a.label}</span>
            </button>
          ))}
        </div>
        <p className="x-note">{note}</p>
        {Object.entries(dials).map(([k, d]) => (
          <div key={k} className={k === 'angle' ? 'x-angle' : undefined}>
            <Slider label={d.label} value={settings[k]} min={d.min} max={d.max} step={d.step} onChange={(v) => onSettings({ [k]: v })} format={k === 'angle' ? (v) => `${v.toFixed(2)}°` : undefined} />
            {k === 'angle' ? (
              <button type="button" className="x-tool" disabled={Math.abs(settings.angle - GOLDEN_DEG) < 1e-9} onClick={() => onSettings({ angle: GOLDEN_DEG })} title="137.508°: every seed the same room, no spokes">
                Golden
              </button>
            ) : null}
          </div>
        ))}
      </Section>

      {show !== 'stamps' ? (
        <Section title="Envelopes">
          <div className="x-env-types" role="radiogroup">
            {ENVELOPE_TYPES.map((t) => (
              <button key={t.key} type="button" role="radio" aria-checked={t.key === envelopes} className={t.key === envelopes ? 'on' : ''} onClick={() => onEnvelopes(t.key)}>
                {t.swatch ? (
                  <i className="x-env-dot" style={{ background: t.swatch }} />
                ) : (
                  <i className="x-env-dots" aria-hidden="true">
                    {TYPE_SWATCHES.slice(t.key === 'category' ? 0 : 2, t.key === 'category' ? 3 : 5).map((c) => (
                      <b key={c} style={{ background: c }} />
                    ))}
                  </i>
                )}
                <span>{t.key === 'mixed' ? 'As the shelf deals them' : t.label}</span>
              </button>
            ))}
          </div>
          {show === 'mixed' ? <Slider label="Loose stamps" value={look.mixStamp} min={0.3} max={0.9} step={0.01} onChange={(v) => onLook({ mixStamp: v })} format={(v) => `${Math.round(v * 100)}%`} /> : null}
        </Section>
      ) : null}

      {kind === 'masonry' ? null : (
      <Section title="Lens">
        <Toggle label="The one in focus biggest, the rest shrinking away" value={look.lens} onChange={(v) => onLook({ lens: v })} />
        <Slider label="Focus size" value={look.focus} min={0.6} max={1.6} step={0.01} onChange={(v) => onLook({ focus: v })} format={(v) => `${Math.round(v * 100)}%`} />
        {look.lens ? (
          <>
            <Slider label="Falloff" value={look.falloff} min={0.4} max={3} step={0.01} onChange={(v) => onLook({ falloff: v })} />
            <Slider label="Smallest" value={look.smallest} min={0.1} max={1} step={0.01} onChange={(v) => onLook({ smallest: v })} format={(v) => `${Math.round(v * 100)}%`} />
            <Slider label="Corners" value={look.corners} min={0} max={0.85} step={0.01} onChange={(v) => onLook({ corners: v })} format={(v) => `${Math.round(v * 100)}%`} />
          </>
        ) : null}
        <p className="x-note">The one in focus keeps most of its size as you zoom out, and the rest make room round it.</p>
      </Section>
      )}

      {kind === 'grid' || kind === 'masonry' ? null : (
      <Section title="Turn">
        <Segmented
          options={[
            ['upright', 'Upright'],
            ['outward', 'Outward'],
            ['along', 'Along'],
            ['tossed', 'Tossed'],
          ]}
          value={look.turn}
          onChange={(v) => onLook({ turn: v })}
        />
        {look.turn === 'tossed' ? <Slider label="How far" value={look.toss} min={4} max={90} step={1} onChange={(v) => onLook({ toss: v })} format={(v) => `±${Math.round(v)}°`} /> : null}
        <p className="x-note">{look.turn === 'along' && kind === 'sunflower' ? 'Along the flower’s spiral arms (the 13s, 21s and 34s).' : 'Each rights itself as it grows into the middle, and turns back as it leaves.'}</p>
      </Section>
      )}

      <Section title="Motion">
        <Toggle label="Land on a stamp" value={look.snap} onChange={(v) => onLook({ snap: v })} />
        {kind === 'grid' || kind === 'masonry' ? null : <Toggle label="Lean with the speed" value={look.lean} onChange={(v) => onLook({ lean: v })} />}
        {look.lean && kind !== 'grid' && kind !== 'masonry' ? <Slider label="Lean" value={look.leanMax} min={4} max={28} step={1} onChange={(v) => onLook({ leanMax: v })} format={(v) => `${Math.round(v)}°`} /> : null}
      </Section>
    </aside>
  )
}
