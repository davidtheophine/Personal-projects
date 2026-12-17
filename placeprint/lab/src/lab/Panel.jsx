// The controls: one folder per aspect of the asset, each with a lock (suggestions and template
// switches keep it) and From… (take it from a saved variant). An aspect lists its controls (below),
// or draws its own with render({ design, update, locked, lock }) (lock(true) locks the folder
// itself: Placeprint's Place, once a place is picked), using <Rows> for any list of controls;
// summary(design) is a few words for its title, so the whole chain reads at a glance with the
// folders shut. Every control is explained on hover by the adapter's explain table, under its id.
//
// Show, don't list: a choice is drawn as what it looks like whenever it can be (a strip of
// thumbnails of the asset with each option), and every option of a few is on screen at once; a
// list to open is the last resort, for many options that are only words. Resting the pointer on
// an option shows it on the stage, big, until the pointer leaves (a click keeps it). variants: true
// on an aspect puts a strip of the asset with that aspect taken from each curated look (and
// template) at the top of its folder ({ zoom, at }: its tiles as a close-up, for a texture).
import { Fragment, lazy, Suspense, useMemo } from 'react'
import { FromMenu, LockIcon } from '../explorer/controls.jsx'
import { Dial, Folder, Pick, Seg, Switch, Text } from '../explorer/dials.jsx'
import { Chips, Ruler, Spot, Steps, Strip, usePicker } from '../explorer/pickers.jsx'
import { Colour } from '../explorer/colour.jsx'

// DialKit's own controls, loaded the first time a lab shows one (../explorer/dialkit.jsx)
const Kit = lazy(() => import('../explorer/dialkit.jsx'))
const KIT = { image: 'var(--dk-row)', pad: '160px', motion: '260px' } // (their room while loading)

// controls: [{ type, key, label, when?, half?, ... }]
//   choices { options: [[value, label, note?]], show?, ... }: how it shows, unless show says:
//     live (or preview given) → a strip of thumbnails: live draws the asset with each option
//       (zoom: n for a close-up of the middle; tile(design, value): how a tile draws an option, when
//       that isn't just the design with this value, like a detail drawn larger; picking still sets
//       only the key);
//       preview(value, label) draws a tile itself (a face's sample, a palette); badge(value, label)
//       marks a tile's foot (a palette under a live tile); shuffle: true adds Another one. Tiles
//       take the asset's shape (aspect: to change it)
//     cells → a position grid: cells row by row (null where there's no option), cols, aspect (the
//       asset's), off (the value for none), names { value: label }, decor { index: node }
//     steps → ordered stops with a fill (format(value) for the head)
//     three or fewer → a segmented row · up to 12 → chips · more → a list to open (show: 'menu')
//   segmented { options }   slider { min, max, step, format?, log?, mark?, shortcut? }   ruler { min,
//   max, step, major, labelAt?, format? }   colour { inks?: { name: hex }, tone? } (color, swatches:
//   the same; its swatch opens DialKit's picker)   toggle { shortcut? }   toggles { items: [{ key,
//   label, default?, shortcut? }] } (a switch each)   text { placeholder? (or (design) => …) }
//   and DialKit's own: image { images: [[value, label, src?]], prepare?, maxSize? } · pad { x, y:
//   [default, min, max, step], labels?, aspect? } · motion (a spring or an ease, and Play)
//   shortcut (DialKit's): 'g' or { key, mode: 'fine' | 'normal' | 'coarse' }: hold G and scroll a
//   dial, press G for a switch; the lab's own keys (V A S C H Z) are taken
//   half: true on two rows in a row sets them side by side (two short dials)
export function Control({ c, id = c.key, design, update }) {
  if (c.when && !c.when(design)) return null
  const v = design[c.key] ?? c.default
  const set = (x) => update({ [c.key]: x })
  if (KIT[c.type])
    return (
      <Suspense fallback={<div className="dk-item" style={{ height: KIT[c.type] }} />}>
        <Kit c={c} value={v} set={set} />
      </Suspense>
    )
  switch (c.type) {
    case 'segmented':
      return <Seg id={id} label={c.label} value={v} options={c.options} onChange={set} />
    case 'choices':
      return <Choice c={c} id={id} value={v} set={set} design={design} />
    case 'slider':
      return <Dial id={id} label={c.label} value={v ?? c.min} min={c.min} max={c.max} step={c.step} log={c.log} format={c.format} mark={c.mark} shortcut={c.shortcut} onChange={set} />
    case 'ruler':
      return <Ruler id={id} label={c.label} value={v ?? c.min} min={c.min} max={c.max} step={c.step} major={c.major} px={c.px} labelAt={c.labelAt} format={c.format} onChange={set} />
    case 'colour':
    case 'color':
    case 'swatches':
      return <Colour id={id} label={c.label} value={v || '#000000'} inks={c.inks || {}} tone={c.tone !== false} onChange={set} />
    case 'toggles':
      // a switch each, as DialKit's (ids: the items' keys, under the row's prefix)
      return c.items.map((t) => {
        const tv = design[t.key] ?? t.default
        return <Switch key={t.key} id={id.includes('.') ? `${id.split('.')[0]}.${t.key}` : t.key} label={t.label} value={tv !== false && tv !== undefined} shortcut={t.shortcut} onChange={(x) => update({ [t.key]: x })} />
      })
    case 'text':
      return <Text id={id} label={c.label} value={v} placeholder={typeof c.placeholder === 'function' ? c.placeholder(design) : c.placeholder} onChange={set} />
    case 'toggle':
      return <Switch id={id} label={c.label} value={c.default === true ? v !== false : !!v} shortcut={c.shortcut} onChange={set} />
    default:
      return null
  }
}

