// The exploration lab: the asset fills the window, and its tools float over it in panels you can
// hide (each on its own, or all with H) and resize: Templates | Saved on the left, the controls
// (one folder per aspect, each with a lock and From…) on the right, a row of suggestions under the
// asset, and the adapter's dock (a timeline, say) along the bottom.
//
// Everything in this file is the same for every asset. What the asset is (its aspects, templates,
// looks, and how it's drawn) is the adapter's: src/asset/adapter.jsx.
//
// The saved file is David's: Claude reads it when he says "use the saved ones". The inbox is
// Claude's: the lab only reads it, and shows a new batch as the suggestions row, "from Claude".
// The brief (what you're after, in your words) is kept in the lab's state for Claude to read. The
// panels' layout is kept in the browser (localStorage), not in the lab's files.
// (The files and their formats: ../../vite-lab-files.js.)
//
// Rules from building the first of these (the Stamp Lab), all kept here:
// - One gallery only: the sidebar's templates are the picker; nothing repeats them.
// - No "keep" step: suggestions come and go; Save is the only commitment.
// - An adapter can turn its suggestions off (suggestions: false): no row, no More (V). A batch
//   Claude writes to the inbox still shows as the row, "from Claude", until it's hidden.
// - Copy (C) puts every setting of the one in the middle on the clipboard, as text to paste to
//   Claude: "so you know what I like" (David, 2026-12-06).
// - One control per thing on hover (a saved one: Unsave).
// - Shortcuts never fire while typing. New arrivals scroll into view. Everything is undoable.
// - Presets (adapter.presets): a row at the top of the controls, Custom and a few whole designs
//   with a line each on what they do. Picking one keeps what you'd made as Custom (in the lab's
//   state), so Custom brings it back: the presets are there to compare against (David, 2026-12-07).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Sidebar from '../explorer/Sidebar.jsx'
import Suggestions from '../explorer/Suggestions.jsx'
import { SaveMark } from '../explorer/controls.jsx'
import { ExplainProvider, Folder, NoInline, Seg } from '../explorer/dials.jsx'
import Panel from './Panel.jsx'
import { READONLY, ROUTES, SCRATCH, getJSON, post } from './files.js'
import { useHistory } from './history.js'
import { aspectOf, keyOf, newId, suggestFar, suggestFromLooks, uniqueName, withAspect } from './vary.js'

const SUGGEST = 8 // suggestions in a row
const VERSION = 1 // of the lab's state file
const GROUNDS = [
  ['#0b0b0c', 'Dark'],
  ['#2a2a2d', 'Grey'],
  ['#e9e8e4', 'Light'],
]
const GAP = 10 // between the panels and the window's edge
const SUG_H = 96 // the suggestions strip
const BAR_H = 52 // the view bar's room at the top
const LAYOUT = {
  lib: { open: true, size: 252 },
  ctl: { open: true, size: 336 },
  dock: { open: true, size: 188 },
  sug: { open: true },
  bare: false,
  inline: false,
  brief: false,
  mode: 'near',
  folders: {},
}
const SIZES = { lib: [200, 440], ctl: [280, 560], dock: [120, 440] }
const asSuggestions = (designs) => designs.map((design) => ({ id: newId('g'), design }))
const isTyping = (t) => !!t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'color', 'button'].includes(t.type)))
const cls = (...xs) => xs.filter(Boolean).join(' ')
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))

function loadLayout(name) {
  try {
    const x = JSON.parse(localStorage.getItem(`lab-layout:${name}`) || '{}')
    const out = { ...LAYOUT, ...x }
    for (const k of ['lib', 'ctl', 'dock', 'sug']) out[k] = { ...LAYOUT[k], ...(x[k] || {}) }
    out.folders = { ...(x.folders || {}) }
    return out
  } catch {
    return LAYOUT
  }
}

