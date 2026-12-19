// The exploration lab: Templates | Saved down the left, the asset big in the middle with its name,
// Save and a row of suggestions under it, and one section per aspect down the right.
//
// Everything in this file is the same for every asset. What the asset is (its aspects, templates,
// looks, and how it's drawn) is the adapter's: src/asset/adapter.jsx.
//
// The saved file is David's: Claude reads it when he says "use the saved ones". The inbox is
// Claude's: the lab only reads it, and shows a new batch as the suggestions row, "from Claude".
// (The files and their formats: ../../vite-lab-files.js.)
//
// Rules from building the first of these (the Stamp Lab), all kept here:
// - One gallery only: the sidebar's templates are the picker; nothing repeats them.
// - No "keep" step: suggestions come and go; Save is the only commitment.
// - One control per thing on hover (a saved one: Unsave).
// - Shortcuts never fire while typing. New arrivals scroll into view. Everything is undoable.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from '../explorer/Sidebar.jsx'
import Suggestions from '../explorer/Suggestions.jsx'
import { SaveMark, Segmented } from '../explorer/controls.jsx'
import Panel from './Panel.jsx'
import { READONLY, ROUTES, SCRATCH, getJSON, post } from './files.js'
import { useHistory } from './history.js'
import { aspectOf, keyOf, newId, suggestFromLooks, uniqueName, withAspect } from './vary.js'

const SUGGEST = 8 // suggestions in a row
const VERSION = 1 // of the lab's state file
const GROUNDS = [
  ['#0b0b0c', 'Dark'],
  ['#2a2a2d', 'Grey'],
  ['#e9e8e4', 'Light'],
]
const asSuggestions = (designs) => designs.map((design) => ({ id: newId('g'), design }))
const isTyping = (t) => !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'color', 'button'].includes(t.type)))

