// The Stamp Lab's ways of making new art stamps from the works David picked. A stamp design is a
// set of aspects — its picture (the work and its crop), its print, its colour, its inks, its frame
// and type, its shape, its finish, its words — and new ones come from looks that are already good:
//   LOOKS                 the looks a stamp can take, each a whole, restrained set of aspects as a
//                         real art stamp would have them (a gallery photogravure, the place set on
//                         the picture, a modern offset, a one-ink classic, an engraving, a duotone,
//                         a riso, a medallion, a souvenir, one that's been posted), in the work's own
//                         inks or real printing inks — never an orange, never a yellow tone
//   heroOf(a)             the look a work starts as on the board (one of the best, by the work),
//                         posted by a sender of its own (its words theirs)
//   suggest(d, locks, n)  n new ways of the design in the middle: the same work, in other looks
//                         and crops, from other senders, saying more or less — whatever's locked
//                         kept
// The words go on the picture (softened under them where they need it); a band of paper is a look
// of its own, never the default.
//   withAspect(d, k, src) one aspect taken from another design
// Aspects' fields can be a design's own (`palette`) or one of its dials (`params.process`).
import { artwork, titleOf } from '@app/src/look/art/library.js'
import { MAIL } from '@app/src/data/mail.js'
import { senderFor } from '@app/src/look/art/places.js'
import { ARTWORK_PARAMS, DEEP_INKS, INK_BLACK, PAPER, RISO_BLACK, RISO_INKS, TONE_INKS, artTemplate, deepInkOf, inksFor, ownPalette, toneInkOf, wholeOf } from '@app/src/look/posterArtworks.js'
import { POSTER_FORMATS } from '@app/src/look/posters.js'

/** The aspects of an art stamp, and the design fields each one is made of. */
export const ASPECTS = [
  { key: 'picture', label: 'Picture', fields: ['motif', 'art', 'params.zoom', 'params.cx', 'params.cy'] },
  { key: 'print', label: 'Print', fields: ['params.process', 'params.cell', 'params.shift', 'params.plates', 'params.angle', 'params.under'] },
  { key: 'colour', label: 'Colour', fields: ['params.sat', 'params.contrast', 'params.whiten', 'params.warm', 'params.fade', 'params.tint'] },
  { key: 'inks', label: 'Inks', fields: ['palette'] },
  { key: 'frame', label: 'Frame & type', fields: ['params.frame', 'params.line', 'backing', 'font', 'weight', 'typeScale'] },
  { key: 'shape', label: 'Shape', fields: ['format', 'outline', 'edge', 'margin', 'perf', 'rotation'] },
  { key: 'finish', label: 'Finish', fields: ['texture', 'params.age', 'params.cancel', 'params.cancelInk'] },
  { key: 'words', label: 'Words', fields: ['from', 'text', 'title', 'value', 'unit', 'city', 'sender', 'caption', 'imprint'] },
]
const FIELDS = Object.fromEntries(ASPECTS.map((a) => [a.key, a.fields]))
/** The aspects a look sets (the picture and the words are the work's and the sender's). */
export const VARIABLE = ['print', 'colour', 'inks', 'frame', 'shape', 'finish']

const getField = (d, f) => (f.startsWith('params.') ? (d.params || {})[f.slice(7)] : d[f])

/** One aspect of a design: just its fields. */
export function aspectOf(design, key) {
  const out = {}
  for (const f of FIELDS[key]) {
    const v = getField(design || {}, f)
    if (v === undefined) continue
    if (f.startsWith('params.')) out.params = { ...(out.params || {}), [f.slice(7)]: v }
    else out[f] = v
  }
  return out
}

/** `design` with aspect `key` taken from `src` (fields src hasn't got go back to the defaults). */
export function withAspect(design, key, src) {
  const out = { ...(design || {}), params: { ...((design || {}).params || {}) } }
  for (const f of FIELDS[key]) {
    const v = getField(src || {}, f)
    if (f.startsWith('params.')) {
      if (v !== undefined) out.params[f.slice(7)] = v
      else delete out.params[f.slice(7)]
    } else if (v !== undefined) out[f] = v
    else delete out[f]
  }
  return out
}

