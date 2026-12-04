// The prototype's stationery, picked from the studio by David, and mixed at random across the
// inbox: each mail comes in its own envelope, with its own stamp and its own letter paper.
//
//   envelopes  Blush vellum (Blush, Lilac, Sky), Glassine & gold (as designed, Smoke, Amber),
//              Parcel post, Archive, and Washi (as designed, Smoke, Sky, Amber) — all of them
//              fresh: less crinkled, foxed and aged than their studio recipes
//   stamps     mostly a poster stamp (posters.js: flat bold colour, a motif, the town and a
//              denomination), now and then the airmail label, its photo in full colour
//   letters    each sender's own stationery (letterStyles.js): its stock, a faint tint, one ink,
//              and its cut edge — on Parcel post's or Washi's paper character
//
// Each is [direction, colourway] (colourways.js; 0 is as designed). The mix is seeded, so it's the
// same every launch, and no two neighbours on the shelf come in the same envelope.

import { DIRECTIONS, PAPERS, hexRGB, resolve } from './direction.js'
import { letterFor } from './letterStyles.js'
import SENT from './stampDesigns.js'
import { withColourway } from './colourways.js'
import { resolveEnvelope } from './envelope.js'
import { ENVELOPE_TYPES } from './envelopeTypes.js'
import { CATEGORIES } from '../config.js'

export const ENVELOPE_LOOKS = [
  ['blushVellum', 0],
  ['blushVellum', 1],
  ['blushVellum', 4],
  ['glassineGold', 0],
  ['glassineGold', 2],
  ['glassineGold', 4],
  ['parcelPost', 0],
  ['archive', 0],
  ['washi', 0],
  ['washi', 2],
  ['washi', 3],
  ['washi', 4],
]
// the poster stamp (posters.js): a small poster printed in flat, bright inks on white perforated
// stamp paper — each sender's its own motif (a sun over the sea, a mountain, rings, blossom,
// modernist blocks, a patterned oval, a snowflake, a swallow), its own inks and denomination
export const POSTER_STAMP = {
  design: 'poster',
  portrait: 'color',
  palette: 'fixed',
  colorA: '#17171A',
  colorB: '#FFFFFF',
  size: 1.08,
  rotation: 0,
  postmark: false,
  stock: 'gummed',
  paperColor: '#FFFFFF',
  finish: 'matte',
  sheen: 0.12,
  metal: '#C9A54A',
  print: 'offset',
  age: 0,
}
// the airmail label, its sender's photo in full colour rather than washed in one ink
export const AIRMAIL_STAMP = { ...resolve(DIRECTIONS.airmail).stamp, portrait: 'color' }
// listed twice: two envelopes in three carry a poster, the rest the airmail label
export const STAMP_LOOKS = [
  { key: 'poster', stamp: POSTER_STAMP },
  { key: 'poster', stamp: POSTER_STAMP },
  { key: 'poster', stamp: POSTER_STAMP },
  { key: 'poster', stamp: POSTER_STAMP },
  { key: 'airmail', stamp: AIRMAIL_STAMP },
]
export const LETTER_LOOKS = [
  ['parcelPost', 0],
  ['washi', 0],
]

/**
 * One set: the letter from one direction, the envelope from another, the stamp from a third, each
 * in its colourway — as the studio's Library puts a set together. The envelope is on, and its
 * face is laid out as a mail list's row is: who it's from, what about, and when.
 */
// the stock each kind of stationery is: a typed letter on laid bond, a friend's stationery on soft
// cotton, a receipt on smooth bond, letterhead on linen, a newsletter on recycled stock
const STOCK = { typed: 'laid', stationery: 'cotton', receipt: 'bond', letterhead: 'linen', newsletter: 'recycled' }

const toHex = (c) => `#${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('')}`

// a stock in a tint: its colour the tint, its fibres as much darker than it as they were
function tinted(paper, hex) {
  const a = hexRGB(paper.color)
  const f = hexRGB(paper.fibre)
  const t = hexRGB(hex)
  return { ...paper, color: hex, fibre: toHex(t.map((v, i) => v * (f[i] / Math.max(0.05, a[i])))) }
}

// How much a see-through stock lets through: `seeThrough` of what it did as designed (1 as
// designed; the app's tuning panel sets it, config.js TUNING.seeThrough). Opaque stock is untouched.
const denser = (opacity, seeThrough) => (opacity < 0.97 ? 1 - (1 - opacity) * seeThrough : opacity)