export default function Lab({ adapter: A }) {
  const templates = useMemo(() => A.templates(), [A])
  const views = A.views || [['alone', 'Alone']]
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(null)
  const [doc, { commit, undo, redo, reset, counts }] = useHistory({ current: {}, suggestions: [], note: '', saved: [] })
  const [tab, setTab] = useState('templates')
  const [locks, setLocks] = useState({})
  const [view, setView] = useState(views[0][0])
  const [ground, setGround] = useState(GROUNDS[0][0])
  const [status, setStatus] = useState('')
  const [fresh, setFresh] = useState(false)
  const freshTimer = useRef(0)
  const loaded = useRef(false)
  const imported = useRef([]) // the inbox's batches already shown
  const savedSent = useRef('') // what's saved, as last read or written

  const suggest = useCallback(
    (design, lockSet, saved) => (A.suggest ? A.suggest(design, { locks: lockSet, n: SUGGEST, saved }) : suggestFromLooks(design, { aspects: A.aspects, looks: A.looks || [], locks: lockSet, saved, n: SUGGEST })),
    [A],
  )
  const designsOf = (batch) => (batch.designs || (batch.items || []).map((it) => it && it.design)).filter((d) => d && typeof d === 'object').map((d) => (A.normalize ? A.normalize(d) : d))
  const arrived = () => {
    setFresh(true)
    clearTimeout(freshTimer.current)
    freshTimer.current = setTimeout(() => setFresh(false), 700)
    const row = document.querySelector('.x-suggest-row')
    if (row) row.scrollLeft = 0
  }

  // --- loading: where the lab was, what's saved, and anything Claude left in the inbox ---
  useEffect(() => {
    Promise.all([A.ready ? A.ready() : null, getJSON(ROUTES.state), getJSON(ROUTES.saved), getJSON(ROUTES.inbox)])
      .then(([, ui, file, box]) => {
        const saved = (Array.isArray(file.items) ? file.items : []).map((s) => ({ id: s.id, name: s.name, named: !!s.named, savedAt: s.savedAt, design: A.normalize ? A.normalize(s.design) : s.design }))
        let current = ui.current && Object.keys(ui.current).length ? (A.normalize ? A.normalize(ui.current) : ui.current) : templates[0].design
        let suggestions = Array.isArray(ui.suggestions) && ui.suggestions.length ? ui.suggestions : null
        let note = suggestions ? ui.note || '' : ''
        imported.current = Array.isArray(ui.imported) ? ui.imported : []
        if (!suggestions) suggestions = asSuggestions(suggest(current, ui.locks || {}, saved))
        const waiting = (box.batches || []).filter((b) => b && b.id && !imported.current.includes(b.id))
        if (waiting.length) {
          const b = waiting.at(-1)
          const designs = designsOf(b)
          if (designs.length) {
            suggestions = asSuggestions(designs)
            note = `from Claude${b.title ? ` — ${b.title}` : ''}`
          }
          imported.current = [...imported.current, ...waiting.map((x) => x.id)]
        }
        savedSent.current = JSON.stringify(saved)
        reset({ current, suggestions, note, saved })
        if (ui.locks) setLocks(ui.locks)
        if (ui.tab) setTab(ui.tab)
        if (ui.view && views.some(([v]) => v === ui.view)) setView(ui.view)
        if (ui.ground) setGround(ui.ground)
        loaded.current = true
        setReady(true)
      })
      .catch((e) => setError(String(e && e.message ? e.message : e)))
  }, [A])

  // --- keeping it: the lab's state a moment after anything changes; what's saved straight away ---
  const stateTimer = useRef(0)
  useEffect(() => {
    if (!loaded.current) return
    clearTimeout(stateTimer.current)
    const state = { version: VERSION, current: doc.current, suggestions: doc.suggestions, note: doc.note, tab, locks, view, ground, imported: imported.current }
    stateTimer.current = setTimeout(() => post(ROUTES.state, state).catch(() => setStatus('Couldn’t write the lab’s state — is the dev server running?')), 450)
  }, [doc, tab, locks, view, ground])
  const savedTimer = useRef(0)
  useEffect(() => {
    if (!loaded.current) return
    const items = doc.saved.map((s) => ({ id: s.id, name: s.name, named: s.named, savedAt: s.savedAt, design: s.design }))
    const json = JSON.stringify(items)
    if (json === savedSent.current) return
    clearTimeout(savedTimer.current)
    savedTimer.current = setTimeout(() => {
      post(ROUTES.saved, { items })
        .then(() => (savedSent.current = json))
        .catch(() => setStatus('Couldn’t write what’s saved — is the dev server running?'))
    }, 150)
  }, [doc.saved])

  // --- the inbox: every 4 s and on coming back to the tab, a new batch becomes the suggestions ---
  useEffect(() => {
    if (!ready) return undefined
    const poll = () =>
      getJSON(ROUTES.inbox)
        .then((box) => {
          const waiting = (box.batches || []).filter((b) => b && b.id && !imported.current.includes(b.id))
          if (!waiting.length) return
          imported.current = [...imported.current, ...waiting.map((b) => b.id)]
          const b = waiting.at(-1)
          const designs = designsOf(b)
          if (!designs.length) return
          commit((d) => ({ ...d, suggestions: asSuggestions(designs), note: `from Claude${b.title ? ` — ${b.title}` : ''}` }), false)
          arrived()
          setStatus(`Claude made ${designs.length} suggestion${designs.length > 1 ? 's' : ''}${b.title ? `: ${b.title}` : ''}`)
        })
        .catch(() => {})
    const t = setInterval(poll, 4000)
    window.addEventListener('focus', poll)
    return () => {
      clearInterval(t)
      window.removeEventListener('focus', poll)
    }
  }, [ready, commit])

  const design = doc.current || {}
  const curKey = useMemo(() => keyOf(design), [design])
  const savedKeys = useMemo(() => doc.saved.map((s) => keyOf(s.design)), [doc.saved])
  const match = doc.saved[savedKeys.indexOf(curKey)] || null // the saved one in the middle, if it is one

  // --- what the controls do ---
  const startFrom = (d, note) => {
    const suggestions = asSuggestions(suggest(d, locks, doc.saved)) // (made here: an updater must stay pure)
    commit((x) => ({ ...x, current: d, suggestions, note }), false)
    arrived()
  }
  const update = (patch) => commit((d) => ({ ...d, current: { ...d.current, ...patch } }))
  const pickTemplate = (key) => {
    const t = templates.find((x) => x.key === key)
    if (!t) return
    let d = t.design
    for (const a of A.aspects) if (locks[a.key]) d = withAspect(d, a, aspectOf(design, a)) // what's locked comes along
    startFrom(d, t.label)
    setStatus('')
  }
  const pickSaved = (id) => {
    const s = doc.saved.find((x) => x.id === id)
    if (!s) return
    startFrom(s.design, `around “${s.name}”`)
    setStatus('')
  }
  const pickSuggestion = (id) => {
    const g = doc.suggestions.find((x) => x.id === id)
    if (g) commit((d) => ({ ...d, current: g.design }), false)
  }
  const more = () => {
    const designs = suggest(design, locks, doc.saved)
    if (!designs.length) {
      setStatus('Everything’s locked — unlock something for new suggestions')
      return
    }
    commit((d) => ({ ...d, suggestions: asSuggestions(designs), note: '' }), false)
    arrived()
    setStatus('')
  }
  const save = () => {
    if (match) {
      commit((d) => ({ ...d, saved: d.saved.filter((s) => s.id !== match.id) }), false)
      setStatus(`Unsaved “${match.name}” — ⌘Z to undo`)
      return
    }
    const name = uniqueName(A.nameOf(design), doc.saved)
    const entry = { id: newId('s'), name, named: false, savedAt: new Date().toISOString(), design }
    commit((d) => ({ ...d, saved: [entry, ...d.saved] }), false)
    setStatus(`Saved “${name}”`)
  }
  const unsave = (id) => {
    const s = doc.saved.find((x) => x.id === id)
    commit((d) => ({ ...d, saved: d.saved.filter((x) => x.id !== id) }), false)
    if (s) setStatus(`Unsaved “${s.name}” — ⌘Z to undo`)
  }
  const rename = (id, name) => commit((d) => ({ ...d, saved: d.saved.map((s) => (s.id === id ? { ...s, name, named: true } : s)) }), false)
  const takeAspect = (key, id) => {
    const s = doc.saved.find((x) => x.id === id)
    const a = A.aspects.find((x) => x.key === key)
    if (!s || !a) return
    commit((d) => ({ ...d, current: withAspect(d.current, a, aspectOf(s.design, a)) }), false)
    setStatus(`${a.label} from “${s.name}”`)
  }
  const toggleLock = (key) => setLocks((l) => ({ ...l, [key]: !l[key] }))
  const doUndo = () => undo() && setStatus('')
  const doRedo = () => redo() && setStatus('')

  // --- keys: V more, S save, ← → the suggestions, ↑ ↓ the sidebar, ⌘Z / ⇧⌘Z ---
  const keys = useRef({})
  keys.current = { more, save, doUndo, doRedo, pickSuggestion, pickTemplate, pickSaved, doc, curKey, tab, match, templates, design }
  useEffect(() => {
    const onKey = (e) => {
      const k = keys.current
      const typing = isTyping(e.target)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (typing) return
        e.preventDefault()
        if (e.shiftKey) k.doRedo()
        else k.doUndo()
        return
      }
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === 'v') k.more()
      else if (key === 's') k.save()
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const list = k.doc.suggestions
        if (!list.length) return
        const i = list.findIndex((g) => keyOf(g.design) === k.curKey)
        const j = i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + (e.key === 'ArrowRight' ? 1 : -1)))
        k.pickSuggestion(list[j].id)
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        const step = e.key === 'ArrowDown' ? 2 : -2 // two to a row
        if (k.tab === 'saved') {
          const list = k.doc.saved
          if (!list.length) return
          const i = k.match ? list.findIndex((s) => s.id === k.match.id) : -1
          k.pickSaved(list[i < 0 ? 0 : Math.min(list.length - 1, Math.max(0, i + step))].id)
        } else {
          const here = A.templateKeyOf(k.design)
          const i = k.templates.findIndex((x) => x.key === here)
          k.pickTemplate(k.templates[i < 0 ? 0 : Math.min(k.templates.length - 1, Math.max(0, i + step))].key)
        }
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [A])

  // (for the headless check: scripts/lab-check.mjs)
  const live = useRef({})
  live.current = { doc, locks, view, tab }
  useEffect(() => {
    window.__lab = { doc: () => live.current.doc, locks: () => live.current.locks, view: () => live.current.view, tab: () => live.current.tab }
  }, [])

  // a stable component: defined inline it was a new type every render, so every thumbnail remounted
  const Thumb = useMemo(() => function LabThumb({ item }) { return <A.Thumb design={item.design} /> }, [A])

  if (error) return <div className="x-boot">The lab couldn’t start: {error}</div>
  if (!ready) return <div className="x-boot">Setting up…</div>

  const fromOptions = doc.saved.filter((s) => !match || s.id !== match.id).map((s) => ({ id: s.id, name: s.name, preview: <A.Thumb design={s.design} /> }))
  const activeSuggestion = (doc.suggestions.find((g) => keyOf(g.design) === curKey) || {}).id
  const noun = A.noun || 'variant'

  return (
    <div className="x-shell">
      <header className="x-top">
        <div className="x-title">
          <h1>{A.name}</h1>
          <span>{`Pick a template · try its suggestions · lock what to keep · Save the ${noun}s you like`}</span>
        </div>
        <div className="x-top-actions">
          <span className="x-status" role="status">
            {SCRATCH ? 'Scratch · ' : ''}
            {READONLY ? 'Read-only · ' : ''}
            {status}
          </span>
          <button type="button" className="x-button" onClick={doUndo} disabled={!counts.undo} title="Undo (⌘Z) · Redo (⇧⌘Z)">
            Undo
          </button>
        </div>
      </header>

      <Sidebar
        tab={tab}
        onTab={setTab}
        Thumb={Thumb}
        onPick={(t, id) => (t === 'saved' ? pickSaved(id) : pickTemplate(id))}
        tabs={[
          {
            key: 'templates',
            label: 'Templates',
            items: templates.map((t) => ({ id: t.key, name: t.label, design: t.design })),
            selected: A.templateKeyOf(design),
            empty: 'No templates yet.',
          },
          {
            key: 'saved',
            label: 'Saved',
            icon: <SaveMark on />,
            count: doc.saved.length,
            items: doc.saved,
            selected: match ? match.id : null,
            onRename: rename,
            remove: { label: 'Unsave', title: 'Unsave it', onClick: unsave },
            empty: (
              <>
                <strong>Nothing saved yet</strong>
                {`Save the ${noun}s you like with the Save button under the ${noun} (S). They collect here: point Claude at them to use them, or to make more in their direction.`}
              </>
            ),
          },
        ]}
      />

      <main className="x-main">
        <div className="x-main-bar">
          <Segmented options={views} value={view} onChange={setView} />
          <div className="x-main-bar-right">
            <Segmented options={GROUNDS} value={ground} onChange={setGround} small />
          </div>
        </div>
        <div className="x-stage" style={{ background: ground }}>
          <div className="x-stage-art">
            <A.Stage design={design} view={view} ground={ground} />
          </div>
        </div>
        <div className="x-main-foot">
          <strong>{match ? match.name : A.nameOf(design)}</strong>
          <button type="button" className={match ? 'x-save on' : 'x-save'} onClick={save} title={match ? 'Saved — click to unsave (S)' : 'Add it to Saved (S)'} aria-pressed={!!match}>
            <SaveMark on={!!match} />
            {match ? 'Saved' : 'Save'}
          </button>
        </div>
        <Suggestions items={doc.suggestions} active={activeSuggestion} fresh={fresh} Thumb={Thumb} onPick={pickSuggestion} onMore={more} note={doc.note} />
      </main>

      <Panel aspects={A.aspects} design={design} locks={locks} onLock={toggleLock} from={fromOptions} onFrom={takeAspect} update={update} />
    </div>
  )
}
