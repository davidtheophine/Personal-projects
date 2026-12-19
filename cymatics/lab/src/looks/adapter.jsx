// The Look Lab on the exploration-lab shell: how a figure is shown, grain by grain. Its aspects are
// what a particle is (Particles), how its colour follows where it lies (Colour), how it catches
// the light (Shine), and what it lies on (Picture). It plays the pattern open in the Pattern Rig.
// Every control is explained on hover (explain.js); every folder's title says what it's set to.
import { Dial, Note, Seg, nice, useExplain } from '../explorer/dials.jsx'
import { COLOUR_BY, FORMS, GROUNDS, LIGHTS, PALETTES, PLACES, STARS, TEMPLATES, nameOf, normalize } from './design.js'
import { EXPLAIN } from './explain.js'
import LookStage from './LookStage.jsx'
import { useLookThumb } from './thumbs.js'

const pct = (v) => `${Math.round(v * 100)}%`
const px = (v) => `${v < 10 ? v.toFixed(1) : Math.round(v)} px`
const label = (list, v) => list.find((x) => x[0] === v)?.[1] ?? v
const cls = (...xs) => xs.filter(Boolean).join(' ')

// --- Particles: what a grain is drawn as ------------------------------------------------------------

function ParticlesUnit({ design: d, update }) {
  const salt = d.form === 'salt'
  const paint = d.form === 'dot' || d.form === 'bead'
  const lattice = paint && d.place !== 'grains'
  return (
    <>
      <Seg id="form" label="Grain" value={d.form} options={FORMS} onChange={(v) => update({ form: v })} />
      {salt ? <Note>The Pattern Rig’s own photograph of the salt, lit on its steel plate, to compare with the looks drawn grain by grain.</Note> : null}
      {paint ? <Seg id="place" label="Where" value={d.place} options={PLACES} onChange={(v) => update({ place: v })} /> : null}
      {salt ? null : <Dial id="size" label="Size" value={d.size} min={0.5} max={12} step={0.1} format={px} onChange={(v) => update({ size: v })} />}
      {lattice ? <Dial id="spacing" label="Dot spacing" value={d.spacing} min={4} max={24} step={0.5} format={px} onChange={(v) => update({ spacing: v })} /> : null}
      {paint && !lattice ? (
        <Dial id="drawn" label="Grains drawn" value={d.drawn} min={1} max={256} log step={(v) => (v < 12 ? Math.round(v) : nice(v))} format={(v) => (v <= 1 ? 'every one' : `1 in ${Math.round(v)}`)} onChange={(v) => update({ drawn: v })} />
      ) : null}
      {d.form === 'spark' ? (
        <>
          <Dial id="vary" label="Sparkle" value={d.vary} min={0} max={1} step={0.05} format={(v) => (v ? pct(v) : 'even')} onChange={(v) => update({ vary: v })} />
          <Dial id="smear" label="Streaks" value={d.smear} min={0} max={6} step={0.1} format={(v) => (v ? `${v.toFixed(1)}×` : 'round')} onChange={(v) => update({ smear: v })} />
        </>
      ) : null}
      {salt ? null : (
        <>
          <Dial id="moving" label="Moving grains" value={d.moving} min={0.1} max={1} step={0.05} mark={1} format={(v) => (v >= 0.995 ? 'full' : pct(v))} onChange={(v) => update({ moving: v })} />
          <Seg
            id="edge"
            label="Edge"
            value={d.edge}
            options={[
              ['dissolve', 'Dissolve'],
              ['plate', 'Plate'],
            ]}
            onChange={(v) => update({ edge: v })}
          />
        </>
      )}
    </>
  )
}

// --- Colour: where a grain lies sets its colour --------------------------------------------------------

function Palettes({ value, onChange }) {
  const [on, line] = useExplain('palette')
  return (
    <div className="dk-item" {...on}>
      <div className="dk-row look-palrow">
        <span className="dk-label">Palette</span>
        <div className="look-chips" role="radiogroup" aria-label="Palette">
          {Object.entries(PALETTES).map(([k, p]) => (
            <button key={k} type="button" role="radio" aria-checked={value === k} aria-label={p.label} title={p.label} className={value === k ? 'on' : ''} onClick={() => value !== k && onChange(k)}>
              {p.swatches.map((c, i) => (
                <i key={i} style={{ background: c }} />
              ))}
            </button>
          ))}
        </div>
      </div>
      <p className="look-palname">{PALETTES[value]?.label}</p>
      {line ? <p className="dk-line">{line}</p> : null}
    </div>
  )
}

function ColourUnit({ design: d, update }) {
  if (d.form === 'salt') return <Note>The salt’s own colour, from the Pattern Rig (salt or sand).</Note>
  const accents = (PALETTES[d.palette]?.accents || []).length > 0
  return (
    <>
      <Seg id="colourBy" label="By" value={d.colourBy} options={COLOUR_BY} onChange={(v) => update({ colourBy: v })} />
      <Palettes value={d.palette} onChange={(v) => update({ palette: v })} />
      {d.colourBy === 'plates' ? null : <Dial id="bands" label="Bands" value={d.bands} min={1} max={8} step={1} format={(v) => (v > 1 ? `${v}` : 'once')} onChange={(v) => update({ bands: v })} />}
      <Dial id="mix" label="Mix" value={d.mix} min={0} max={1} step={0.05} format={(v) => (v ? pct(v) : 'none')} onChange={(v) => update({ mix: v })} />
      {accents ? <Dial id="accents" label="Accents" value={d.accents} min={0} max={0.1} step={0.005} format={(v) => (v ? `${(v * 100).toFixed(1)}%` : 'none')} onChange={(v) => update({ accents: v })} /> : null}
      <Dial id="loose" label="Loose salt" value={d.loose} min={0} max={1} step={0.02} format={(v) => (v ? pct(v) : 'hidden')} onChange={(v) => update({ loose: v })} />
    </>
  )
}

