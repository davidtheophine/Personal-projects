// Suggested variants of the asset in the middle, in a row under it. Click one to try it; More makes
// a fresh row around whatever's in the middle now.
export default function Suggestions({ items, active, fresh, Thumb, onPick, onMore, note }) {
  return (
    <div className="x-suggest">
      <header>
        <h4>Suggestions</h4>
        {note ? <span className="x-muted">{note}</span> : null}
        <button type="button" className="x-button" onClick={onMore} title="A fresh row of suggestions around the one in the middle (V)">
          More
        </button>
      </header>
      <div className="x-suggest-row">
        {items.map((it, i) => (
          <button key={it.id} type="button" className={[it.id === active ? 'on' : '', fresh ? 'fresh' : ''].join(' ')} style={fresh ? { animationDelay: `${i * 30}ms` } : undefined} onClick={() => onPick(it.id)} title="Try this one">
            <Thumb item={it} />
          </button>
        ))}
      </div>
    </div>
  )
}