/** how a choice shows (see the list above) */
export function showOf(c) {
  if (c.show) return c.show
  if (c.cells) return 'spot'
  if (c.preview) return 'strip'
  const n = c.options.length
  return n <= 3 ? 'segmented' : n <= 12 ? 'chips' : 'menu'
}
function Choice({ c, id, value, set, design }) {
  const show = showOf(c)
  const make = c.tile || ((d, x) => ({ ...d, [c.key]: x }))
  // the stage shows an option as picking it would (not as its tile draws it)
  const P = usePicker()
  const onPeek = P && P.peek ? (x) => P.peek(x === null || x === undefined ? null : { ...design, [c.key]: x }) : undefined
  if (show === 'live' || show === 'strip')
    return <Strip id={id} label={c.label} value={value} options={c.options} onChange={set} onPeek={onPeek} live={show === 'live'} design={design} make={make} zoom={c.zoom} at={c.at} preview={c.preview} badge={c.badge} aspect={c.aspect} shuffle={c.shuffle} />
  if (show === 'spot') {
    const names = c.names || Object.fromEntries(c.options.map(([v, l]) => [v, l]))
    return <Spot id={id} label={c.label} value={value} cells={c.cells} cols={c.cols} aspect={c.aspect} off={c.off ?? null} offLabel={c.off != null ? names[c.off] : undefined} names={names} decor={c.decor} onChange={set} onPeek={onPeek} />
  }
  if (show === 'steps') return <Steps id={id} label={c.label} value={value} options={c.options} format={c.format} live={c.live !== false} onChange={set} />
  if (show === 'segmented') return <Seg id={id} label={c.label} value={value} options={c.options} onChange={set} />
  if (show === 'chips') return <Chips id={id} label={c.label} value={value} options={c.options} onChange={set} onPeek={onPeek} />
  return <Pick id={id} label={c.label} value={value} options={c.options} onChange={set} />
}

/**
 * A list of controls as rows. prefix: ids become `${prefix}.${key}` (where a key means something
 * different on each treatment); own(c, id): the adapter's own element for a row, or nothing for
 * the usual one. Two rows in a row with half: true sit side by side.
 */
