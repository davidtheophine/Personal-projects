import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useDialKitController } from 'dialkit'
import { DIRECTIONS, FINISHES, INK_STYLES, LAYOUTS, PAPERS, PORTRAITS, STAMPS, STAMP_PRINTS, STAMP_STOCKS, resolve } from '@app/src/look/direction.js'
import { FONTS } from '@app/src/look/fonts.js'
import { ENVELOPE_FINISHES, FLAPS, MONOGRAMS, RELIEFS, resolveEnvelope } from '@app/src/look/envelope.js'
import { MAIL } from '@app/src/data/mail.js'
import { LETTERHEADS } from '@app/src/look/typeset.js'
import { initSkia, loadPortraits } from './skia.js'
import { ENV_LAYOUT, LAYOUT, PHONE, VIEWS, makeRenderer } from './render.js'
import MotionControls, { makeClock } from './Motion.jsx'
import { makeSheetPlay } from './sheetPlay.js'
import ReadingControls from './Reading.jsx'
import { makeScroller } from './readScroll.js'
import ShelfControls from './ShelfControls.jsx'
import { SHELF_TUNE, loadTune, makeShelfPlay, saveTune } from './shelfPlay.js'
import { LEAVES, describe, getAt, leafAt, panelConfig, toInternal, toPanel, toStored, whereToShow } from './panel.js'
import { withColourway } from '@app/src/look/colourways.js'
import { sheetPose } from '@app/src/lib/sheetMotion.js'
import { setRasterSurface } from '@app/src/look/layers.js'
import Library from './Library.jsx'
import SavedPage from './SavedPage.jsx'
import { catalogue, makeThumbnailer } from './thumbs.js'

const LIB_W = 344 // the library, down the left
const PANEL_W = 360 // DialKit, top right
const HEAD_H = 96 // the header across the top: the set's name and Save, then the views
const SAVE_RIGHT = 316 // Save sits just clear of the DialKit panel

const options = (obj, label = (v) => v) => Object.entries(obj).map(([value, v]) => ({ value, label: label(v, value) }))
// is (x, y) inside a convex quad (its corners in order)?
const inQuad = (q, x, y) => {
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const a = q[i]
    const b = q[(i + 1) % 4]
    const cr = (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x)
    if (Math.abs(cr) < 1e-9) continue
    if (sign === 0) sign = Math.sign(cr)
    else if (Math.sign(cr) !== sign) return false
  }
  return true
}
const fontOptions = (kinds) => options(Object.fromEntries(Object.entries(FONTS).filter(([, f]) => !kinds || kinds.includes(f.kind))), (f) => f.label)
const stockOptions = (keys) => keys.map((k) => ({ value: k, label: PAPERS[k].label }))

// The panel is laid out by the three things on the desk — the letter, its envelope and the
// stamp — each with its own paper, finish and print, so any one can be swapped for another's
// (Mix) and its values *are* a direction (direction.js).
const ENVELOPE_STOCKS = ['glassine', 'pinkvellum', 'colour', 'aged', 'kraft', 'cotton', 'laid', 'bond', 'vellum', 'linen', 'recycled', 'washi', 'parchment', 'blackcard']

