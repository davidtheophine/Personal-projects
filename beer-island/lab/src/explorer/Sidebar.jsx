// An exploration's sidebar (the left of the template: sidebar · the asset · its controls): where to
// start — the templates — and what's been saved, a tab each. Click one to work on it in the middle.
// A saved one can be renamed (double-click its name) and, on hover, unsaved: the one thing on it.
import { useEffect, useRef, useState } from 'react'

function Name({ item, onRename }) {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(item.name)
  if (!editing || !onRename)
    return (
      <span
        className="x-item-name"
        title={onRename ? `${item.name} — double-click to rename` : item.name}
        onDoubleClick={(e) => {
          if (!onRename) return
          e.stopPropagation()
          setText(item.name)
          setEditing(true)
        }}
      >
        {item.name}
      </span>
    )
  const done = () => {
    setEditing(false)
    if (text.trim() && text.trim() !== item.name) onRename(item.id, text.trim())
  }
  return (
    <input
      type="text"
      className="x-item-rename"
      autoFocus
      value={text}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        // keep keys inside the rename box: Enter here must not also pick the saved item
        e.stopPropagation()
        if (e.key === 'Enter') done()
        if (e.key === 'Escape') setEditing(false)
      }}
    />
  )
}

function Item({ item, selected, Thumb, onPick, onRename, remove }) {
  return (
    <div
      data-id={item.id}
      className={selected ? 'x-item on' : 'x-item'}
      onClick={() => onPick(item.id)}
      onKeyDown={(e) => e.key === 'Enter' && onPick(item.id)}
      role="button"
      tabIndex={0}
      aria-current={selected ? 'true' : undefined}
    >
      <div className="x-item-thumb">
        <Thumb item={item} />
      </div>
      <Name item={item} onRename={onRename} />
      {remove ? (
        <div className="x-item-tools" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="x-tool" title={remove.title} aria-label={`${remove.label} ${item.name}`} onClick={() => remove.onClick(item.id)}>
            {remove.label}
          </button>
        </div>
      ) : null}
    </div>
  )
}

/**
 * tabs: [{ key, label, icon?, count?, items: [{ id, name }], selected, empty, header?, onRename?, remove?: { label, title, onClick(id) } }]
 * (header: anything above the tab's grid, such as a box to add more to it)
 */
export default function Sidebar({ tabs, tab, onTab, Thumb, onPick }) {
  const t = tabs.find((x) => x.key === tab) || tabs[0]
  const scroller = useRef(null)
  // the one you're on stays in view
  useEffect(() => {
    const el = scroller.current && t.selected ? scroller.current.querySelector(`[data-id="${t.selected}"]`) : null
    if (el) el.scrollIntoView({ block: 'nearest' })
  }, [t.selected, tab])
  return (
    <aside className="x-side">
      <div className="x-side-tabs">
        <div className="x-segmented" role="tablist">
          {tabs.map((x) => (
            <button key={x.key} type="button" role="tab" aria-selected={x.key === t.key} className={x.key === t.key ? 'on' : ''} onClick={() => onTab(x.key)}>
              {x.icon}
              {x.label}
              {x.count !== undefined ? <span className="x-count">{x.count}</span> : null}
            </button>
          ))}
        </div>
      </div>
      <div className="x-side-scroll" ref={scroller}>
        {t.header || null}
        {t.items.length ? (
          <div className="x-grid">
            {t.items.map((it) => (
              <Item key={it.id} item={it} selected={it.id === t.selected} Thumb={Thumb} onPick={(id) => onPick(t.key, id)} onRename={t.onRename} remove={t.remove} />
            ))}
          </div>
        ) : (
          <div className="x-empty">{t.empty}</div>
        )}
      </div>
    </aside>
  )
}