// --- Shine: the glints ----------------------------------------------------------------------------------

function ShineUnit({ design: d, update }) {
  if (d.form === 'salt') return <Note>The salt’s own glints, under the Pattern Rig’s light.</Note>
  const on = d.shine > 0
  // sparks are light themselves: their rays and rainbow stay with no glints
  const stars = on || d.form === 'spark'
  return (
    <>
      <Dial id="shine" label="Glints" value={d.shine} min={0} max={1} step={0.05} format={(v) => (v ? pct(v) : 'none')} onChange={(v) => update({ shine: v })} />
      {on ? <Seg id="light" label="Light" value={d.light} options={LIGHTS} onChange={(v) => update({ light: v })} /> : null}
      {stars ? (
        <>
          <Seg id="star" label="Stars" value={d.star} options={STARS} onChange={(v) => update({ star: v })} />
          {d.star !== 'none' ? <Dial id="starLen" label="Star length" value={d.starLen} min={4} max={160} log step={nice} format={px} onChange={(v) => update({ starLen: v })} /> : null}
          <Dial id="prism" label="Rainbow" value={d.prism} min={0} max={1} step={0.05} format={(v) => (v ? pct(v) : 'white')} onChange={(v) => update({ prism: v })} />
        </>
      ) : null}
    </>
  )
}

// --- Picture: the ground, the brightness -------------------------------------------------------------------

function PictureUnit({ design: d, update }) {
  return (
    <>
      <Seg
        id="ground"
        value={d.ground}
        options={Object.entries(GROUNDS).map(([k, g]) => [
          k,
          <span key={k} className="look-ground">
            <i style={{ background: g.hex }} />
            {g.label}
          </span>,
        ])}
        onChange={(v) => update({ ground: v })}
      />
      <Dial id="ev" label="Brightness" value={d.ev} min={-2} max={2} step={0.25} mark={0} format={(v) => (v ? `${v > 0 ? '+' : '−'}${Math.abs(v)} EV` : '0 EV')} onChange={(v) => update({ ev: v })} />
    </>
  )
}

// --- the folders' titles ---------------------------------------------------------------------------------

const summaries = {
  particles: (d) => {
    if (d.form === 'salt') return 'the rig’s photograph'
    const form = d.form === 'dot' && d.place === 'painted' ? 'painted dots' : d.form === 'dot' && d.place === 'rings' ? 'dots in rings' : label(FORMS, d.form).toLowerCase()
    return [form, d.form !== 'spark' && d.place === 'grains' && d.drawn > 1 ? `1 in ${Math.round(d.drawn)}` : null, d.form === 'spark' && d.smear > 0 ? 'streaked' : null, d.edge === 'dissolve' ? 'dissolving' : null].filter(Boolean).join(' · ')
  },
  colour: (d) => (d.form === 'salt' ? 'its own' : [PALETTES[d.palette]?.label, `by ${label(COLOUR_BY, d.colourBy).toLowerCase()}`, d.bands > 1 && d.colourBy !== 'plates' ? `${d.bands} bands` : null, d.accents > 0 ? 'accents' : null].filter(Boolean).join(' · ')),
  shine: (d) => {
    if (d.form === 'salt') return 'its own'
    const stars = d.shine > 0 || d.form === 'spark'
    const star = stars && d.star !== 'none' ? label(STARS, d.star).toLowerCase() : null
    return [d.shine > 0 ? label(LIGHTS, d.light).toLowerCase() : 'no glints', star, stars && d.prism > 0 ? 'rainbow' : null].filter(Boolean).join(' · ')
  },
  picture: (d) => [GROUNDS[d.ground]?.label, d.ev ? `${d.ev > 0 ? '+' : '−'}${Math.abs(d.ev)} EV` : null].filter(Boolean).join(' · '),
}

function Thumb({ design }) {
  const url = useLookThumb(design)
  return url ? <img src={url} width={88} height={88} alt="" draggable={false} /> : <div className={cls('x-thumb-wait', 'look-thumb-wait')} />
}

export default {
  name: 'Look Lab',
  noun: 'look',
  siblings: [
    ['rig.html', 'Patterns'],
    ['index.html', 'Looks'],
    ['wall.html', 'Wall'],
    ['gallery.html', 'Gallery'],
    ['writer.html', 'Writer'],
  ],
  siblingLabel: 'Looks',
  fullBleed: true,
  suggestions: false,
  briefHint: 'The look you’re after: the light, the colour, the detail',
  explain: EXPLAIN,
  aspects: [
    { key: 'particles', label: 'Particles', fields: ['form', 'place', 'size', 'drawn', 'spacing', 'vary', 'smear', 'moving', 'edge'], summary: summaries.particles, render: (p) => <ParticlesUnit {...p} /> },
    { key: 'colour', label: 'Colour', fields: ['colourBy', 'palette', 'bands', 'mix', 'accents', 'loose'], summary: summaries.colour, render: (p) => <ColourUnit {...p} /> },
    { key: 'shine', label: 'Shine', fields: ['shine', 'light', 'star', 'starLen', 'prism'], summary: summaries.shine, render: (p) => <ShineUnit {...p} /> },
    { key: 'picture', label: 'Picture', fields: ['ground', 'ev'], summary: summaries.picture, render: (p) => <PictureUnit {...p} /> },
  ],
  templates: () => TEMPLATES,
  templateKeyOf: (d) => d.kind,
  normalize,
  nameOf,
  Thumb,
  Stage: LookStage,
}