export default function Lab({ adapter: A }) {
  const templates = useMemo(() => A.templates(), [A])
  const AUTO = A.suggestions !== false // the lab makes its own suggestions (Near, Further, More)
  const views = A.views || [['alone', 'Alone']]
  const [ready, setReady] = useState(false)
  const [error, setError] = useState(null)
  const [doc, { commit, undo, redo, reset, counts }] = useHistory({ current: {}, suggestions: [], note: '', saved: [] })
  const [tab, setTab] = useState('templates')
  const [locks, setLocks] = useState({})
  const [view, setView] = useState(views[0][0])
  const [ground, setGround] = useState(GROUNDS[0][0])
  const [status, setStatus] = useState('')
  const [brief, setBrief] = useState('')
  const [custom, setCustom] = useState(null) // the design you'd made before trying a preset
  const [presetHover, setPresetHover] = useState(null)
  const [fresh, setFresh] = useState(false)
  const [lay, setLay] = useState(() => loadLayout(A.name))
  const [resizing, setResizing] = useState(false)
  const [hint, setHint] = useState(false)
  const freshTimer = useRef(0)
  const hintTimer = useRef(0)
  const loaded = useRef(false)
  const imported = useRef([]) // the inbox's batches already shown
  const savedSent = useRef('') // what's saved, as last read or written

  // aspects marked keep (what the asset is tried on, say: a test sound) stay as they are through
  // template switches, saved picks and suggestions, as if locked for good
  const kept = useMemo(() => Object.fromEntries(A.aspects.filter((a) => a.keep).map((a) => [a.key, true])), [A])
  const withKept = (d, from) => {
    let x = d
    for (const a of A.aspects) if (a.keep) x = withAspect(x, a, aspectOf(from, a))
    return x
  }
  const suggest = useCallback(
    (design, lockSet, saved, mode = 'near') => {
      lockSet = { ...lockSet, ...kept }
      if (A.suggest) return A.suggest(design, { locks: lockSet, n: SUGGEST, saved, mode })
      if (mode === 'far') return suggestFar(design, { templates, kindOf: A.templateKeyOf, aspects: A.aspects, looks: A.looks || [], locks: lockSet, saved, n: SUGGEST })
      return suggestFromLooks(design, { aspects: A.aspects, looks: A.looks || [], locks: lockSet, saved, n: SUGGEST })
    },
    [A, templates, kept],
  )
  // a batch's designs; a kept aspect the batch doesn't mention stays as it is in `from`
  const designsOf = (batch, from) =>
    (batch.designs || (batch.items || []).map((it) => it && it.design))
      .filter((d) => d && typeof d === 'object')
      .map((raw) => {
        let d = A.normalize ? A.normalize(raw) : raw
        for (const a of A.aspects) if (a.keep && from && !a.fields.some((f) => f in raw)) d = withAspect(d, a, aspectOf(from, a))
        return d
      })
  const arrived = () => {
    setFresh(true)
    clearTimeout(freshTimer.current)
    freshTimer.current = setTimeout(() => setFresh(false), 700)
    const row = document.querySelector('.x-suggest-row')
    if (row) row.scrollLeft = 0
  }

  // --- the panels: where they are and how big, kept in the browser ---
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(`lab-layout:${A.name}`, JSON.stringify(lay))
      } catch {}
    }, 250)
    return () => clearTimeout(t)
  }, [lay, A.name])
  const setPanel = (k, patch) => setLay((l) => ({ ...l, [k]: { ...l[k], ...patch } }))
  const setBare = (bare) => {
    setLay((l) => ({ ...l, bare }))
    clearTimeout(hintTimer.current)
    setHint(bare)
    if (bare) hintTimer.current = setTimeout(() => setHint(false), 2600)
  }

  // --- loading: where the lab was, what's saved, and anything Claude left in the inbox ---
  useEffect(() => {
    Promise.all([A.ready ? A.ready() : null, getJSON(ROUTES.state), getJSON(ROUTES.saved), getJSON(ROUTES.inbox)])
      .then(([, ui, file, box]) => {
        const saved = (Array.isArray(file.items) ? file.items : []).map((s) => ({ id: s.id, name: s.name, named: !!s.named, savedAt: s.savedAt, design: A.normalize ? A.normalize(s.design) : s.design }))
        let current = ui.current && Object.keys(ui.current).length ? (A.normalize ? A.normalize(ui.current) : ui.current) : templates[0].design
        const keepRow = AUTO || /^from Claude/.test(ui.note || '') // with suggestions off, only Claude's batch
        let suggestions = keepRow && Array.isArray(ui.suggestions) && ui.suggestions.length ? ui.suggestions.map((g) => ({ ...g, design: A.normalize ? A.normalize(g.design) : g.design })) : null
        let note = suggestions ? ui.note || '' : ''
        imported.current = Array.isArray(ui.imported) ? ui.imported : []
        if (!suggestions) suggestions = AUTO ? asSuggestions(suggest(current, ui.locks || {}, saved)) : []
        const waiting = (box.batches || []).filter((b) => b && b.id && !imported.current.includes(b.id))
        if (waiting.length) {
          const b = waiting.at(-1)
          const designs = designsOf(b, current)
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
        if (typeof ui.brief === 'string') setBrief(ui.brief)
        if (ui.custom && typeof ui.custom === 'object') setCustom(A.normalize ? A.normalize(ui.custom) : ui.custom)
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
    const state = { version: VERSION, current: doc.current, suggestions: doc.suggestions, note: doc.note, tab, locks, view, ground, brief, imported: imported.current, ...(custom ? { custom } : {}) }
    stateTimer.current = setTimeout(() => post(ROUTES.state, state).catch(() => setStatus('Couldn’t write the lab’s state — is the dev server running?')), 450)
  }, [doc, tab, locks, view, ground, brief, custom])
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
          const designs = designsOf(b, live.current.doc?.current)
          if (!designs.length) return
          commit((d) => ({ ...d, suggestions: asSuggestions(designs), note: `from Claude${b.title ? ` — ${b.title}` : ''}` }), false)
          arrived()
          setPanel('sug', { open: true })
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
  // a kept aspect (what it's tried on) isn't what makes it yours: a saved one is still it, whatever
  // that aspect is set to now
  const savedKeys = useMemo(() => doc.saved.map((s) => keyOf(withKept(s.design, design))), [doc.saved, design])
  const match = doc.saved[savedKeys.indexOf(curKey)] || null // the saved one in the middle, if it is one

  // --- what the controls do ---
  const startFrom = (d, note) => {
    if (!AUTO) {
      commit((x) => ({ ...x, current: d }), false) // (Claude's batch, if one's showing, stays)
      return
    }
    const suggestions = asSuggestions(suggest(d, locks, doc.saved, lay.mode)) // (made here: an updater must stay pure)
    commit((x) => ({ ...x, current: d, suggestions, note }), false)
    arrived()
  }
  const update = (patch) => commit((d) => ({ ...d, current: { ...d.current, ...patch } }))
  const pickTemplate = (key) => {
    const t = templates.find((x) => x.key === key)
    if (!t) return
    let d = t.design
    for (const a of A.aspects) if (locks[a.key] || a.keep) d = withAspect(d, a, aspectOf(design, a)) // what's locked comes along
    startFrom(d, t.label)
    setStatus('')
  }
  const pickSaved = (id) => {
    const s = doc.saved.find((x) => x.id === id)
    if (!s) return
    startFrom(withKept(s.design, design), `around “${s.name}”`)
    setStatus('')
  }
  const pickSuggestion = (id) => {
    const g = doc.suggestions.find((x) => x.id === id)
    if (g) commit((d) => ({ ...d, current: g.design }), false)
  }
  const more = (mode = lay.mode) => {
    if (!AUTO) return
    const designs = suggest(design, locks, doc.saved, mode)
    if (!designs.length) {
      setStatus('Everything’s locked — unlock something for new suggestions')
      return
    }
    commit((d) => ({ ...d, suggestions: asSuggestions(designs), note: mode === 'far' ? 'further away' : '' }), false)
    arrived()
    setStatus('')
  }
  const dismiss = () => commit((d) => ({ ...d, suggestions: [], note: '' }), false)
  const setMode = (mode) => {
    setLay((l) => ({ ...l, mode }))
    more(mode)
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
  // Copy: the one in the middle, every setting, as text for Claude (the adapter can word it: copyText)
  const [copied, setCopied] = useState(false)
  const copiedTimer = useRef(0)
  const copy = async () => {
    const title = match ? match.name : A.nameOf(design)
    const text = A.copyText ? A.copyText(design, title) : `${A.name}: “${title}”\n${JSON.stringify(design, null, 2)}`
    const ok = await writeClipboard(text)
    setStatus(ok ? `Copied “${title}”: paste it to Claude` : 'The clipboard is out of reach: try again with the page focused')
    if (!ok) return
    setCopied(true)
    clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(false), 1400)
  }
  useEffect(() => () => clearTimeout(copiedTimer.current), [])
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
  // presets: whole designs (what's kept, the test sound, stays as it is); Custom is yours
  const presets = useMemo(() => (A.presets || []).map((p) => ({ ...p, design: A.normalize ? A.normalize(p.design) : p.design })), [A])
  const presetKey = presets.find((p) => keyOf(withKept(p.design, design)) === curKey)?.key ?? 'custom'
  const pickPreset = (key) => {
    if (key === 'custom') {
      if (custom) commit((x) => ({ ...x, current: withKept(custom, x.current) }), false)
      return
    }
    const p = presets.find((x) => x.key === key)
    if (!p) return
    if (presetKey === 'custom') setCustom(design)
    commit((x) => ({ ...x, current: withKept(p.design, x.current) }), false)
    setStatus(`${p.label}: Custom brings yours back`)
  }
  const toggleLock = (key) => setLocks((l) => ({ ...l, [key]: !l[key] }))
  const toggleFolder = (key, open) => setLay((l) => ({ ...l, folders: { ...l.folders, [key]: !open } }))
  const doUndo = () => undo() && setStatus('')
  const doRedo = () => redo() && setStatus('')

  // --- keys: V more, S save, C copy, H the panels, ← → the suggestions, ↑ ↓ the sidebar, ⌘Z / ⇧⌘Z ---
  const keys = useRef({})
  keys.current = { more, save, copy, doUndo, doRedo, pickSuggestion, pickTemplate, pickSaved, doc, curKey, tab, match, templates, design, lay, setBare }
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented) return // the Stage or a control claimed it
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
      else if (key === 'c') k.copy()
      else if (key === 'h') k.setBare(!k.lay.bare)
      else if (e.key === 'Escape' && k.lay.bare) k.setBare(false)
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
  live.current = { doc, locks, view, tab, lay, brief, update }
  useEffect(() => {
    window.__lab = {
      doc: () => live.current.doc,
      locks: () => live.current.locks,
      view: () => live.current.view,
      tab: () => live.current.tab,
      layout: () => live.current.lay,
      brief: () => live.current.brief,
      set: (patch) => live.current.update(patch), // (for the headless checks: change the design)
      // what the check needs to know about the asset, without knowing the asset
      adapter: { name: A.name, views, suggestions: AUTO, aspects: A.aspects.map((a) => ({ key: a.key, label: a.label, fields: a.fields, lock: a.lock !== false, vary: a.vary !== false })) },
    }
  }, [])

  // one component for the lab's life, so thumbnails (which may hold GPU work) don't remount
  const Thumb = useMemo(() => {
    const T = ({ item }) => <A.Thumb design={item.design} />
    return T
  }, [A])

  if (error) return <div className="x-boot">The lab couldn’t start: {error}</div>
  if (!ready) return <div className="x-boot">Setting up…</div>

  const fromOptions = doc.saved.filter((s) => !match || s.id !== match.id).map((s) => ({ id: s.id, name: s.name, preview: <A.Thumb design={s.design} /> }))
  const activeSuggestion = (doc.suggestions.find((g) => keyOf(g.design) === curKey) || {}).id
  const noun = A.noun || 'variant'
  const name = match ? match.name : A.nameOf(design)

  // the room the asset has: the window less the panels that are showing
  const bare = lay.bare
  const libOn = !bare && lay.lib.open
  const ctlOn = !bare && lay.ctl.open
  const dockOn = !bare && lay.dock.open && !!A.Dock
  const sugRow = AUTO || doc.suggestions.length > 0 // with suggestions off, only while Claude's batch shows
  const sugOn = !bare && lay.sug.open && sugRow
  const freeL = libOn ? lay.lib.size + 2 * GAP : GAP
  const freeR = ctlOn ? lay.ctl.size + 2 * GAP : GAP
  const dockSpace = dockOn ? lay.dock.size + GAP : 0
  const vars = {
    '--gap': `${GAP}px`,
    '--lib-w': `${lay.lib.size}px`,
    '--ctl-w': `${lay.ctl.size}px`,
    '--dock-h': `${lay.dock.size}px`,
    '--free-l': `${freeL}px`,
    '--free-r': `${freeR}px`,
    '--free-t': `${bare ? GAP : BAR_H + GAP}px`,
    '--free-b': `${GAP + dockSpace + (sugOn ? SUG_H + GAP : 0)}px`,
    '--dock-space': `${dockSpace}px`,
    '--side-b': `${GAP}px`,
  }
  const light = ground === GROUNDS[2][0]
  const libTools = (
    <div className="x-float-tools">
      <button type="button" className="x-icon" onClick={() => setBare(true)} title="Hide every panel (H)" aria-label="Hide every panel">
        <IconBare />
      </button>
      <button type="button" className="x-icon" onClick={() => setPanel('lib', { open: false })} title="Hide the library" aria-label="Hide the library">
        <IconSide side="left" />
      </button>
    </div>
  )

  return (
    <ExplainProvider table={A.explain} inline={lay.inline}>
      <div className={cls('x-shell', 'x-floating', bare && 'bare', resizing && 'resizing', light && 'on-light', A.fullBleed && 'full-bleed')} style={vars}>
        <div className="x-stage" style={{ background: ground }}>
          <div className="x-stage-art">
            <A.Stage design={design} view={view} ground={ground} update={update} setView={setView} bare={bare} />
          </div>
        </div>

        {/* the view and the ground, over the top of the asset */}
        <div className="x-viewbar" aria-hidden={bare || undefined}>
          <div className="x-viewbar-pill">
            {views.length > 1 ? <Seg value={view} options={views} onChange={setView} /> : null}
            <Seg value={ground} options={GROUNDS} onChange={setGround} />
          </div>
        </div>

        {/* the library: the sibling labs, Templates | Saved, the brief, and the status */}
        <Float side="left" label="Library" open={libOn} size={lay.lib.size} def={LAYOUT.lib.size} range={SIZES.lib} onSize={(size) => setPanel('lib', { size })} onOpen={() => setPanel('lib', { open: true })} onResizing={setResizing} bare={bare}>
          {/* with sibling labs, their links get the first row and the tools sit by the title */}
          {A.siblings ? (
            <>
              <header className="x-float-head">
                <nav className="x-siblings" aria-label="Labs">
                  {A.siblings.map(([href, label]) => (
                    <a key={href} href={`${href}${location.search}`} className={label === A.siblingLabel ? 'on' : ''} aria-current={label === A.siblingLabel ? 'page' : undefined}>
                      {label}
                    </a>
                  ))}
                </nav>
              </header>
              <div className="x-float-titlerow">
                <h1 className="x-float-title">{A.name}</h1>
                {libTools}
              </div>
            </>
          ) : (
            <header className="x-float-head">
              <h1 className="x-float-title">{A.name}</h1>
              {libTools}
            </header>
          )}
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
                    {`Save the ${noun}s you like with Save at the top of the controls (S). They collect here: point Claude at them to use them, or to make more in their direction.`}
                  </>
                ),
              },
            ]}
          />
          <div className="x-brief">
            <Folder title="Brief for Claude" summary={brief.trim() ? 'written' : 'what you’re after'} open={lay.brief} onToggle={() => setLay((l) => ({ ...l, brief: !l.brief }))}>
              <textarea className="x-brief-text" value={brief} placeholder={A.briefHint ?? 'What you see in your head'} onChange={(e) => setBrief(e.target.value)} rows={3} />
              <p className="x-brief-how">{`Claude reads it with your saved ${noun}s and answers with a batch in the suggestions.`}</p>
            </Folder>
          </div>
          <footer className="x-float-foot">
            <span className="x-status" role="status">
              {SCRATCH ? 'Scratch · ' : ''}
              {READONLY ? 'Read-only · ' : ''}
              {status}
            </span>
            <button type="button" className="x-button" onClick={doUndo} disabled={!counts.undo} title="Undo (⌘Z) · Redo (⇧⌘Z)">
              Undo
            </button>
          </footer>
        </Float>

        {/* the controls: the name, Save, and a folder per aspect */}
        <Float side="right" label="Controls" open={ctlOn} size={lay.ctl.size} def={LAYOUT.ctl.size} range={SIZES.ctl} onSize={(size) => setPanel('ctl', { size })} onOpen={() => setPanel('ctl', { open: true })} onResizing={setResizing} bare={bare}>
          <header className="x-float-head x-ctl-head">
            <strong className="x-name">{name}</strong>
            <div className="x-float-tools">
              <button type="button" className={match ? 'x-save on' : 'x-save'} onClick={save} title={match ? 'Saved — click to unsave (S)' : 'Add it to Saved (S)'} aria-pressed={!!match}>
                <SaveMark on={!!match} />
                {match ? 'Saved' : 'Save'}
              </button>
              <button type="button" className={cls('x-copy', copied && 'on')} onClick={copy} title="Copy every setting, to paste to Claude (C)">
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button type="button" className={cls('x-icon', lay.inline && 'on')} onClick={() => setLay((l) => ({ ...l, inline: !l.inline }))} title={lay.inline ? 'Hide the line under each control' : 'A line under each control: what it does to the picture (hover any control for more)'} aria-pressed={lay.inline}>
                <IconHelp />
              </button>
              <button type="button" className="x-icon" onClick={() => setPanel('ctl', { open: false })} title="Hide the controls" aria-label="Hide the controls">
                <IconSide side="right" />
              </button>
            </div>
          </header>
          {presets.length ? <Presets presets={presets} active={presetKey} hover={presetHover} onHover={setPresetHover} canCustom={presetKey === 'custom' || !!custom} onPick={pickPreset} customLine={A.customLine} /> : null}
          <div className="x-float-scroll">
            <Panel aspects={A.aspects} keepBy={AUTO ? 'suggestions and templates' : 'templates'} design={design} locks={locks} onLock={toggleLock} from={fromOptions} onFrom={takeAspect} update={update} folders={lay.folders} onFolder={toggleFolder} />
          </div>
        </Float>

        {/* suggestions, under the asset */}
        {sugRow ? (
          <Float side="sug" label="Suggestions" open={sugOn} onOpen={() => setPanel('sug', { open: true })} bare={bare}>
            <Suggestions items={doc.suggestions} active={activeSuggestion} fresh={fresh} Thumb={Thumb} onPick={pickSuggestion} onMore={AUTO ? () => more() : null} note={doc.note} mode={lay.mode} onMode={AUTO ? setMode : null} onHide={AUTO ? () => setPanel('sug', { open: false }) : dismiss} />
          </Float>
        ) : null}

        {/* the adapter's dock along the bottom */}
        {A.Dock ? (
          <Float side="bottom" label={A.dockLabel ?? 'Timeline'} open={dockOn} size={lay.dock.size} def={LAYOUT.dock.size} range={SIZES.dock} onSize={(size) => setPanel('dock', { size })} onOpen={() => setPanel('dock', { open: true })} onResizing={setResizing} bare={bare}>
            <NoInline>
              <A.Dock design={design} update={update} />
            </NoInline>
            <button type="button" className="x-icon x-dock-hide" onClick={() => setPanel('dock', { open: false })} title={`Hide the ${(A.dockLabel ?? 'timeline').toLowerCase()}`} aria-label="Hide the dock">
              <IconSide side="bottom" />
            </button>
          </Float>
        ) : null}

        <div className={cls('x-bare-hint', hint && 'on')} aria-live="polite">
          {bare ? 'H shows the panels again' : ''}
        </div>
      </div>
    </ExplainProvider>
  )
}

