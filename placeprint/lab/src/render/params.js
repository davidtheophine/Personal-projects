// From a design and its place to the numbers each shader needs: line intervals (rounded to nice
// numbers so the legend can say "every 10 m"), colour ramps, the light at that moment. The same
// numbers come back for the words, so the legend says exactly what was drawn.
import { nice } from '../fields/grid.js'
import { bs, strandField } from '../fields/strands.js'
import { lightAt } from '../place/sky.js'
import { freezingLevel } from '../fields/column.js'

export const hex3 = (hex) => {
  const n = parseInt(String(hex || '#000000').replace('#', '').slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
// a colour in OKLab (Björn Ottosson's): mixing there keeps a gradient's middle as bright and as
// coloured as its ends, where mixing the screen's numbers greys it
export function oklab(hex) {
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const [r, g, b] = hex3(hex).map(lin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

// colour ramps: five stops, low to high. None of them orange. Strands' ramps also carry the colours
// the air tints them where the wind brings warmer air (warm: a pink) or colder (cold: a blue),
// picked to sit with the ramp.
export const RAMPS = {
  tide: { label: 'Tide', stops: ['#232A6E', '#2F5FB0', '#93BEE3', '#F2EBEE', '#D8668F'], warm: '#E2558D', cold: '#38A8E0' },
  glacier: { label: 'Glacier', stops: ['#14213D', '#27477A', '#5D8CC0', '#B9D3EA', '#F4F6FA'], warm: '#D96AA8', cold: '#3FA4F0' },
  dusk: { label: 'Dusk', stops: ['#1E1838', '#45306A', '#875192', '#C98BB2', '#F2D7E2'], warm: '#F06292', cold: '#5AA9E6' },
  moss: { label: 'Moss', stops: ['#1A2E22', '#2E4A35', '#4C6E4C', '#7C9D6C', '#B9CF9A'] }, // his terraces' sage greens
  sea: { label: 'Sea', stops: ['#0D2A45', '#1C5577', '#3A879C', '#8BC2C2', '#E1F0E6'], warm: '#E5739B', cold: '#2C7BD0' },
  dune: { label: 'Dune', stops: ['#3A3431', '#6A5E57', '#9F9083', '#CFC4B5', '#EFE9E0'] },
  ink: { label: 'Ink', stops: ['#101114', '#2A2C33', '#555862', '#9A9CA4', '#E9E9EC'], warm: '#D9486F', cold: '#3E8FD6' },
  rose: { label: 'Rose', stops: ['#2A1530', '#5E2A55', '#A4587F', '#DDA3B8', '#F7E4EA'] },
  mineral: { label: 'Mineral', stops: ['#1E2426', '#3D4A4C', '#6B7F7E', '#A9BBB6', '#E6EEEA'] },
  paper: { label: 'White', stops: ['#C9C9C5', '#D8D8D4', '#E5E5E2', '#F0F0ED', '#FBFBF9'], warm: '#E58BAE', cold: '#7FB2E5' },
  aurora: { label: 'Aurora', stops: ['#2A1B8C', '#5B3AD6', '#A44ACF', '#EC6BA9', '#FFD6EA'], warm: '#FF5FA2', cold: '#4FD4F2' },
  lagoon: { label: 'Lagoon', stops: ['#122A8F', '#1F64DB', '#22ABDD', '#6FE0CF', '#E2FBEE'], warm: '#FF6F9C', cold: '#3B5BFF' },
  iris: { label: 'Iris', stops: ['#1A1C66', '#3A43C4', '#7A78E6', '#C3B6F5', '#F7F2FF'], warm: '#F25FB5', cold: '#45C9E8' },
  berry: { label: 'Berry', stops: ['#3A0D40', '#7B1E6F', '#C6338F', '#EE78B6', '#FFE1EF'], warm: '#FF4D6D', cold: '#6A7BFF' },
  lacquer: { label: 'Lacquer', stops: ['#0B0A16', '#17132E', '#271D4C', '#3B2B70', '#56409A'], warm: '#D0458F', cold: '#2F86D9' },
  midnight: { label: 'Midnight', stops: ['#050A18', '#0A1733', '#12264F', '#1C386F', '#2B5193'], warm: '#B9478A', cold: '#38B6E0' },
  // more colours mixed into one: each stop a different hue, so the height (and the air) runs through several
  opal: { label: 'Opal', stops: ['#16236B', '#2E6BD6', '#4FC6D6', '#B79BF0', '#FFE3F1'], warm: '#FF5C9D', cold: '#2FD0FF' },
  prism: { label: 'Prism', stops: ['#1B1466', '#5A2BCF', '#D9419E', '#59C3EA', '#EFFFF8'], warm: '#FF4F8B', cold: '#3E6BFF' },
  bloom: { label: 'Bloom', stops: ['#2A0C52', '#7C21A6', '#E0559C', '#FFB2CF', '#E6F4FF'], warm: '#FF3F7F', cold: '#4AA8FF' },
  nacre: { label: 'Nacre', stops: ['#AEBDEB', '#CDB8EE', '#F1C7E2', '#C8ECEC', '#FFFFFF'], warm: '#F08DB8', cold: '#6FB4F0' },
  // more directions (2026-12-11): pale, monochrome, duotone and deep
  frost: { label: 'Frost', stops: ['#C9D6EE', '#D7E1F3', '#E6E4F5', '#F3EEF6', '#FFFFFF'], warm: '#E58BB2', cold: '#6FA8E8' },
  indigo: { label: 'Indigo', stops: ['#0A1230', '#1A2A6B', '#3651B8', '#8FA6E8', '#EEF2FF'], warm: '#E35C9C', cold: '#36B6E8' },
  heather: { label: 'Heather', stops: ['#2B1E3F', '#5A3F73', '#8E6FA6', '#C7B2D6', '#F3ECF6'], warm: '#E0709F', cold: '#6E9BE0' },
  mint: { label: 'Mint', stops: ['#0E3B3A', '#17706A', '#3FB59E', '#A7E8D2', '#F1FFF8'], warm: '#E77AA8', cold: '#2F7BE0' },
  storm: { label: 'Storm', stops: ['#1C2229', '#38424F', '#5F6E80', '#A3B1C2', '#E9EEF4'], warm: '#C9708F', cold: '#4F8FD6' },
  cobalt: { label: 'Cobalt', stops: ['#071A5E', '#0D3AB0', '#2F6BF0', '#8DB4FF', '#E8F0FF'], warm: '#F0609A', cold: '#38D0F0' },
  orchid: { label: 'Orchid', stops: ['#2E0B3D', '#6B1E86', '#B045C4', '#E59BE8', '#FBE8FB'], warm: '#FF5C8D', cold: '#6F8CFF' },
  sakura: { label: 'Sakura', stops: ['#5E2A4A', '#A34E7B', '#D98AAE', '#F5C6D8', '#FFF3F7'], warm: '#F0507F', cold: '#7C9CE8' },
  abyss: { label: 'Abyss', stops: ['#02070F', '#061A2E', '#0B3352', '#145075', '#2B7AA0'], warm: '#C2508A', cold: '#3FC8E8' },
  pearl: { label: 'Pearl', stops: ['#E2E4EE', '#E3E6F2', '#EFE7F1', '#E6F1EE', '#FAFAFA'], warm: '#E59BBA', cold: '#89B8E8' },
  violetice: { label: 'Violet ice', stops: ['#24105C', '#4F2BB5', '#7E6BEA', '#B9C7F7', '#F2FAFF'], warm: '#F25FB5', cold: '#45C9E8' },
  emerald: { label: 'Emerald', stops: ['#062A23', '#0D5945', '#198A68', '#5EC49A', '#CFF2DF'], warm: '#E06A9A', cold: '#3A86E0' },
  rosewood: { label: 'Rosewood', stops: ['#2A0F18', '#5C1F33', '#93365A', '#C9708F', '#F2C8D6'], warm: '#FF5577', cold: '#6E86E8' },
  slaterose: { label: 'Slate rose', stops: ['#2A2D3A', '#4D5066', '#807892', '#C1A6B9', '#F6E8EE'], warm: '#E07AA0', cold: '#6E9AD6' },
  tealplum: { label: 'Teal & plum', stops: ['#0A3D4A', '#186C78', '#4A6FA5', '#8A5BA8', '#E7C9EA'], warm: '#F0609A', cold: '#38B6E0' },
  polar: { label: 'Polar', stops: ['#0B1D33', '#1D4B73', '#5E95BF', '#C2DDF0', '#FFFFFF'], warm: '#E37CA8', cold: '#3FA4F0' },
  lavender: { label: 'Lavender', stops: ['#3A2F6B', '#6A5BB0', '#9C93DB', '#CFCBF1', '#F7F6FF'], warm: '#EE79B4', cold: '#5BB2EC' },
  seaglass: { label: 'Sea glass', stops: ['#18454A', '#2E7A78', '#6DB3A8', '#B9E0D3', '#F2FAF6'], warm: '#E888AE', cold: '#3D8CD8' },
  graphite: { label: 'Graphite', stops: ['#0F1012', '#24262B', '#3B3E46', '#5A5E69', '#8A8F9C'], warm: '#C65A8A', cold: '#4A92D6' },
  neonnight: { label: 'Neon night', stops: ['#0B0626', '#2A0D6E', '#6A1FC9', '#E03BC4', '#7FE7FF'], warm: '#FF4FA0', cold: '#4FE0FF' },
  reef: { label: 'Reef', stops: ['#071E4A', '#0B5D8F', '#16B2B8', '#9CEBD2', '#FCEBF5'], warm: '#F2609E', cold: '#3655F2' },
  chartreuse: { label: 'Chartreuse', stops: ['#0B2416', '#195A22', '#4E9A1C', '#B4E033', '#F6FFD6'], warm: '#F2609E', cold: '#3A6BF2' },
}
export const rampOf = (key) => RAMPS[key] || RAMPS.tide

// the ramps the strands offer, bright and dark
const RAMPS_FOR = {
  strands: ['aurora', 'opal', 'prism', 'bloom', 'reef', 'nacre', 'lagoon', 'iris', 'berry', 'lacquer', 'midnight', 'tide', 'glacier', 'dusk', 'sea', 'ink', 'paper', 'frost', 'indigo', 'heather', 'mint', 'storm', 'cobalt', 'orchid', 'sakura', 'abyss', 'pearl', 'violetice', 'emerald', 'rosewood', 'slaterose', 'tealplum', 'polar', 'lavender', 'seaglass', 'graphite', 'neonnight', 'chartreuse'],
  other: ['tide', 'glacier', 'dusk', 'moss', 'sea', 'dune', 'ink', 'rose', 'mineral', 'paper'],
}
export const rampsFor = (kind) => (RAMPS_FOR[kind] || RAMPS_FOR.other).map((k) => [k, RAMPS[k].label])

const STUDIO = { from: 'studio', az: 305, alt: 26, power: 0.9, warmth: 0.15, words: 'a lamp to the north-west' }

/** the light for a design at its moment: the real sky's, or the studio lamp */
export function lightFor(design) {
  const at = (design.snap && design.snap.at ? design.snap.at * 1000 : Date.now())
  const sky = design.place ? lightAt(design.place.lat, design.place.lon, at) : STUDIO
  return design.light === 'studio' ? STUDIO : sky
}

export function lightUniforms(L) {
  // the sheen's direction is the light's; its height is held between 4° and 40° (overhead light
  // washes a strand's glint out, and a light on the horizon only lights the very edge)
  const alt = (Math.max(4, Math.min(40, L.alt)) * Math.PI) / 180
  const az = (L.az * Math.PI) / 180
  const dir = [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)]
  const warm = L.warmth || 0
  const base = L.from === 'moon' || L.from === 'night' ? [0.78, 0.84, 1.0] : [1.0, 0.985 - 0.03 * warm, 0.965 - 0.07 * warm]
  return { uLight: dir, uLightCol: base.map((c) => c * L.power) }
}

/** the place's height range for colour and pushes: robust (2%–98%), never less than a few metres */
const heightRange = (t) => {
  const lo = Math.min(t.lo, t.hi - 4)
  return [lo, Math.max(t.hi, lo + 4), t.min, t.max]
}

// the switches, as the shaders count them
const COLOUR = { height: 0, warmth: 1, winds: 2, all: 3 }
const HEIGHT = { none: 0, relief: 1, frost: 2, lines: 3, shimmer: 4, raised: 5 }
const YOU = { none: 0, sparkle: 1, starglass: 2, lens: 3, dew: 4, holo: 5, prism: 6 }
// what each print can mark you with (the rest fall back to its first). He scrapped every ring,
// circle and brightness change (2026-12-14): the marks are now objects in the print
export const YOU_FOR = { strands: ['sparkle', 'starglass', 'lens', 'dew', 'holo', 'prism', 'none'] }

/** the words' boxes for the shader: up to four rects (art coords, y up), each easing the lines under it */
function quietUniforms(quiet, amount = 1) {
  const list = (Array.isArray(quiet) ? quiet : []).map((q) => (q && q.rect) || q).filter((r) => Array.isArray(r) && r.length === 4).slice(0, 4)
  const flat = new Float32Array(16)
  list.forEach((r, i) => flat.set(r, i * 4))
  return { uQuiet: flat, uQuietN: list.length, uQuietAmt: list.length ? amount : 0 }
}

/** where frost lies: the freezing level from the column over the place, or from the 2 m warmth there */
function frostLine(design, fields, terrain) {
  const fz = freezingLevel(design.snap && design.snap.col)
  if (fz != null) return Math.max(0, fz)
  const c = Math.floor(fields.n / 2)
  const t = fields.sky[(c * fields.n + c) * 4]
  if (!Number.isFinite(t)) return null
  const ground = terrain.data[Math.floor(terrain.m / 2) * terrain.n + Math.floor(terrain.n / 2)] || 0
  return Math.max(0, ground + t / 0.0065)
}

/** how much the relief's slopes are lifted: the steep end of the place's slopes (its 95th centile) reads as ~30° */
function reliefLift(SF, squareM) {
  if (SF.lift) return SF.lift
  const n = SF.n
  const D = SF.data2
  const s = []
  for (let j = 2; j < n - 2; j += 3)
    for (let i = 2; i < n - 2; i += 3) {
      const k = j * n + i
      const gx = (D[(k + 1) * 4 + 3] - D[(k - 1) * 4 + 3]) * (n / 2) / squareM
      const gy = (D[(k + n) * 4 + 3] - D[(k - n) * 4 + 3]) * (n / 2) / squareM
      s.push(Math.hypot(gx, gy))
    }
  s.sort((a, b) => a - b)
  const p95 = s[Math.floor(s.length * 0.95)] || 0
  SF.lift = Math.min(40, 0.6 / Math.max(p95, 1e-4))
  return SF.lift
}

/**
 * You are the middle of the square: every print is centred on its place (with Here, on you). The
 * mark sits there: a sparkle, a star in glass, a lens, a dew drop, a hologram or a prism (shaders.js
 * YOU). uYouF: the strands' phase at you and its slope (per field unit), so a sparkle's rays can run
 * along them; uYouR: the mark's size (field units).
 */
function youUniforms(design, SF, lines, kind) {
  const list = YOU_FOR[kind]
  const mode = list.includes(design.you) ? design.you : list[0]
  const R = 0.016 * (design.youScale || 1) // the mark's size, field units: about a fiftieth of the print across (larger only in the lab's close-up tiles)
  const out = { uYouMode: YOU[mode], uYouF: [0, 0, 0, 0], uYouR: [R, 0] }
  if (!SF) return out
  const e = 1 / SF.n
  const run = (x, y) => bs(SF.data, SF.n, 0, x, y) * lines
  const gx = (run(0.5 + e, 0.5) - run(0.5 - e, 0.5)) / (2 * e)
  const gy = (run(0.5, 0.5 + e) - run(0.5, 0.5 - e)) / (2 * e)
  out.uYouF = [run(0.5, 0.5), gx, gy, Math.hypot(gx, gy)]
  return out
}

export function paramsFor(design, scene, opts) {
  const { terrain, fields } = scene
  const [lo, hi, min, max] = heightRange(terrain)
  const L = lightFor(design)
  const light = lightUniforms(L)
  const view = opts.view || { x: 0.5, y: 0.5, zoom: 1 }
  const u = {
    uRes: [opts.width, opts.height],
    uView: [view.x, view.y, view.zoom],
    uDpr: opts.dpr || 1,
    uHn: [terrain.n, terrain.m],
    uHs: [lo, hi, min, max],
    uFn: fields.n,
    uTilt: opts.tilt || [0, 0],
    uSheen: design.sheen ?? 0.6,
    uSeed: 0.37,
    uLayer: opts.layer || 0, // one level on its own (shaders.js uLayer), for the release page's levels
    // (plus-lighter words let the print through their letters: the strands keep all their detail there)
    ...quietUniforms(opts.quiet, design.blend === 'normal' ? 1 : 0),
    ...light,
  }
  const ramp = rampOf(design.ramp).stops.map(hex3)
  u.uRamp = ramp
  const tSpan = Math.max(6, fields.temp.max - fields.temp.min)
  const tMid = (fields.temp.max + fields.temp.min) / 2
  // cold places lean to the ramp's cold end, warm ones to its warm end
  const lean = Math.max(-0.22, Math.min(0.22, (tMid - 10) / 45)) * tSpan
  const tRange = [tMid - tSpan / 2 - lean, tMid + tSpan / 2 - lean]
  const facts = { light: L, heightRange: [min, max], tRange }
  const kind = design.kind

  let textures = null
  if (kind === 'strands') {
    const target = design.lines ?? 460
    const psiSpan = Math.max(1e-6, fields.psi.hi - fields.psi.lo) * (2 / 3) // the poster shows the middle two thirds
    const SF = strandField(terrain, fields, { bend: design.ground ?? 0.25, smear: design.smear ?? 0.45, lo, hi, tRange, psiSpan })
    const d = fields.windDir
    const R = rampOf(design.ramp)
    const squareM = fields.cell * fields.n
    const fz = frostLine(design, fields, terrain)
    const heightMode = HEIGHT[design.height] ?? HEIGHT.relief
    const lineStep = nice(Math.max(1, (hi - Math.max(lo, 0)) / 7))
    Object.assign(u, {
      uSFn: [SF.n, SF.n],
      uLines: target,
      uWidth: design.weight ?? 1,
      uInk: hex3(design.ink),
      uWindDir: [Math.cos(d), Math.sin(d)],
      uRain: design.dashes === false ? 0 : 1,
      uRelief: 0.18,
      uFray: design.index === false ? 0 : 1,
      uCrisp: design.crisp ?? 0.6,
      uGlints: design.glints ?? 0.5,
      uPolish: design.polish ?? 0.7,
      uRampOK: R.stops.map(oklab),
      uWarmOK: oklab(R.warm || '#E2558D'),
      uColdOK: oklab(R.cold || '#38A8E0'),
      uColourMode: COLOUR[design.colour] ?? 0,
      uHeightMode: heightMode,
      // the square across (m), how much the relief is lifted (so a gentle place still shows its hills,
      // and a steep one doesn't go black), the frost line (m), the height lines' step (m)
      uGround: [squareM, reliefLift(SF, squareM), fz ?? 1e9, lineStep],
      ...youUniforms(design, SF, target, 'strands'),
    })
    textures = { uSF: SF, uSD: { key: SF.key, n: SF.n, data: SF.data2 } }
    Object.assign(facts, {
      linesAcross: target,
      bend: SF.bend,
      adv: SF.adv,
      frostLine: heightMode === HEIGHT.frost && fz != null && fz < max ? fz : null,
      lineStep: heightMode === HEIGHT.lines ? lineStep : null,
    })
  }
  return { uniforms: u, facts, textures }
}
