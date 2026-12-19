// The film's prints, made by the release page's own recipe: BASE, COLOURS, LAYOUTS and make() in
// app/main.jsx, copied here because main.jsx draws the page as soon as it's imported (keep the two
// in step). One change: every print here has the star in glass (the release page gives it to where
// you are), so the film cuts on one and the same star.
import { STRAND_INKS } from '../src/asset/looks.js'
import { example } from '../src/asset/places.js'
import { sceneFor, withSnap } from '../src/asset/scene.js'
import { drawWithWords } from '../src/asset/prints.js'
import { drawWords } from '../src/asset/words.jsx'
import { FONTS } from '../src/asset/type.js'
import { Engine } from '../src/render/engine.js'
import { isFilmPlace } from './places.js'

// the film's own places (film/places.js: id → the place and the reaches it's baked at), for the film
// to name; designOf() takes their ids as it takes the product's
export { FILM_PLACES } from './places.js'

export const BASE = { nameSize: 1, kind: 'strands', lines: 800, weight: 0.6, ground: 0.44, smear: 0.6, crisp: 0.5, glints: 0.65, polish: 0.55, dashes: true, index: true, height: 'raised', light: 'sky', face: 'glyphic', small: 'weather', arrange: 'split', big: 'none', title: '' }
export const COLOURS = [
  { key: 'abyss', label: 'Abyss', look: { ramp: 'abyss', ink: STRAND_INKS.Ice, colour: 'winds', sheen: 0.55 } },
  { key: 'polar', label: 'Polar', look: { ramp: 'polar', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', sheen: 0.5 } },
  { key: 'lagoon', label: 'Lagoon', look: { ramp: 'lagoon', ink: STRAND_INKS.White, colour: 'winds', height: 'frost', sheen: 0.25 } },
  { key: 'reef', label: 'Reef', look: { ramp: 'reef', ink: STRAND_INKS.White, colour: 'winds', sheen: 0.6 } },
  { key: 'emerald', label: 'Emerald', look: { ramp: 'emerald', ink: STRAND_INKS.Paper, colour: 'winds', sheen: 0.7 } },
  { key: 'chartreuse', label: 'Chartreuse', look: { ramp: 'chartreuse', ink: STRAND_INKS.White, colour: 'winds', sheen: 0.6 } },
  { key: 'berry', label: 'Berry', look: { ramp: 'berry', ink: STRAND_INKS.Blush, colour: 'winds', sheen: 0.6 } },
  { key: 'dusk', label: 'Dusk', look: { ramp: 'dusk', ink: '#FFFFFF', colour: 'winds', height: 'raised', sheen: 0.55, lines: 770, weight: 0.3, smear: 0.7, crisp: 1, glints: 0.35, polish: 0.3 } },
  { key: 'aurora', label: 'Aurora', look: { ramp: 'aurora', ink: STRAND_INKS.Blush, colour: 'winds', sheen: 0.6 } },
  { key: 'pearl', label: 'Pearl', look: { ramp: 'pearl', ink: '#141A3D', colour: 'winds', height: 'shimmer', sheen: 0.6 } },
]
export const LAYOUTS = [
  { key: 'line', label: 'One line', words: { arrange: 'split' } },
  { key: 'monument', label: 'Monument', words: { arrange: 'monument' } },
  { key: 'sentence', label: 'Sentence', words: { arrange: 'sentence', nameSize: 0.75 } },
]
export const colourOf = (key) => COLOURS.find((c) => c.key === key) || COLOURS[2]

// a film place's bake (film/places/<id>-<reach>.json, scripts/film-places.mjs), fetched once, as
// example() fetches the product's
const filmLoaded = new Map()
function filmPlace(id, reach) {
  const key = `${id}-${reach}`
  if (!filmLoaded.has(key)) {
    const p = fetch(`/film/places/${key}.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    filmLoaded.set(key, p)
  }
  return filmLoaded.get(key)
}

/** a print of one of the baked places (the film's own first, then the product's examples), in a
 * colourway and a layout, as the release page makes it */
export async function designOf(id, reach, colour = 'lagoon', layout = 'sentence') {
  const ex = (isFilmPlace(id, reach) && (await filmPlace(id, reach))) || (await example(id, reach))
  if (!ex) throw new Error(isFilmPlace(id, reach) ? `${id}-${reach} isn't baked yet: node scripts/film-places.mjs` : `no baked example ${id}-${reach}`)
  const words = (LAYOUTS.find((l) => l.key === layout) || LAYOUTS[0]).words
  return { ...BASE, ...colourOf(colour).look, ...words, you: 'starglass', place: ex.place, reach: ex.reach, snap: ex.snap }
}

/** the print's faces, loaded (the words are measured, so they come first) */
export const fontsReady = () => Promise.all(FONTS.map((f) => document.fonts.load(`${f.weight} 40px "${f.family}"`)))

export const canvasOf = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
// one engine for every print the film draws (a browser keeps only so many WebGL contexts alive)
let engine = null
export const engineOf = () => engine || (engine = new Engine(canvasOf(8, 8), { preserve: true }))
const WHOLE = { x: 0.5, y: 0.5, zoom: 1 }

/**
 * The print with its words, drawn exactly as the levels draw their print (app/levels-art.js
 * paperArt): at the same size, dpr and ink the two are the same picture, so the film can hand over
 * from its own flat print to the 3D one without a step. inked: { fills, ink } to set the words with
 * (else their own, measured on this print).
 */
export async function poster(design, { W, H, dpr, inked = null }) {
  const scene = await sceneFor(design, 768)
  const d = withSnap(design, scene)
  const eng = engineOf()
  const { P, layout, ink, fills } = drawWithWords(eng, d, scene, { width: W, height: H, dpr, view: WHOLE, tilt: [0, 0] })
  const canvas = canvasOf(W, H)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(eng.canvas, 0, 0)
  drawWords(ctx, layout, (inked && inked.fills) || fills, (inked && inked.ink) || ink, W / layout.w)
  return { canvas, layout, ink, fills, scene, design: d, wind: P.uniforms.uWindDir, facts: P.facts }
}