function dialConfig(start) {
  const d = resolve(start)
  const e = resolveEnvelope(start)
  const s = d.stamp
  return {
    mail: { type: 'select', options: MAIL.map((m) => ({ value: m.id, label: m.from })), default: MAIL[0].id },
    layout: { type: 'select', options: options(LAYOUTS), default: d.layout },
    letterPaper: {
      kind: { type: 'select', options: options(PAPERS, (v) => v.label), default: d.paper.kind },
      color: d.paper.color,
      fibre: d.paper.fibre,
      fleck: d.paper.fleck,
      age: [d.paper.age ?? 0, 0, 1, 0.01],
      formation: [d.paper.formation, 0, 1, 0.01],
      grain: [d.paper.grain, 0, 1, 0.01],
      tooth: [d.paper.tooth, 0, 1.2, 0.01],
      toothScale: [d.paper.toothScale, 0.3, 3, 0.05],
      fibres: [d.paper.fibres, 0, 1.2, 0.01],
      fibreLength: [d.paper.fibreLength, 0.5, 10, 0.1],
      fibreAngle: [d.paper.fibreAngle, -1.6, 1.6, 0.01],
      fibreAlign: [d.paper.fibreAlign, 0, 1, 0.01],
      fibreLight: [d.paper.fibreLight, -1, 1, 0.01],
      laid: [d.paper.laid, 0, 1, 0.01],
      laidGap: [d.paper.laidGap, 0.6, 3, 0.05],
      chain: [d.paper.chain, 0, 1, 0.01],
      flecks: [d.paper.flecks, 0, 1.2, 0.01],
      linen: [d.paper.linen, 0, 1, 0.01],
      deckle: [d.paper.deckle, 0, 1.5, 0.01],
    },
    letterFinish: {
      kind: { type: 'select', options: options(FINISHES, (v) => v.label), default: d.finish.kind },
      metal: d.finish.metal,
      sheen: [d.finish.sheen, 0, 1, 0.01],
      roughness: [d.finish.roughness, 0, 1, 0.01],
      sparkle: [d.finish.sparkle, 0, 1, 0.01],
    },
    letterPrint: {
      ink: d.type.ink,
      style: { type: 'select', options: options(INK_STYLES), default: d.type.style },
      scale: [d.type.scale, 0.7, 1.3, 0.01],
      weight: [d.type.weight, 300, 800, 10],
      tracking: [d.type.tracking, -0.05, 0.15, 0.005],
      bleed: [d.type.bleed, 0, 1, 0.01],
      deboss: [d.type.deboss, 0, 1.5, 0.01],
      foil: d.type.foil,
    },
    // the letter's kinds of text (typeset.js): printed letterhead, greeting, "Re:" line, the pen
    letterText: {
      letterhead: { type: 'select', options: options(LETTERHEADS), default: d.type.letterhead },
      secondInk: { type: 'select', options: [{ value: 'sender', label: 'Each sender’s colour' }, { value: 'custom', label: 'Its own colour' }], default: d.type.ink2 ? 'custom' : 'sender' },
      ink2: d.type.ink2 || '#9A7B3A',
      subjectLine: d.type.subjectLine,
      noteInk: d.type.noteInk,
    },
    envelopePaper: {
      stock: { type: 'select', options: stockOptions(ENVELOPE_STOCKS), default: e.stock },
      color: e.color,
      age: [e.age ?? 0, 0, 1, 0.01],
      opacity: [e.opacity, 0.3, 1, 0.01],
      haze: [e.haze, 0, 2.5, 0.01],
      formation: [e.formation, 0, 1, 0.01],
      tooth: [e.tooth, 0, 1, 0.01],
      crinkle: [e.crinkle, 0, 1, 0.01],
      foxing: [e.foxing, 0, 1, 0.01],
    },
    envelopeFinish: {
      finish: { type: 'select', options: options(ENVELOPE_FINISHES), default: e.finish },
      sheen: [e.sheen, 0, 1, 0.01],
      metal: e.metal,
    },
    envelopePrint: {
      print: { type: 'select', options: options(INK_STYLES), default: e.print },
      ink: e.ink || d.type.ink,
      foil: e.foil || d.type.foil,
      monogram: { type: 'select', options: options(MONOGRAMS), default: e.monogram },
      relief: { type: 'select', options: options(RELIEFS), default: e.relief },
      depth: [e.depth, 0, 2, 0.01],
      backPrint: e.backPrint,
      postmarks: e.postmarks,
    },
    envelopeMaking: {
      flap: { type: 'select', options: options(FLAPS), default: e.flap },
      trim: e.trim,
      trimWidth: [e.trimWidth, 0, 30, 0.5],
      gum: [e.gum, 0, 1, 0.01],
      lined: e.lined,
      liner: e.liner,
      peek: [0.55, 0, 1, 0.01],
    },
    stampDesign: {
      design: { type: 'select', options: options(STAMPS), default: s.design },
      portrait: { type: 'select', options: options(PORTRAITS), default: s.portrait },
      palette: { type: 'select', options: [{ value: 'sender', label: 'Each sender’s colour' }, { value: 'fixed', label: 'Its own colour' }], default: s.palette },
      colorA: s.colorA,
      colorB: s.colorB,
      size: [s.size, 0.7, 1.5, 0.01],
      rotation: [s.rotation, -12, 12, 0.5],
      postmark: s.postmark,
    },
    stampMaterial: {
      stock: { type: 'select', options: stockOptions(STAMP_STOCKS), default: s.stock },
      paperColor: s.paperColor,
      finish: { type: 'select', options: options(FINISHES, (v) => v.label), default: s.finish },
      sheen: [s.sheen, 0, 1, 0.01],
      metal: s.metal,
      print: { type: 'select', options: options(STAMP_PRINTS), default: s.print },
      age: [s.age ?? 0, 0, 1, 0.01],
    },
    light: {
      angle: [d.light.angle, 0, 360, 1],
      height: [d.light.height, 5, 85, 1],
      relief: [d.light.relief, 0, 2.5, 0.01],
    },
    preview: {
      sway: false, // keep redrawing as the cards sway, to judge sheen and foil in motion
      tilt: [0, -1.2, 1.2, 0.01],
      captions: true, // who each shelved envelope is from, and what about, on a line under it
    },
  }
}

// The panel's parts, and which folders hold each.
const PARTS = {
  letter: ['layout', 'letterPaper', 'letterFinish', 'letterPrint', 'letterText'],
  envelope: ['envelopePaper', 'envelopeFinish', 'envelopePrint', 'envelopeMaking'],
  stamp: ['stampDesign', 'stampMaterial'],
}

// The panel's values as a direction, and a direction as panel values.
function toDirection(v, view, name) {
  const { peek, ...making } = v.envelopeMaking
  return {
    name: name || 'Custom',
    layout: v.layout,
    paper: { ...v.letterPaper },
    finish: { ...v.letterFinish },
    light: { ...v.light },
    type: (() => {
      const { secondInk, ink2, ...text } = v.letterText
      return { ...v.letterPrint, ...text, ink2: secondInk === 'custom' ? ink2 : '' }
    })(),
    stamp: { ...v.stampDesign, ...v.stampMaterial },
    envelope: { ...v.envelopePaper, ...v.envelopeFinish, ...v.envelopePrint, ...making, peek, enabled: view === 'envelope' },
  }
}
const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]))
function toValues(dir) {
  const d = resolve(dir)
  const { enabled, ...e } = resolveEnvelope(dir)
  void enabled
  const s = d.stamp
  return {
    layout: d.layout,
    letterPaper: { ...d.paper, age: d.paper.age ?? 0 },
    letterFinish: d.finish,
    letterPrint: pick(d.type, ['ink', 'style', 'scale', 'weight', 'tracking', 'bleed', 'deboss', 'foil']),
    letterText: { ...pick(d.type, ['letterhead', 'subjectLine', 'noteInk']), secondInk: d.type.ink2 ? 'custom' : 'sender', ink2: d.type.ink2 || '#9A7B3A' },
    envelopePaper: pick(e, ['stock', 'color', 'age', 'opacity', 'haze', 'formation', 'tooth', 'crinkle', 'foxing']),
    envelopeFinish: pick(e, ['finish', 'sheen', 'metal']),
    envelopePrint: { ...pick(e, ['print', 'monogram', 'relief', 'depth', 'backPrint', 'postmarks']), ink: e.ink || d.type.ink, foil: e.foil || d.type.foil },
    envelopeMaking: { ...pick(e, ['flap', 'trim', 'trimWidth', 'gum', 'lined', 'liner']), peek: 0.55 },
    stampDesign: pick(s, ['design', 'portrait', 'palette', 'colorA', 'colorB', 'size', 'rotation', 'postmark']),
    stampMaterial: pick(s, ['stock', 'paperColor', 'finish', 'sheen', 'metal', 'print', 'age']),
    light: d.light,
  }
}
const strip = ({ label, ...rest }) => (void label, rest)
const stripPeek = (o) => {
  if (!o || typeof o !== 'object') return o
  const { peek, ...rest } = o
  void peek
  return rest
}
// what makes two sets the same set: everything but its name and the studio's own view
function setKey(dir) {
  const { name, envelope, ...rest } = dir || {}
  void name
  const { enabled, peek, ...env } = envelope || {}
  void enabled
  void peek
  return { ...rest, envelope: env }
}