export function Rows({ list, design, update, prefix, own }) {
  const shown = list.filter((c) => !c.when || c.when(design))
  const idOf = (c) => (prefix ? `${prefix}.${c.key}` : c.key)
  const one = (c) => (own && own(c, idOf(c))) || <Control key={idOf(c)} c={c} id={idOf(c)} design={design} update={update} />
  const out = []
  for (let i = 0; i < shown.length; i++) {
    const c = shown[i]
    const next = shown[i + 1]
    if (c.half && next && next.half) {
      out.push(
        <div className="dk-pair" key={`${idOf(c)}+${idOf(next)}`}>
          {one(c)}
          {one(next)}
        </div>,
      )
      i++
    } else out.push(<Fragment key={idOf(c)}>{one(c)}</Fragment>)
  }
  return out
}

// --- an aspect's variants: the asset with this aspect as each curated look (or template) has it -----
const proj = (d, a) => Object.fromEntries(a.fields.filter((f) => d && d[f] !== undefined).map((f) => [f, d[f]]))
const jsonOf = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]))
function Variants({ a, design, update, sources }) {
  const P = usePicker()
  const opts = typeof a.variants === 'object' ? a.variants : {}
  const list = useMemo(() => {
    const seen = new Map()
    for (const s of sources) {
      const p = proj(s, a)
      if (!Object.keys(p).length) continue
      const k = jsonOf(p)
      if (!seen.has(k)) seen.set(k, { key: k, name: s.name || s.label || `Look ${seen.size + 1}`, patch: p })
    }
    return [...seen.values()].slice(0, 18)
  }, [sources, a])
  if (list.length < 2) return null
  const byKey = new Map(list.map((x) => [x.key, x]))
  const current = list.find((x) => Object.entries(x.patch).every(([f, val]) => JSON.stringify(design[f]) === JSON.stringify(val)))
  return (
    <Strip
      id={`${a.key}.variants`}
      label="Looks"
      value={current ? current.key : null}
      options={list.map((x) => [x.key, a.summary ? a.summary({ ...design, ...x.patch }) : x.name])}
      onChange={(k) => update(byKey.get(k).patch)}
      onPeek={P && P.peek ? (k) => P.peek(k === null ? null : { ...design, ...byKey.get(k).patch }) : undefined}
      live
      design={design}
      make={(d, k) => ({ ...d, ...byKey.get(k).patch })}
      zoom={opts.zoom}
      at={opts.at}
      shuffle
    />
  )
}

// Reset (DialKit 3's): hover a folder for it; it sets the folder back to its template's, and shows
// only where the folder differs from it
function ResetIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 3v5h5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function Panel({ aspects, design, locks, onLock, from, onFrom, update, folders = {}, onFolder, keepBy = 'suggestions and templates', sources = [], onReset, canReset }) {
  return (
    <div className="x-panel">
      {aspects.map((a) => {
        // when(design): the folder shows only then, as a control's own when (Placeprint's Light, which
        // the View, lit by its own sky, has none of)
        if (a.when && !a.when(design)) return null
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
                {onReset && canReset && canReset(a) ? (
                  <button type="button" className="x-reset" onClick={() => onReset(a.key)} title={`Reset: ${a.label.toLowerCase()} as the template has it`} aria-label={`Reset ${a.label}`}>
                    <ResetIcon />
                  </button>
                ) : null}
                {from.length ? <FromMenu options={from} onPick={(id) => onFrom(a.key, id)} /> : null}
                {a.lock === false ? null : (
                  <button type="button" className={locked ? 'x-lock on' : 'x-lock'} onClick={() => onLock(a.key)} title={locked ? `Locked: ${keepBy} keep it` : `Lock it: ${keepBy} keep it`} aria-pressed={!!locked}>
                    <LockIcon locked={locked} />
                  </button>
                )}
              </>
            }
          >
            {a.variants && open ? <Variants a={a} design={design} update={update} sources={sources} /> : null}
            {a.render ? a.render({ design, update, locked: !!locked, lock: (on) => onLock(a.key, on) }) : <Rows list={a.controls || []} design={design} update={update} />}
          </Folder>
        )
      })}
    </div>
  )
}
