// The right of the lab: one section per aspect of the asset, each with a lock (suggestions and
// template switches keep it) and From… (take it from a saved variant). An aspect lists its
// controls (below), or draws its own with render({ design, update }).
import { Choices, Field, Row, Section, Segmented, Slider, Swatches, Toggle } from '../explorer/controls.jsx'

// controls: [{ type, key, label, ... }]
//   segmented { options: [[value, label]] }   choices { options, columns }
//   slider { min, max, step, format? }        swatches { inks: { name: hex } }
//   text { placeholder? }                     toggle
function Control({ c, design, update }) {
  const v = design[c.key] ?? c.default
  const set = (x) => update({ [c.key]: x })
  switch (c.type) {
    case 'segmented':
      return (
        <Row label={c.label}>
          <Segmented options={c.options} value={v} onChange={set} small={c.small} />
        </Row>
      )
    case 'choices':
      return (
        <Row label={c.label}>
          <Choices options={c.options} value={v} onChange={set} columns={c.columns} />
        </Row>
      )
    case 'slider':
      return <Slider label={c.label} value={v ?? c.min} min={c.min} max={c.max} step={c.step} format={c.format} onChange={set} />
    case 'swatches':
      return <Swatches label={c.label} value={v || '#000000'} inks={c.inks} onChange={set} />
    case 'text':
      return <Field label={c.label} value={v} placeholder={c.placeholder} onChange={set} />
    case 'toggle':
      return <Toggle label={c.label} value={v} onChange={set} />
    default:
      return null
  }
}

export default function Panel({ aspects, design, locks, onLock, from, onFrom, update }) {
  return (
    <aside className="x-panel">
      {aspects.map((a) => (
        <Section key={a.key} title={a.label} locked={a.lock === false ? undefined : !!locks[a.key]} onLock={a.lock === false ? undefined : () => onLock(a.key)} from={from} onFrom={from.length ? (id) => onFrom(a.key, id) : undefined}>
          {a.render ? a.render({ design, update }) : (a.controls || []).map((c) => <Control key={c.key} c={c} design={design} update={update} />)}
        </Section>
      ))}
    </aside>
  )
}