// The panel's values are kept by DialKit under the panel's own labels (panel.js). Values from the
// studio before it was laid out that way (kept by folder) carry over, once.
const PERSIST = 'letter-shelf-studio-v2'
;(() => {
  try {
    if (localStorage.getItem(PERSIST)) return
    const old = JSON.parse(localStorage.getItem('letter-shelf-studio') || 'null')
    if (!old || !old.values) return
    // old flat folder paths → the studio's folders → the panel's paths
    const carry = (flat) => {
      const internal = {}
      for (const [path, value] of Object.entries(flat || {})) {
        const ks = path.split('.')
        let x = internal
        for (let i = 0; i < ks.length - 1; i++) x = x[ks[i]] = x[ks[i]] || {}
        x[ks[ks.length - 1]] = value
      }
      return toStored(internal)
    }
    const values = carry(old.values)
    const presets = (old.presets || []).map((p) => ({ ...p, values: carry(p.values) }))
    localStorage.setItem(PERSIST, JSON.stringify({ version: 1, values, baseValues: carry(old.baseValues || old.values), activePresetId: old.activePresetId ?? null, presets }))
  } catch {
    // nothing to carry over
  }
})()

export default function App() {
  const [env, setEnv] = useState(null)
  const [error, setError] = useState(null)
  const [images, setImages] = useState({})
  const [toast, setToast] = useState(null)
  const [view, setView] = useState(() => localStorage.getItem('letter-shelf-studio:view') || 'envelope')
  // which of the view's pictures: all together, or one on its own
  const [only, setOnly] = useState(() => localStorage.getItem('letter-shelf-studio:only') || 'all')
  const shown = VIEWS[view][only] ? only : 'all'
  useEffect(() => localStorage.setItem('letter-shelf-studio:only', shown), [shown])
  // the studio, or the saved sets (#saved)
  const [page, setPage] = useState(() => (window.location.hash === '#saved' ? 'saved' : 'studio'))
  useEffect(() => {
    const on = () => setPage(window.location.hash === '#saved' ? 'saved' : 'studio')
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  const go = (p) => {
    window.location.hash = p === 'saved' ? 'saved' : ''
    setPage(p)
  }
  useEffect(() => {
    document.body.dataset.page = page
  }, [page])
  const [saved, setSaved] = useState([])
  // what's on the desk, kept with the panel's own saved values so a reload picks up both
  const desk = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('letter-shelf-studio:desk')) || {}
    } catch {
      return {}
    }
  }, [])
  const [picked, setPicked] = useState(desk.picked || { letter: 'bond', envelope: 'bond', stamp: 'bond' })
  // which of its five colourways each part is in (colourways.js; 0: as designed)
  const [ways, setWays] = useState(desk.ways || { letter: 0, envelope: 0, stamp: 0 })
  const [current, setCurrent] = useState(desk.current || { name: DIRECTIONS.bond.name, savedId: null, baseline: null })
  useEffect(() => localStorage.setItem('letter-shelf-studio:desk', JSON.stringify({ picked, ways, current })), [picked, ways, current])
  const canvasRef = useRef(null)
  const library = useMemo(() => catalogue(), [])
  const internalConfig = useMemo(() => dialConfig(DIRECTIONS.bond), [])
  const config = useMemo(() => panelConfig(internalConfig), [internalConfig])
  const dial = useDialKitController('Letter Shelf', config, {
    id: PERSIST,
    persist: { key: PERSIST, presets: true },
  })
  const dialRef = useRef(dial)
  dialRef.current = dial
  // the panel's values in the studio's own folders, and back: what the studio sets is expected,
  // so it isn't reported as a change of yours
  const v = useMemo(() => toInternal(dial.values), [dial.values])
  const expected = useRef({})
  const getDial = () => toInternal(dialRef.current.getValues())
  const setDial = (vals) => {
    Object.assign(expected.current, toStored(vals))
    dialRef.current.setValues(toPanel(vals))
  }
  useEffect(() => localStorage.setItem('letter-shelf-studio:view', view), [view])

  const flash = (text) => {
    setToast(text)
    clearTimeout(flash.t)
    flash.t = setTimeout(() => setToast(null), 2600)
  }

  // what each recipe picker last applied, so a change (and only a change) starts from its recipe
  const marks = (vals) => ({
    paper: vals.letterPaper.kind,
    finish: vals.letterFinish.kind,
    stock: vals.envelopePaper.stock,
    envFinish: vals.envelopeFinish.finish,
    stampStock: vals.stampMaterial.stock,
    stampFinish: vals.stampMaterial.finish,
  })
  const seen = useRef(marks(v))
  const setAll = (vals) => {
    seen.current = marks({ ...getDial(), ...vals })
    setDial(vals)
  }
  const baselineOf = (vals) => JSON.stringify(toDirection({ ...getDial(), ...vals }, 'letter', ''))

  // A whole set on the desk: a named direction, or a saved set.
  function applyDirection(name) {
    const key = DIRECTIONS[name] ? name : 'bond'
    const vals = toValues(DIRECTIONS[key])
    setAll(vals)
    setPicked({ letter: key, envelope: key, stamp: key })
    setWays({ letter: 0, envelope: 0, stamp: 0 })
    setCurrent({ name: DIRECTIONS[key].name, savedId: null, baseline: baselineOf(vals) })
  }
  function loadSaved(item) {
    const vals = toValues(item.direction)
    setAll(vals)
    const { ways: w, ...src } = item.source || {}
    setPicked({ letter: null, envelope: null, stamp: null, ...src })
    setWays({ letter: 0, envelope: 0, stamp: 0, ...(w || {}) })
    setCurrent({ name: item.name, savedId: item.id, baseline: baselineOf(vals) })
  }
  // One part — the letter, the envelope or the stamp — taken from a named direction, in one of
  // its colourways.
  function applyPart(part, name, way = 0) {
    if (!DIRECTIONS[name]) return
    const vals = toValues(withColourway(DIRECTIONS[name], part, way))
    const next = {}
    for (const folder of PARTS[part]) next[folder] = vals[folder]
    setAll(next)
    setPicked((p) => ({ ...p, [part]: name }))
    setWays((w) => ({ ...w, [part]: way }))
    setCurrent((c) => ({ ...c, savedId: null, name: 'Your set', baseline: null }))
  }
  const applyPartRef = useRef(applyPart)
  applyPartRef.current = applyPart
  const onPick = useCallback((part, name, way) => applyPartRef.current(part, name, way), [])

  // --- saved sets: src/look/saved.json, through the dev server --------------------------------
  useEffect(() => {
    fetch('/__studio/saved')
      .then((r) => r.json())
      .then((list) => Array.isArray(list) && setSaved(list))
      .catch(() => flash('Couldn’t load the saved sets'))
  }, [])
  // the saved sets (src/look/saved.json), and the ones sent to Claude (src/look/handoff.json)
  const persist = (list) => {
    setSaved(list)
    const post = (url, body) =>
      fetch(url, { method: 'POST', body: JSON.stringify(body) }).then((r) => {
        if (!r.ok) throw new Error(r.status)
      })
    post('/__studio/saved', list)
      .then(() => post('/__studio/handoff', list.filter((x) => x.sentAt)))
      .catch((e) => flash(`Couldn’t save: ${e}`))
  }
  const saveSet = (name) => {
    const vals = getDial()
    const item = { id: `set-${Date.now().toString(36)}`, name, savedAt: new Date().toISOString(), source: { ...picked, ways }, direction: toDirection(vals, 'envelope', name) }
    persist([item, ...saved])
    setCurrent({ name, savedId: item.id, baseline: baselineOf({}) })
  }
  const sendSets = (ids) => {
    const now = new Date().toISOString()
    persist(saved.map((x) => (ids.includes(x.id) ? { ...x, sentAt: now } : x)))
    flash(ids.length === 1 ? `Sent “${saved.find((x) => x.id === ids[0])?.name}” to Claude for the prototype` : `Sent ${ids.length} sets to Claude for the prototype`)
  }
  const unsendSets = (ids) => {
    persist(saved.map((x) => (ids.includes(x.id) ? (({ sentAt, ...rest }) => (void sentAt, rest))(x) : x)))
    flash('Taken back from the prototype')
  }
  const deleteSets = (ids) => {
    persist(saved.filter((x) => !ids.includes(x.id)))
    if (ids.includes(current.savedId)) setCurrent((c) => ({ ...c, savedId: null }))
    flash(ids.length === 1 ? 'Deleted' : `Deleted ${ids.length} sets`)
  }
  // A set names itself from its parts, as the badge lab does: the envelope's set, then any
  // letter or stamp taken from another, and "(tuned)" once its values have been changed.
  const tuned = (() => {
    const vals = {}
    for (const part of Object.keys(PARTS)) {
      if (!DIRECTIONS[picked[part]]) return true
      const pv = toValues(withColourway(DIRECTIONS[picked[part]], part, ways[part] || 0))
      for (const folder of PARTS[part]) vals[folder] = pv[folder]
    }
    // only what the panel holds counts (a recipe has keys it doesn't show)
    return Object.keys(vals).some((folder) => {
      const a = vals[folder]
      const b = stripPeek(v[folder])
      if (typeof b !== 'object' || b === null) return a !== b
      return Object.keys(b).some((k) => JSON.stringify(a?.[k]) !== JSON.stringify(b[k]))
    })
  })()
  const deskName = (() => {
    const nameOf = (k) => (k && DIRECTIONS[k] ? DIRECTIONS[k].name : null)
    const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1)
    // a part in another colourway says which: "Kraft in red kraft"
    const wayOf = (part) => {
      const w = ways[part] || 0
      const item = w && library[part].find((x) => x.key === picked[part])
      return item ? ` in ${lower(item.ways[w].name)}` : ''
    }
    const e = nameOf(picked.envelope)
    const l = nameOf(picked.letter)
    const st = nameOf(picked.stamp)
    let n = e ? e + wayOf('envelope') : l || st || 'Set'
    if (l && (l !== e || ways.letter)) n += `, ${lower(l)} letter${wayOf('letter')}`
    if (st && (st !== e || ways.stamp)) n += `, ${lower(st)} stamp${wayOf('stamp')}`
    if (tuned) n += ' (tuned)'
    return n
  })()
  const autoName = () => {
    const n = deskName
    const names = new Set(saved.map((x) => x.name))
    let out = n
    for (let i = 2; names.has(out); i++) out = `${n} ${i}`
    return out
  }
  // is what's on the desk saved already? (the same set, whatever it's called)
  const sameSet = (a, b) => JSON.stringify(setKey(a)) === JSON.stringify(setKey(b))
  const onDesk = toDirection(v, 'envelope', '')
  const savedMatch = saved.find((x) => sameSet(x.direction, onDesk))
  const toggleSave = () => {
    if (savedMatch) {
      persist(saved.filter((x) => x.id !== savedMatch.id))
      if (current.savedId === savedMatch.id) setCurrent((c) => ({ ...c, savedId: null }))
      return
    }
    saveSet(autoName())
  }

  // for screenshots: window.__studioSetDirection('kraft'), __studioPick('stamp', 'midnight'), ?d=kraft
  useEffect(() => {
    window.__studioSetDirection = applyDirection
    window.__studioPick = applyPart
    window.__studioView = setView
    window.__studioDial = (values) => setDial(values)
    // as if moved by hand: reported, and may move the desk
    window.__studioUserDial = (values) => dialRef.current.setValues(toPanel(values))
    window.__studioOnly = setOnly
    const q = new URLSearchParams(window.location.search).get('d')
    if (q && DIRECTIONS[q]) applyDirection(q)
    // values saved from an older studio (a direction or paper that no longer exists) start clean
    const cur = getDial()
    if (!PAPERS[cur.letterPaper?.kind] || !FINISHES[cur.letterFinish?.kind]) applyDirection('bond')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // --- what a dial did: which dial, what it's now, whether it shows here and what it needs ------
  // A dial for something not on the desk moves you to where it shows; one that only matters
  // with another setting says which. Changes the studio makes itself (a pick, a recipe) aren't
  // yours, and aren't reported.
  const [note, setNote] = useState(null)
  const noteRef = useRef(null)
  const lastValues = useRef(null)
  useEffect(() => {
    const now = toStored(v)
    const before = lastValues.current
    lastValues.current = now
    const exp = expected.current
    expected.current = {}
    if (!before) return
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    const changed = LEAVES.filter((l) => !same(before[l.path], now[l.path]) && !(l.path in exp && same(exp[l.path], now[l.path])))
    // a whole set at once (a preset): nothing to say
    if (!changed.length || changed.length > 4) return
    const leaf = changed[0]
    const value = now[leaf.path]
    const to = whereToShow(leaf, view, shown)
    if (to) {
      setView(to[0])
      setOnly(to[1])
    }
    setNote({
      id: performance.now(),
      title: leaf.title,
      value: describe(getAt(internalConfig, leaf.at), value),
      colour: typeof value === 'string' && /^#[0-9a-f]{3,8}$/i.test(value) ? value : null,
      needs: leaf.needs ? leaf.needs(v) : null,
      moved: to ? `${to[0] === 'letter' ? 'Letters' : 'Envelopes'}, ${VIEWS[to[0]][to[1]].label}` : null,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v])
  useEffect(() => {
    if (!note) return undefined
    const t = setTimeout(() => setNote(null), note.needs || note.moved ? 4200 : 2600)
    return () => clearTimeout(t)
  }, [note])

  // Picking a paper, a stock or a finish starts from its recipe (then tweak from there).
  useEffect(() => {
    const s = seen.current
    if (v.letterPaper.kind !== s.paper) {
      s.paper = v.letterPaper.kind
      setDial({ letterPaper: { kind: v.letterPaper.kind, ...strip(PAPERS[v.letterPaper.kind]), age: v.letterPaper.age } })
    }
    if (v.letterFinish.kind !== s.finish) {
      s.finish = v.letterFinish.kind
      setDial({ letterFinish: { ...v.letterFinish, kind: v.letterFinish.kind, ...strip(FINISHES[v.letterFinish.kind]) } })
    }
    if (v.envelopePaper.stock !== s.stock) {
      s.stock = v.envelopePaper.stock
      const r = PAPERS[v.envelopePaper.stock]
      if (r) setDial({ envelopePaper: { ...v.envelopePaper, color: r.color, opacity: r.opacity ?? 1, formation: r.formation, tooth: r.tooth, crinkle: r.crinkle ?? 0, foxing: r.foxing ?? 0 } })
    }
    if (v.envelopeFinish.finish !== s.envFinish) {
      s.envFinish = v.envelopeFinish.finish
      const f = FINISHES[v.envelopeFinish.finish]
      if (f) setDial({ envelopeFinish: { ...v.envelopeFinish, sheen: f.sheen } })
    }
    if (v.stampMaterial.stock !== s.stampStock) {
      s.stampStock = v.stampMaterial.stock
      const r = PAPERS[v.stampMaterial.stock]
      if (r) setDial({ stampMaterial: { ...v.stampMaterial, paperColor: r.color } })
    }
    if (v.stampMaterial.finish !== s.stampFinish) {
      s.stampFinish = v.stampMaterial.finish
      const f = FINISHES[v.stampMaterial.finish]
      if (f) setDial({ stampMaterial: { ...v.stampMaterial, sheen: f.sheen } })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.letterPaper, v.letterFinish, v.envelopePaper, v.envelopeFinish, v.stampMaterial])

  useEffect(() => {
    initSkia()
      .then((e) => {
        window.__studioCK = e.CK
        setEnv(e)
        // the senders' photos, applied a batch at a time (each change redraws their stamps)
        const arrived = {}
        let flushAt = 0
        loadPortraits(e.Skia, (id, img) => {
          arrived[id] = img
          if (flushAt) return
          flushAt = setTimeout(() => {
            flushAt = 0
            setImages((m) => ({ ...m, ...arrived }))
          }, 350)
        })
      })
      .catch((e) => setError(String(e)))
  }, [])

  // The canvas: a WebGL CanvasKit surface, redrawn on every change (and every frame while
  // the cards wobble, so sheen and foil can be judged in motion).
  const renderer = useMemo(() => (env ? makeRenderer(env) : null), [env])
  const direction = toDirection(v, view, current.name)
  const live = useRef({})
  live.current = { ...live.current, direction, images, mailId: v.mail, wobble: !!v.preview.sway, tilt: v.preview.tilt, captions: v.preview.captions !== false, hidden: page !== 'studio' }
  const [box, setBox] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => setBox({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  // where the picture sits: the whole layout, or one view filling the room
  const fit = useMemo(() => {
    const availW = box.w - LIB_W - PANEL_W - 40 // between the library and the panel
    const availH = box.h - HEAD_H - 70
    const left = LIB_W + 28
    const top = HEAD_H + 40
    const one = shown !== 'all' ? VIEWS[view][shown] : null
    if (!one) {
      const all = VIEWS[view].all
      const s = Math.max(0.4, Math.min(1.25, availW / all.w, availH / all.h))
      return { s, x: left + Math.max(0, (availW - all.w * s) / 2), y: top + Math.max(0, (availH - all.h * s) / 2) }
    }
    // a view with controls beside it (the open and close) keeps room for them
    const side = one.side || 0
    const s = Math.max(0.4, Math.min(one.max, (availW - side) / one.w, availH / one.h))
    return { s, x: left + (availW - side - one.w * s) / 2 - one.x * s, y: top + Math.max(0, (availH - one.h * s) / 2) - one.y * s, one }
  }, [box, view, shown])
  live.current.fit = fit
  live.current.only = shown
  // the open and close plays on its own clock, shared with its controls
  const clock = useMemo(() => makeClock(), [])
  live.current.clock = clock
  // or played by hand: tap, read, pull down to put away
  const play = useMemo(() => makeSheetPlay(), [])
  live.current.play = play
  const [playMode, setPlayMode] = useState(play.mode)
  useEffect(() => play.reset(), [v.mail, play])
  // reading a letter: the open sheet, scrolled by hand
  const scroller = useMemo(() => makeScroller(), [])
  useEffect(() => scroller.jump(0), [v.mail, scroller])
  live.current.scroller = scroller
  live.current.note = noteRef
  // for screenshots: scroll the letter to a point
  useEffect(() => {
    window.__studioRead = (u) => {
      scroller.jump(u)
      live.current.redraw?.()
    }
  }, [scroller])
  // the shelf, played by hand: its position, and the dials it moves by (kept across reloads)
  const shelf = useMemo(() => makeShelfPlay(MAIL.length), [])
  const [shelfTune, setShelfTune] = useState(loadTune)
  live.current.shelf = shelf
  live.current.shelfTune = shelfTune
  useEffect(() => {
    shelf.s = Math.max(0, MAIL.findIndex((m) => m.id === v.mail))
    shelf.moving = false
    shelf.v = 0
  }, [v.mail, shelf])
  const tuneShelf = (t) => {
    setShelfTune(t)
    saveTune(t)
    live.current.shelfTune = t
    live.current.redraw?.()
  }
  // for screenshots: put the shelf somewhere (in cards from the chosen letter), or tune it
  useEffect(() => {
    window.__studioShelfAt = (s) => {
      shelf.s = Math.max(0, MAIL.findIndex((m) => m.id === live.current.mailId)) + s
      shelf.moving = false
      live.current.redraw?.()
    }
  }, [shelf])
  // for screenshots: hold the open and close at a moment
  useEffect(() => {
    window.__studioMotionAt = (ms) => {
      clock.seek(ms)
      live.current.redraw?.()
    }
  }, [clock])

  const surfaceRef = useRef(null)
  const thumbRendererRef = useRef(null)
  useEffect(() => {
    if (!env || !renderer || !canvasRef.current) return
    const el = canvasRef.current
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    el.width = Math.round(box.w * dpr)
    el.height = Math.round(box.h * dpr)
    const surface = env.CK.MakeWebGLCanvasSurface(el)
    if (!surface) {
      setError('WebGL surface failed')
      return
    }
    surfaceRef.current = surface
    // layers rasterize on the GPU, in this surface's context; a new context (a resize) can't
    // draw the old one's textures, so the caches start again
    renderer.reset()
    thumbRendererRef.current?.reset()
    setRasterSurface((w, h) => env.gpuSurface(surface, w, h))
    let raf = 0
    let stop = false
    const t0 = performance.now()
    const perf = (window.__studioPerf = window.__studioPerf || { frames: [] })
    const frame = () => {
      if (stop) return
      const f0 = performance.now()
      const ck = surface.getCanvas()
      const c = env.wrapCanvas(ck)
      const st = live.current
      c.save()
      c.scale(dpr, dpr)
      c.drawColor(env.Skia.Color('#0B0B0C'))
      const f = st.fit
      c.translate(f.x, f.y)
      c.scale(f.s, f.s)
      // the open and close (scrubbed, or played by hand), or reading: the open sheet, scrolled
      const reading = st.only === 'read'
      const sc = st.scroller
      const pl = st.play
      const readPose = (lay) => {
        sc.range = lay.range
        sc.dim = 700
        sc.step(performance.now())
        return sheetPose(lay, sc.u)
      }
      const sheet = st.only === 'motion' ? (pl.mode === 'try' ? { pose: (lay) => pl.pose(lay, performance.now()) } : { ms: st.clock.now(), reduce: pl.reduce }) : reading ? { pose: readPose } : null
      // the shelf playground: a frame of its settle
      const shelfOn = st.only === 'shelf'
      if (shelfOn) st.shelf.step(performance.now(), st.shelfTune)
      const shelfPlay = shelfOn ? { s: st.shelf.s, tune: st.shelfTune } : null
      try {
        renderer(c, st.direction, { dpr: dpr * f.s, images: st.images, mailId: st.mailId, time: (performance.now() - t0) / 1000, wobble: st.wobble, tilt: st.tilt, only: st.only, sheet, captions: st.captions, shelfPlay })
      } catch (err) {
        // one bad frame mustn't stop the studio redrawing: say so once, and carry on
        const msg = String(err && err.message)
        if (msg !== perf.lastError) console.error('[studio] frame failed:', err)
        perf.lastError = msg
      }
      c.restore()
      surface.flush()
      renderer.endFrame()
      perf.frames.push([f0, performance.now() - f0])
      if (perf.frames.length > 600) perf.frames.splice(0, 300)
      const playing = (st.only === 'motion' && (st.play.mode === 'try' ? st.play.moving() || st.play.pulling : st.clock.playing)) || (shelfOn && st.shelf.moving)
      // still drawing what changed? the note says so until it's done
      const busy = renderer.pending()
      if (st.note?.current) st.note.current.dataset.drawing = busy ? 'true' : 'false'
      const scrolling = reading && (sc.moving || (!sc.dragging && (sc.u < -0.01 || sc.u > sc.range + 0.01)))
      if ((st.wobble || playing || busy || scrolling) && !st.hidden) raf = requestAnimationFrame(frame)
    }
    live.current.redraw = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(frame)
    }
    frame()
    return () => {
      stop = true
      cancelAnimationFrame(raf)
      surfaceRef.current = null
      setRasterSurface(null)
      surface.delete()
    }
  }, [env, renderer, box])
  // redraw on any change when not animating
  useEffect(() => {
    live.current.redraw?.()
  })

  // The library's thumbnails wait for the senders' photos (or 3 s), so each draws once.
  const [photosReady, setPhotosReady] = useState(false)
  const photoCount = Object.keys(images).length
  useEffect(() => {
    if (!env) return undefined
    if (photoCount >= MAIL.filter((m) => m.portrait).length) {
      setPhotosReady(true)
      return undefined
    }
    const t = setTimeout(() => setPhotosReady(true), photoCount ? 1200 : 3000)
    return () => clearTimeout(t)
  }, [env, photoCount])
  // thumbnails draw with their own renderer and cache, so they never push the studio's own
  // layers out, and wait while the studio has cards left to draw
  const thumbRenderer = useMemo(() => (env ? makeRenderer(env, { cacheMB: 12, budgetMs: Infinity }) : null), [env])
  thumbRendererRef.current = thumbRenderer
  // for checking: what the layer caches hold
  useEffect(() => {
    window.__studioMemory = () => ({ main: renderer?.memory(), thumbs: thumbRenderer?.memory() })
    window.__studioResetLayers = () => {
      renderer?.reset()
      thumbRenderer?.reset()
      live.current.redraw?.()
    }
  }, [renderer, thumbRenderer])
  const thumbs = useMemo(
    () => (env && renderer && thumbRenderer ? makeThumbnailer(env, thumbRenderer, () => surfaceRef.current, () => renderer.pending()) : null),
    [env, renderer, thumbRenderer],
  )
  const imagesRef = useRef(images)
  imagesRef.current = images
  const ctx = useMemo(
    () => ({ thumbs: photosReady ? thumbs : null, images: imagesRef.current, imagesKey: photosReady ? `p${Object.keys(imagesRef.current).length}` : 'wait' }),
    [thumbs, photosReady],
  )
  // what's on the desk is called what it was saved as, or what it's made of
  const title = savedMatch ? savedMatch.name : deskName

  const label = (text, x, y) => (
    <div className="label" style={{ left: fit.x + x * fit.s, top: fit.y + y * fit.s - 22 }}>
      {text}
    </div>
  )
  const labels =
    view === 'envelope'
      ? [
          ['shelf', 'On the shelf', ENV_LAYOUT.shelf.x, 40],
          ['letter', 'The letter, open', ENV_LAYOUT.letter.x, ENV_LAYOUT.letter.y],
          ['front', 'The front', ENV_LAYOUT.front.x, ENV_LAYOUT.front.y],
          ['back', 'The back', ENV_LAYOUT.back.x, ENV_LAYOUT.back.y],
          ['open', 'Opening', ENV_LAYOUT.open.x, ENV_LAYOUT.open.y - 110],
          ['press', 'The flap, up close', ENV_LAYOUT.press.x, ENV_LAYOUT.press.y],
        ]
      : [
          ['shelf', 'On the shelf', LAYOUT.shelf.x, 40],
          ['letter', 'Open', LAYOUT.letter.x, LAYOUT.letter.y],
          ['card', 'The card', LAYOUT.card.x, LAYOUT.card.y],
          ['stamp', 'Stamp, 3×', LAYOUT.stamp.x, LAYOUT.stamp.y],
        ]
  const pageTabs = (
    <div className="seg pages" role="tablist">
      <button role="tab" aria-selected={page === 'studio'} onClick={() => go('studio')}>
        Studio
      </button>
      <button role="tab" aria-selected={page === 'saved'} onClick={() => go('saved')}>
        Saved{saved.length ? <span className="count">{saved.length}</span> : null}
      </button>
    </div>
  )

  return (
    <div className="studio" data-page={page}>
      <canvas ref={canvasRef} />
      {page === 'studio' ? (
        <>
          <Library ctx={ctx} catalogue={library} picked={picked} ways={ways} onPick={onPick} />
          <div className="head">
            {pageTabs}
            <div className="head-title" style={{ left: LIB_W + 28, right: SAVE_RIGHT + 120 }}>
              <h1 title={title}>{title}</h1>
            </div>
            <div className="head-desk" style={{ left: LIB_W + 28 }}>
              <div className="seg" role="tablist" aria-label="What's on the desk">
                <button role="tab" aria-selected={view === 'letter'} onClick={() => setView('letter')}>
                  Letters
                </button>
                <button role="tab" aria-selected={view === 'envelope'} onClick={() => setView('envelope')}>
                  Envelopes
                </button>
              </div>
              <div className="seg" role="tablist" aria-label="Views">
                {Object.entries(VIEWS[view]).map(([k, vw]) => (
                  <button key={k} role="tab" aria-selected={shown === k} onClick={() => setOnly(k)}>
                    {vw.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="head-save" style={{ right: SAVE_RIGHT }}>
              <button className={`save-toggle${savedMatch ? ' is-saved' : ''}`} aria-pressed={!!savedMatch} onClick={toggleSave} title={savedMatch ? 'Saved — click to unsave' : 'Save this set'}>
                {savedMatch ? (
                  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4.5 2.5h7a1 1 0 0 1 1 1v10l-4.5-3-4.5 3v-10a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
                  </svg>
                )}
                {savedMatch ? 'Saved' : 'Save'}
              </button>
            </div>
          </div>
          {env && labels.filter(([k]) => shown === 'all' || (shown === k && !(view === 'envelope' && k === 'shelf'))).map(([k, text, x, y]) => <div key={k}>{label(text, x, y)}</div>)}
          {env && view === 'envelope' && shown === 'motion' && (
            <>
              <MotionControls clock={clock} play={play} onChange={() => live.current.redraw?.()} onMode={setPlayMode} style={{ left: fit.x + VIEWS.envelope.motion.w * fit.s + 36, top: fit.y + 8 }} />
              <div
                className="read-pad"
                data-try={playMode === 'try' ? 'true' : 'false'}
                style={{ left: fit.x, top: fit.y, width: PHONE.w * fit.s, height: PHONE.h * fit.s, borderRadius: PHONE.radius * fit.s }}
                onPointerDown={(e) => {
                  if (play.mode !== 'try') return
                  e.currentTarget.setPointerCapture(e.pointerId)
                  play.down(e.clientY, e.timeStamp)
                  live.current.redraw?.()
                }}
                onPointerMove={(e) => {
                  if (play.mode !== 'try' || !e.buttons) return
                  const k = fit.s * (renderer?.sheet()?.scale || 1)
                  play.move(e.clientY, e.timeStamp, k, fit.s)
                  live.current.redraw?.()
                }}
                onPointerUp={(e) => {
                  if (play.mode !== 'try') return
                  play.up(e.timeStamp, performance.now())
                  live.current.redraw?.()
                }}
                onPointerCancel={(e) => {
                  if (play.mode !== 'try') return
                  play.up(e.timeStamp, performance.now())
                  live.current.redraw?.()
                }}
                onWheel={(e) => {
                  if (play.mode !== 'try' || play.phase !== 'sheet') return
                  play.scroller.wheel(e.deltaY * (e.deltaMode === 1 ? 16 : 1), fit.s * (renderer?.sheet()?.scale || 1))
                  live.current.redraw?.()
                }}
              />
            </>
          )}
          {env && view === 'envelope' && shown === 'shelf' && (
            <>
              <ShelfControls
                tune={shelfTune}
                onTune={tuneShelf}
                onReset={() => tuneShelf({ ...SHELF_TUNE })}
                style={{ left: fit.x + PHONE.w * fit.s + 36, top: fit.y + 8, maxHeight: box.h - fit.y - 24 }}
              />
              <div
                className="read-pad"
                style={{ left: fit.x, top: fit.y, width: PHONE.w * fit.s, height: PHONE.h * fit.s, borderRadius: PHONE.radius * fit.s, cursor: 'grab' }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  shelf.down(e.clientY, e.timeStamp)
                  live.current.redraw?.()
                }}
                onPointerMove={(e) => {
                  if (!shelf.dragging) return
                  shelf.move(e.clientY, e.timeStamp, fit.s, shelfTune)
                  live.current.redraw?.()
                }}
                onPointerUp={(e) => {
                  const tap = shelf.up(e.timeStamp, performance.now(), shelfTune)
                  if (tap) {
                    // the card under the finger, topmost first: to the middle
                    const x = (e.clientX - fit.x) / fit.s
                    const y = (e.clientY - fit.y) / fit.s
                    const hits = renderer?.shelfHits?.() || []
                    for (let i = hits.length - 1; i >= 0; i--) {
                      if (!inQuad(hits[i].quad, x, y)) continue
                      if (Math.abs(hits[i].d) > 0.5) shelf.settleTo(Math.round(shelf.s + hits[i].d), 0, performance.now())
                      break
                    }
                  }
                  live.current.redraw?.()
                }}
                onPointerCancel={(e) => {
                  shelf.up(e.timeStamp, performance.now(), shelfTune)
                  live.current.redraw?.()
                }}
                onWheel={(e) => {
                  shelf.wheel(e.deltaY * (e.deltaMode === 1 ? 16 : 1), fit.s, shelfTune, performance.now())
                  live.current.redraw?.()
                }}
              />
            </>
          )}
          {env && shown === 'read' && (
            <>
              <div
                className="read-pad"
                style={{ left: fit.x, top: fit.y, width: PHONE.w * fit.s, height: PHONE.h * fit.s, borderRadius: PHONE.radius * fit.s }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId)
                  scroller.down(e.clientY, e.timeStamp)
                  live.current.redraw?.()
                }}
                onPointerMove={(e) => {
                  if (!scroller.dragging) return
                  scroller.move(e.clientY, e.timeStamp, fit.s * (renderer?.sheet()?.scale || 1))
                  live.current.redraw?.()
                }}
                onPointerUp={(e) => {
                  scroller.up(e.timeStamp)
                  live.current.redraw?.()
                }}
                onPointerCancel={(e) => {
                  scroller.up(e.timeStamp)
                  live.current.redraw?.()
                }}
                onWheel={(e) => {
                  scroller.wheel(e.deltaY * (e.deltaMode === 1 ? 16 : 1), fit.s * (renderer?.sheet()?.scale || 1))
                  live.current.redraw?.()
                }}
              />
              <ReadingControls
                mailId={v.mail}
                onLetter={(id) => setDial({ mail: id })}
                style={{ left: fit.x + PHONE.w * fit.s + 36, top: fit.y + 8 }}
              />
            </>
          )}
          {note && (
            <div key={note.id} ref={noteRef} className="change-note" data-drawing="true" data-warn={note.needs ? 'true' : 'false'} role="status">
              <div className="cn-row">
                <span className="cn-title">{note.title}</span>
                {note.colour && <span className="cn-swatch" style={{ background: note.colour }} />}
                <span className="cn-value">{note.value}</span>
                <span className="cn-state">
                  <i />
                  <span className="cn-drawing">Drawing</span>
                  <span className="cn-drawn">Drawn</span>
                </span>
              </div>
              {note.needs && <div className="cn-sub cn-needs">Changes nothing yet: it shows only with {note.needs}.</div>}
              {note.moved && <div className="cn-sub">Switched to {note.moved}, where it shows.</div>}
            </div>
          )}
          {!env && <div className="loading">{error ? `Couldn’t start Skia: ${error}` : 'Loading Skia, fonts and paper…'}</div>}
        </>
      ) : (
        <>
          <div className="head">{pageTabs}</div>
          <SavedPage
            saved={saved}
            ctx={ctx}
            onOpen={(item) => {
              loadSaved(item)
              go('studio')
            }}
            onRename={(id, name) => {
              persist(saved.map((x) => (x.id === id ? { ...x, name, direction: { ...x.direction, name } } : x)))
              if (current.savedId === id) setCurrent((c) => ({ ...c, name }))
            }}
            onSend={sendSets}
            onUnsend={unsendSets}
            onDelete={deleteSets}
          />
        </>
      )}
      <div className="toast" data-on={toast ? 'true' : 'false'}>
        {toast}
      </div>
    </div>
  )
}
