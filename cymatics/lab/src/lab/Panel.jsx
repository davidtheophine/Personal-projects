// The controls: one folder per aspect of the asset, each with a lock (suggestions and template
// switches keep it) and From… (take it from a saved variant). An aspect lists its controls (below),
// or draws its own with render({ design, update }); summary(design) is a few words for its title,
// so the whole chain reads at a glance with the folders shut.
import { FromMenu, LockIcon, Swatches, Field } from '../explorer/controls.jsx'
import { Dial, Folder, Pick, Seg, Switch } from '../explorer/dials.jsx'

// controls: [{ type, key, label, ... }]
//   segmented { options: [[value, label]] }   choices { options }
//   slider { min, max, step, format?, log? }  swatches { inks: { name: hex } }
//   text { placeholder? }                     toggle
function Control({ c, design, update }) {
  const v = design[c.key] ?? c.default
  const set = (x) => update({ [c.key]: x })
  switch (c.type) {
    case 'segmented':
      return <Seg id={c.key} label={c.label} value={v} options={c.options} onChange={set} />
    case 'choices':
      return c.options.length <= 3 ? <Seg id={c.key} label={c.label} value={v} options={c.options} onChange={set} /> : <Pick id={c.key} label={c.label} value={v} options={c.options} onChange={set} />
    case 'slider':
      return <Dial id={c.key} label={c.label} value={v ?? c.min} min={c.min} max={c.max} step={c.step} log={c.log} format={c.format} onChange={set} />
    case 'swatches':
      return <Swatches label={c.label} value={v || '#000000'} inks={c.inks} onChange={set} />
    case 'text':
      return <Field label={c.label} value={v} placeholder={c.placeholder} onChange={set} />
    case 'toggle':
      return <Switch id={c.key} label={c.label} value={v} onChange={set} />
    default:
      return null
  }
}

export default function Panel({ aspects, design, locks, onLock, from, onFrom, update, folders = {}, onFolder, keepBy = 'suggestions and templates' }) {
  return (
    <div className="x-panel">
      {aspects.map((a) => {
        const open = folders[a.key] ?? a.open !== false
        const locked = a.lock === false ? undefined : !!locks[a.key]
        return (
          <Folder
            key={a.key}
            title={a.label}
            summary={a.summary ? a.summary(design) : null}
            open={open}
            onToggle={() => onFolder?.(a.key, open)}
            locked={locked}
            tools={
              <>
                {from.length ? <FromMenu options={from} onPick={(id) => onFrom(a.key, id)} /> : null}
                {a.lock === false ? null : (
                  <button type="button" className={locked ? 'x-lock on' : 'x-lock'} onClick={() => onLock(a.key)} title={locked ? `Locked: ${keepBy} keep it` : `Lock it: ${keepBy} keep it`} aria-pressed={!!locked}>
                    <LockIcon locked={locked} />
                  </button>
                )}
              </>
            }
          >
            {a.render ? a.render({ design, update }) : (a.controls || []).map((c) => <Control key={c.key} c={c} design={design} update={update} />)}
          </Folder>
        )
      })}
    </div>
  )
}