// The presets: Custom (yours) and a few whole designs, a line under them on the one the pointer is on
// (or the one showing)
function Presets({ presets, active, hover, onHover, canCustom, onPick, customLine }) {
  const shown = hover ?? active
  const p = presets.find((x) => x.key === shown)
  const line = p ? p.line : customLine ?? (active === 'custom' ? 'Your own settings, as you left them.' : 'Your own settings: back to what you had before the presets.')
  return (
    <div className="x-presets">
      <Seg value={active} options={[['custom', 'Custom'], ...presets.map((x) => [x.key, x.label])]} disabled={canCustom ? [] : ['custom']} onChange={onPick} onHover={onHover} />
      <p className="x-presets-line">{line}</p>
    </div>
  )
}

// A panel that floats over the asset: hidden, it leaves a small button to bring it back; its inner
// edge drags to resize it (double-click: its usual size).
function Float({ side, label, open, size, def, range, onSize, onOpen, onResizing, bare, children }) {
  const drag = useRef(null)
  const down = (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { x: e.clientX, y: e.clientY, size }
    onResizing?.(true)
  }
  const move = (e) => {
    const d = drag.current
    if (!d) return
    const delta = side === 'left' ? e.clientX - d.x : side === 'right' ? d.x - e.clientX : d.y - e.clientY
    onSize(Math.round(clamp(d.size + delta, range[0], range[1])))
  }
  const up = () => {
    if (!drag.current) return
    drag.current = null
    onResizing?.(false)
  }
  return (
    <>
      <aside className={cls('x-float', side, !open && 'shut')} aria-label={label} inert={open ? undefined : true}>
        {children}
        {onSize && open ? <div className={`x-resize ${side}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={() => onSize(def)} title="Drag to resize · double-click for the usual size" /> : null}
      </aside>
      <button type="button" className={cls('x-reopen', side, (open || bare) && 'gone')} onClick={onOpen} tabIndex={open || bare ? -1 : 0}>
        <IconSide side={side} open />
        {label}
      </button>
    </>
  )
}

function IconSide({ side, open }) {
  // a panel's edge with an arrow: away from the middle to hide it, toward it to bring it back
  const rot = { left: 0, right: 180, bottom: 270, sug: 270 }[side] ?? 0
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ transform: `rotate(${rot + (open ? 180 : 0)}deg)` }}>
      <rect x="1.5" y="2" width="11" height="10" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M4.6 2.4v9.2" stroke="currentColor" strokeWidth="1.2" />
      <path d="M9.4 5.2 7.6 7l1.8 1.8" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function IconBare() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M2 5V2.6c0-.3.3-.6.6-.6H5M9 2h2.4c.3 0 .6.3.6.6V5M12 9v2.4c0 .3-.3.6-.6.6H9M5 12H2.6c-.3 0-.6-.3-.6-.6V9" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  )
}

function IconHelp() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="5.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <path d="M5.4 5.5a1.7 1.7 0 0 1 3.3.5c0 1.1-1.7 1.4-1.7 2.4" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="7" cy="10.2" r="0.75" fill="currentColor" />
    </svg>
  )
}

// the clipboard: the async API, or (without it, or without focus) a selected textarea and copy
async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.setAttribute('readonly', '')
    ta.style.cssText = 'position:fixed;top:-1000px;left:0;opacity:0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } catch {
      ok = false
    }
    ta.remove()
    return ok
  }
}