export function composeLook(letter, envelope, stamp, ls = null, stock = {}) {
  const l = resolve(withColourway(DIRECTIONS[letter[0]], 'letter', letter[1]))
  const envDir = withColourway(DIRECTIONS[envelope[0]], 'envelope', envelope[1])
  const ed = resolve(envDir)
  const e = resolveEnvelope(envDir)
  const st = stamp.stamp ? { stamp: { ...resolve(DIRECTIONS.bond).stamp, ...stamp.stamp } } : resolve(withColourway(DIRECTIONS[stamp[0]], 'stamp', stamp[1]))
  // An email, printed: black ink, crisp, the paper's own character kept but quieter than a letter
  // writer's (fewer specks and fibres, a softer cloud), so it reads as a clean print on good stock.
  // On its own stationery (letterStyles.js): its stock in its tint, deckled only if it's torn so,
  // printed in its one ink — a typed letter struck by a ribbon, the rest printed.
  const base = ls ? tinted({ ...l.paper, ...PAPERS[STOCK[ls.style]] }, ls.tintHex) : l.paper
  const paper = { ...base, flecks: Math.min(base.flecks ?? 0, 0.18), fibres: (base.fibres ?? 0) * 0.55, grain: (base.grain ?? 0) * 0.7, formation: (base.formation ?? 0) * 0.65, tooth: (base.tooth ?? 0) * 0.8, laid: (base.laid ?? 0) * 0.6, chain: (base.chain ?? 0) * 0.6, linen: (base.linen ?? 0) * 0.7, deckle: ls ? (ls.edge === 'deckle' ? 0.8 : 0) : base.deckle }
  const type = ls
    ? { ...l.type, ink: ls.inkHex, style: ls.press, bleed: ls.press === 'typewriter' ? 0.3 : 0.08, weight: 400, noteInk: ls.penHex }
    : { ...l.type, ink: '#1C1C1C', style: 'print', bleed: Math.min(l.type.bleed ?? 0, 0.1), weight: 400 }
  return {
    name: `${DIRECTIONS[envelope[0]].name} · ${ls ? ls.label : DIRECTIONS[letter[0]].name}`,
    layout: 'letter',
    paper,
    finish: l.finish,
    light: l.light,
    type,
    stamp: st.stamp,
    // fresh stock: the crinkle, foxing and age that made them read old and faded, mostly gone;
    // and a see-through one denser, as asked (what shows through it is frosted: lib/frost.js)
    envelope: { ...e, opacity: denser(e.opacity ?? 1, stock.seeThrough ?? 1), crinkle: (e.crinkle ?? 0) * 0.35, foxing: (e.foxing ?? 0) * 0.3, age: (e.age ?? 0) * 0.3, ink: e.ink || ed.type.ink, foil: e.foil || ed.type.foil, enabled: true },
  }
}

// a small seeded generator (mulberry32): the same mix every time
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffled(n, rand) {
  const out = Array.from({ length: n }, (_, i) => i)
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const t = out[i]
    out[i] = out[j]
    out[j] = t
  }
  return out
}

// the envelope a mail's category comes in (config.js CATEGORIES), or null for a mail with none
function categoryLook(mail) {
  const cat = CATEGORIES.find((c) => c.key === mail.category)
  const type = cat && ENVELOPE_TYPES.find((t) => t.key === cat.envelope)
  return type && Array.isArray(type.look) ? type.look : null
}

/**
 * Each mail's set, by id: the envelopes dealt from a shuffled deck (every one before any comes
 * round again, and never the same twice in a row, round the loop too), the stamps and letter
 * papers at random. With `envelope` (a look, [direction, colourway]: one of look/envelopeTypes.js),
 * every mail comes in that envelope instead; its stamp, letter and words its own as ever (the deck
 * is still dealt, so the rest comes out the same); with 'category', each mail in its category's
 * (config.js CATEGORIES). `stock`: { seeThrough } (composeLook).
 * { [id]: { key, envelope, stamp, letter, direction } }
 */
export function mixLooks(mails, seed = 2611, envelope = null, stock = {}) {
  const rand = seeded(seed)
  // (the mail, or just its id)
  const list = mails.map((m) => (typeof m === 'string' ? { id: m } : m))
  const n = list.length
  const env = []
  while (env.length < n) {
    let deck = shuffled(ENVELOPE_LOOKS.length, rand)
    if (env.length && deck[0] === env[env.length - 1]) deck = deck.slice(1).concat(deck[0])
    env.push(...deck)
  }
  env.length = n
  // round the loop: the last isn't the first's twin
  if (n > 2 && env[n - 1] === env[0]) {
    const t = env[n - 1]
    env[n - 1] = env[n - 2]
    env[n - 2] = t
  }
  const out = {}
  const every = Array.isArray(envelope) && DIRECTIONS[envelope[0]] ? envelope : null
  const byCategory = envelope === 'category'
  list.forEach((mail, i) => {
    const envelope = every || (byCategory && categoryLook(mail)) || ENVELOPE_LOOKS[env[i]]
    // (a poster designed in the Stamp Lab is the one it gets)
    const pick = STAMP_LOOKS[Math.floor(rand() * STAMP_LOOKS.length)]
    const stamp = SENT && SENT[mail.id] ? STAMP_LOOKS.find((x) => x.key === 'poster') || pick : pick
    const letter = LETTER_LOOKS[Math.floor(rand() * LETTER_LOOKS.length)]
    const ls = letterFor(mail)
    out[mail.id] = { key: `${envelope.join(':')}|${stamp.key || stamp.join(':')}|${letter.join(':')}|${ls.style}:${ls.tint}:${ls.ink}:${ls.edge}`, envelope, stamp, letter, style: ls, direction: composeLook(letter, envelope, stamp, ls, stock) }
  })
  return out
}