// --- chance ------------------------------------------------------------------------------------
function rng(seed) {
  let a = (seed >>> 0) || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const pick = (r, list) => list[Math.floor(r() * list.length)]
const round = (v, step) => Math.round(v / step) * step
const hashOf = (s) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// --- the looks ----------------------------------------------------------------------------------
export const PERFS = {
  classic: { hole: 1.5, pitch: 4.2, marginSize: 3.5 },
  fine: { hole: 0.8, pitch: 2.4, marginSize: 2.4 },
  souvenir: { hole: 1.5, pitch: 4.2, marginSize: 5.5 },
}
/** Papers: a stamp's white, a warm white, ivory. */
export const PAPERS = [PAPER, '#F6F1E7', '#F0EADB']
const plain = () => ({ grain: 0, breakup: 0, breakupScale: 1, screen: 0, screenSize: 1.2 })
// a look's own settings, everything else back to rest (so looks never stack)
const rest = { cell: 0.45, sat: 1.05, contrast: 1.04, fade: 0, tint: 0, warm: 0, line: 0, age: 0, cancel: 0, cancelInk: 0, shift: 0.18, under: 0 }
const at = (params) => ({ ...rest, ...params })

/** The looks: { key, label, weight, make(r, a) → the aspects it sets }. */
export const LOOKS = [
  {
    key: 'gallery',
    label: 'Gallery (words in a band)',
    weight: 0.7,
    make: (r, a) => ({
      params: at({ process: 0, frame: 0, line: r() < 0.35 ? 1 : 0 }),
      palette: inksFor(0, a, { ...ownPalette(a), ground: pick(r, PAPERS) }),
      font: pick(r, ['inter', 'inter', 'librecaslontext']),
      weight: 700,
      perf: PERFS.classic,
      margin: 'white',
      edge: 'perf',
      outline: 'rect',
      backing: 'soft',
      texture: plain(),
    }),
  },
  {
    key: 'place',
    label: 'The place on the picture',
    weight: 3,
    make: (r, a) => ({
      params: at({ process: 0, frame: 3, sat: 1.06, contrast: 1.05 }),
      palette: inksFor(0, a, ownPalette(a)),
      font: pick(r, ['spacegrotesk', 'inter']),
      weight: 600,
      perf: PERFS.fine,
      margin: 'white',
      edge: 'perf',
      outline: 'rect',
      backing: 'soft',
      texture: plain(),
    }),
  },
  {
    key: 'modern',
    label: 'Modern offset',
    weight: 2.4,
    make: (r, a) => ({
      params: at({ process: 1, frame: 1, cell: 0.42 }),
      palette: inksFor(1, a, ownPalette(a)),
      font: 'inter',
      weight: 700,
      perf: PERFS.fine,
      margin: r() < 0.5 ? 'white' : 'none',
      edge: r() < 0.35 ? 'serpentine' : 'perf',
      outline: 'rect',
      backing: 'soft',
      texture: plain(),
    }),
  },
  {
    key: 'oneink',
    label: 'One ink',
    weight: 2.2,
    make: (r, a) => {
      const ink = r() < 0.55 ? deepInkOf(a) : pick(r, DEEP_INKS.slice(1)).hex
      return {
        params: at({ process: 6, frame: pick(r, [1, 3, 4]), contrast: 1.08, sat: 1, line: r() < 0.4 ? 1 : 0 }),
        palette: { ground: pick(r, PAPERS), a: ink, b: toneInkOf(a), type: ink },
        font: pick(r, ['librecaslontext', 'fraunces', 'inter']),
        weight: 700,
        perf: PERFS.classic,
        margin: 'white',
        edge: 'perf',
        outline: 'rect',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
  {
    key: 'engraved',
    label: 'Engraved',
    weight: 2,
    make: (r, a) => {
      const ink = r() < 0.5 ? deepInkOf(a) : pick(r, DEEP_INKS).hex
      return {
        params: at({ process: 5, frame: pick(r, [1, 4, 4]), cell: 0.5, angle: round((r() - 0.5) * 0.8, 0.05), under: r() < 0.55 ? 0 : 0.35, contrast: 1.1, sat: 1 }),
        palette: { ground: pick(r, PAPERS), a: ink, b: toneInkOf(a), type: ink },
        font: pick(r, ['librecaslontext', 'fraunces']),
        weight: 700,
        perf: PERFS.classic,
        margin: 'white',
        edge: 'perf',
        outline: 'rect',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
  {
    key: 'duotone',
    label: 'Duotone',
    weight: 2.2,
    make: (r, a) => {
      const pal = r() < 0.5 ? inksFor(4, a, {}) : { ground: PAPER, a: INK_BLACK, b: pick(r, TONE_INKS).hex, type: INK_BLACK }
      return {
        params: at({ process: 4, frame: pick(r, [1, 3, 4]), contrast: 1.08, sat: 1 }),
        palette: { ...pal, type: INK_BLACK },
        font: pick(r, ['inter', 'spacegrotesk', 'librecaslontext']),
        weight: 650,
        perf: PERFS.fine,
        margin: 'white',
        edge: 'perf',
        outline: 'rect',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
  {
    key: 'riso',
    label: 'Riso',
    weight: 1.4,
    make: (r, a) => {
      // the work's own spot ink, or one of riso's quieter ones (the fluorescents are the panel's)
      const quiet = RISO_INKS.filter((i) => ['Blue', 'Teal', 'Green', 'Burgundy', 'Federal blue'].includes(i.name))
      const pal = r() < 0.6 ? inksFor(3, a, {}) : { ground: PAPER, a: RISO_BLACK, b: pick(r, quiet).hex, type: INK_BLACK }
      return {
        params: at({ process: 3, frame: pick(r, [1, 4]), shift: round(0.12 + r() * 0.15, 0.01), contrast: 1.06, sat: 1 }),
        palette: pal,
        font: 'spacegrotesk',
        weight: 600,
        perf: PERFS.fine,
        margin: 'white',
        edge: r() < 0.4 ? 'imperf' : 'perf',
        outline: 'rect',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
  {
    key: 'medallion',
    label: 'Medallion',
    weight: 1.2,
    make: (r, a) => {
      const process = pick(r, [0, 0, 6, 4])
      return {
        params: at({ process, frame: 1 }),
        palette: inksFor(process, a, ownPalette(a)),
        font: 'inter',
        weight: 700,
        perf: PERFS.fine,
        margin: 'white',
        edge: 'perf',
        outline: r() < 0.6 ? 'circle' : 'oval',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
  {
    key: 'souvenir',
    label: 'Souvenir',
    weight: 1.4,
    make: (r, a) => ({
      params: at({ process: pick(r, [0, 0, 1]), frame: 4, line: 1 }),
      palette: inksFor(0, a, { ...ownPalette(a), ground: pick(r, PAPERS) }),
      font: pick(r, ['librecaslontext', 'inter']),
      weight: 700,
      perf: PERFS.souvenir,
      margin: 'white',
      edge: 'perf',
      outline: 'rect',
      backing: 'soft',
      texture: plain(),
    }),
  },
  {
    key: 'posted',
    label: 'Posted',
    weight: 0.7,
    make: (r, a) => {
      const process = pick(r, [0, 1, 6])
      return {
        params: at({ process, frame: pick(r, [1, 4]), fade: round(0.08 + r() * 0.1, 0.01), age: round(0.1 + r() * 0.12, 0.01), cancel: 2, cancelInk: pick(r, [0, 2]) }),
        palette: inksFor(process, a, { ...ownPalette(a), ground: '#F6F1E7' }),
        font: 'inter',
        weight: 700,
        perf: PERFS.classic,
        margin: 'white',
        edge: 'perf',
        outline: 'rect',
        backing: 'soft',
        texture: plain(),
      }
    },
  },
]
const LOOK = Object.fromEntries(LOOKS.map((l) => [l.key, l]))

// --- who posted it, and what it says ------------------------------------------------------------
// what a stamp says, by how often a real one does
const SAYS = [
  ['sender', 3],
  ['place', 2.4],
  ['country', 2.4],
  ['value', 1.1],
  ['none', 0.7],
]
const weighted = (r, pairs) => {
  const total = pairs.reduce((t, p) => t + p[1], 0)
  let x = r() * total
  for (const [v, w] of pairs) if ((x -= w) <= 0) return v
  return pairs[pairs.length - 1][0]
}

// a look's aspects over a design, keeping what's locked
function applyLook(d, look, r, locks) {
  const a = artwork(d.art)
  const patch = look.make(r, a, d)
  let out = { ...d, params: { ...(d.params || {}) } }
  for (const k of VARIABLE) {
    if (locks[k]) continue
    out = withAspect(out, k, { ...out, ...patch, params: { ...out.params, ...(patch.params || {}) } })
  }
  // a round stamp is square; a rectangle keeps its format (the work's own, to begin with)
  if (!locks.shape) out.format = out.outline === 'circle' ? 'square' : d.format || (a && a.format) || 'portrait'
  return out
}

// a crop worth a stamp: all of it, or one of its details (not the closest: at a stamp's size a
// detail 3× in is a blur of paint)
function cropFor(r, d, a) {
  const details = ((a && a.details) || []).filter((x) => x[2] <= 2.25)
  if (details.length && r() < 0.55) {
    const [cx, cy, zoom] = pick(r, details)
    return { cx, cy, zoom }
  }
  return wholeOf(a, d)
}

/** The look a work starts as (on the board, and as its template): one of the best, by the work. */
export function heroOf(a) {
  const base = artTemplate(a)
  const heroes = ['place', 'modern', 'souvenir', 'place', 'oneink', 'duotone', 'engraved', 'modern', 'place', 'souvenir']
  const h = hashOf(String(a.id))
  const look = LOOK[heroes[h % heroes.length]]
  const r = rng(h)
  const d = applyLook(base, look, r, {})
  // posted by a sender of its own, saying what one of theirs would (now and then, nothing at all)
  const says = weighted(rng(h ^ 0x5bd1e995), SAYS)
  return { ...d, from: senderFor(a).id, text: says, params: { ...d.params, ...wholeOf(a, d) } }
}

/** The works as templates (the Artworks tab, the board): each in its hero look. */
export function artTemplates(picks) {
  return (picks || []).map((a) => ({ key: `art:${a.id}`, label: titleOf(a), design: heroOf(a) }))
}

/** Which work a design is of. */
export const templateKeyOf = (d) => (d && d.motif === 'artwork' ? `art:${d.art}` : null)

// a design as canonical JSON (whatever order its keys are in): two that print alike are equal
function canon(v) {
  if (Array.isArray(v)) return v.map(canon)
  if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])]))
  return v
}
export const keyOf = (d) => JSON.stringify(canon(d || {}))

/**
 * `n` suggested ways of `design`: the same work, each in another look (no two alike in a row),
 * at all of it or one of its details unless the picture's locked, whatever's locked kept.
 */
export function suggest(design, locks, n, seed) {
  const d = design || {}
  const a = artwork(d.art)
  if (!a) return []
  const r = rng(seed || Date.now())
  const pool = [...LOOKS]
  const chosen = []
  while (chosen.length < n + 2) {
    if (!pool.length) pool.push(...LOOKS.filter((l) => l.key !== chosen[chosen.length - 1].key))
    const total = pool.reduce((s, l) => s + l.weight, 0)
    let x = r() * total
    let i = 0
    for (; i < pool.length - 1; i++) if ((x -= pool[i].weight) <= 0) break
    chosen.push(pool.splice(i, 1)[0])
  }
  const out = []
  // senders for the row, none twice and every city its own (most of the mail is from Canada: a row
  // of eight from eight places)
  const shuffled = [...MAIL].sort(() => r() - 0.5).filter((m) => m.id !== d.from)
  const seenCity = new Set()
  const firsts = shuffled.filter((m) => !seenCity.has(m.city) && seenCity.add(m.city))
  const senders = [...firsts, ...shuffled.filter((m) => !firsts.includes(m))]
  chosen.forEach((look, i) => {
    let s = applyLook(d, look, r, locks)
    if (!locks.picture) s = { ...s, params: { ...s.params, ...cropFor(r, s, a) } }
    if (!locks.words) s = { ...s, from: i < 2 && d.from ? d.from : senders[i % senders.length].id, text: weighted(r, SAYS) }
    out.push(s)
  })
  const seen = new Set([keyOf(d)])
  return out.filter((x) => !seen.has(keyOf(x)) && seen.add(keyOf(x))).slice(0, n)
}

// --- names -------------------------------------------------------------------------------------
const PROCESS_NAMES = ['gravure', 'offset', 'screenprint', 'riso', 'duotone', 'engraved', 'one ink']
const FRAME_NAMES = ['', 'full', 'band', 'place', 'clean']

/** A short name for a design: its work, how it's printed, what's unusual about it. */
export function nameOf(design) {
  const d = design || {}
  const a = artwork(d.art)
  const p = d.params || {}
  const extra = [
    PROCESS_NAMES[Math.round(p.process || 0)],
    d.outline === 'circle' ? 'round' : d.outline === 'oval' ? 'oval' : FRAME_NAMES[Math.round(p.frame || 0)],
    (p.zoom || 1) > 1.3 ? 'detail' : '',
    p.fade > 0.3 ? 'faded' : '',
    p.tint > 0.3 ? 'tinted' : '',
    d.edge === 'serpentine' ? 'die-cut' : d.edge === 'imperf' ? 'imperforate' : '',
  ].filter(Boolean)
  const from = MAIL.find((m) => m.id === d.from)
  return `${a ? titleOf(a) : 'Artwork'} · ${[from ? from.city : '', ...extra].filter(Boolean).join(', ')}`
}

/** The shapes, labelled. */
export const FORMAT_LABELS = Object.fromEntries(Object.keys(POSTER_FORMATS).map((k) => [k, k[0].toUpperCase() + k.slice(1)]))
export { ARTWORK_PARAMS }
export { senderFor }
