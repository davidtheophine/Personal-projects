// The words printed on a print, laid out the way a poster is: the name set big at the foot,
// printed straight onto the picture, with the coordinates, the moment and a short legend under it
// saying what drives what. The lines ease off under the words (the "quiet" rect, drawn by the
// shader) and the ink is picked from what's actually under them.
//
// Units: a poster is 1000 × 1500.
import { useId } from 'react'
import { dms } from '../place/region.js'
import { FACES, GEIST, GEIST_LIGHT, NUM, SMALL, SMALL_BOLD, capOf, faceOf, figOf, fit, flowAt, inkOf, linesAt, widthOf, wrap } from './type.js'

// --- numbers in plain words ---
const COMPASS8 = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8]
export function momentOf(at, tz) {
  const d = new Date(at * 1000)
  const opt = (o) => {
    try {
      return new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'UTC', ...o }).format(d)
    } catch {
      return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d)
    }
  }
  const zone = (() => {
    try {
      return new Intl.DateTimeFormat('en-US', { timeZone: tz || 'UTC', timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName')?.value || ''
    } catch {
      return 'UTC'
    }
  })()
  return {
    date: opt({ day: 'numeric', month: 'short', year: 'numeric' }),
    day: opt({ weekday: 'short', day: 'numeric', month: 'short' }),
    time: opt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
    zone,
  }
}
const lightWords = (L) => (L.from === 'studio' ? 'a lamp to the north-west' : L.from === 'night' ? 'the night sky' : L.from === 'moon' ? `the moon, ${Math.round(L.alt)}° up` : L.alt < 1 ? 'the sun, just set' : `the sun, ${Math.round(L.alt)}° up`)
const nameOfPlace = (design) => (design.title && design.title.trim()) || (design.place && design.place.name) || 'Somewhere'
const subOfPlace = (p) => [p.admin, p.country].filter((x) => x && x !== p.name).join(', ')

// --- the posters ---
const MARGIN = 72
function posterLegend(design, facts, readings) {
  const L = facts.light
  if (design.kind === 'strands') {
    const first = `Strands follow the wind, closer where it’s faster · ${Math.round(readings.wind)} km/h from the ${COMPASS8(readings.windFrom)} here`
    const cloud = readings.cloud
    const sky = L.from === 'studio' || !Number.isFinite(cloud) ? '' : cloud < 35 ? ', sharp under a clear sky' : `, soft under ${Math.round(cloud)}% cloud`
    const rain = design.dashes !== false && readings.rainChance >= 15 ? ' · shorter where rain is likely' : ''
    const fray = design.index !== false && Number.isFinite(readings.gust) && readings.gust > readings.wind + 12 ? ` · frayed where it gusts to ${Math.round(readings.gust)} km/h` : ''
    const colour = {
      warmth: 'the warmth',
      winds: 'the height, pink where the wind brings warmer air, blue colder',
      all: 'the height and warmth, pink where the wind brings warmer air, blue colder',
    }[design.colour] || 'the height'
    const height = heightWords(design, facts)
    const you = youWords(design, facts)
    return [first + fray, `Colour: ${colour}${height ? ` · ${height}` : ''}`, `Shine: ${lightWords(L)}${sky}${rain}${you ? ` · ${you}` : ''}`]
  }
  return []
}
const fmtM = (v) => (v >= 1000 && v % 1000 === 0 ? `${v / 1000} km` : `${Number(v.toFixed(v < 10 ? 1 : 0))} m`)
// how the height shows on Strands, besides the colours
function heightWords(design, facts) {
  const mode = design.height || 'raised'
  if (mode === 'raised') return 'the higher, the more they stand out'
  if (mode === 'frost') return facts.frostLine != null ? `frost above ${fmtM(Math.round(facts.frostLine / 10) * 10)}` : ''
  if (mode === 'lines') return facts.lineStep ? `a thread every ${fmtM(facts.lineStep)} of height` : ''
  if (mode === 'shimmer') return 'the shine turns colour with the height'
  if (mode === 'relief') return 'light on the slopes'
  return ''
}
// the mark in the middle: the place (with Here, you)
function youWords(design) {
  const p = design.place
  const who = p && p.here ? 'you' : (p && p.name) || 'the place'
  const mode = design.you || 'sparkle'
  return { sparkle: `the sparkle: ${who}`, starglass: `the star in glass: ${who}`, lens: `the lens: ${who}`, dew: `the dew drop: ${who}`, holo: `the hologram: ${who}`, prism: `the prism: ${who}` }[mode] || ''
}

// the small print: the weather (default), all of it, or none. Old designs had legend: true/false
export const smallOf = (d) => d.small || (d.legend === false ? 'none' : 'weather')
function weatherLine(r, parts = ['temp', 'wind']) {
  const out = []
  if (parts.includes('temp') && Number.isFinite(r.temp)) out.push(`${Math.round(r.temp)} °C`)
  if (parts.includes('wind') && Number.isFinite(r.wind)) out.push(r.wind < 1.5 ? 'still air' : `wind ${Math.round(r.wind)} km/h from the ${COMPASS8(r.windFrom)}`)
  return out.join('  ·  ')
}
const DIR8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const dirOf = (deg) => DIR8[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
// the wind in words, on the Beaufort scale
function breezeOf(kmh) {
  const B = [[2, 'still air'], [6, 'a breath of air'], [12, 'a light breeze'], [20, 'a gentle breeze'], [29, 'a moderate breeze'], [39, 'a fresh breeze'], [50, 'a strong breeze'], [62, 'a near gale'], [75, 'a gale'], [89, 'a strong gale'], [1e9, 'a storm']]
  return B.find(([v]) => kmh < v)[1]
}
// the sky's word: what Open-Meteo calls it, else from the cloud
function skyOf(r) {
  if (r.weather) return r.weather
  if (!Number.isFinite(r.cloud)) return ''
  return r.cloud < 20 ? 'clear' : r.cloud < 60 ? 'partly cloudy' : r.cloud < 90 ? 'mostly cloudy' : 'overcast'
}
const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t)
/** a paragraph set ragged right, as big as fits in maxLines (and under maxH): → { lines, size } */
function flow(text, f, maxW, max, min, maxLines, maxH = 1e9, lead = 1.04, ls = 0) {
  const words = String(text).split(/\s+/).filter(Boolean)
  for (let s = max; s >= min; s -= 1) {
    const lines = []
    let line = ''
    let ok = true
    for (const w of words) {
      const next = line ? `${line} ${w}` : w
      if (widthOf(next, f, s, ls) <= maxW) line = next
      else {
        if (!line || widthOf(w, f, s, ls) > maxW) { ok = false; break }
        lines.push(line)
        line = w
      }
    }
    if (line) lines.push(line)
    if (ok && lines.length <= maxLines && lines.length * s * lead <= maxH) return { lines, size: s }
  }
  // too long for its room even at min: at min (or smaller, so its longest word fits), on more lines
  const longest = words.reduce((a, b) => (widthOf(a, f, min, ls) >= widthOf(b, f, min, ls) ? a : b), '')
  const size = Math.min(min, fit(longest, f, maxW, min, 2, ls))
  return { lines: flowAt(text, f, maxW, size, ls), size }
}
const degrees = (t) => `${Math.round(t) < 0 ? '−' : ''}${Math.abs(Math.round(t))}°`

// where the name goes, and where the temperature is set big (if it is), and how big
export const ARRANGE = {
  foot: ['The foot', 'The name at the foot, the weather under it'],
  split: ['Name and weather', 'The name at the foot on the left, the weather on the right, on one line with it'],
  centre: ['Centred', 'The name and the weather centred at the foot'],
  masthead: ['Masthead', 'The name across the top, the weather under it; the foot left to the picture'],
  // whole compositions: each sets the place and its weather together, and the big temperature
  // option has no say
  monument: ['Monument', 'The name as big as the width allows, centred just under the mark, the weather under it'],
  horizon: ['Horizon', 'One line across the middle: the name on the left, the temperature on the right, on one baseline'],
  spine: ['Spine', 'The name runs up the left edge, the height of the print; the weather stacked at the foot on the right'],
  sentence: ['Sentence', 'The place and its weather as one sentence, set big across the top'],
  corners: ['Corners', 'The name and the temperature across the top, the sky, the wind and the hour in the foot corners'],
  numeral: ['Numeral', 'The temperature as the poster, enormous at the top; the name at the foot'],
  banner: ['Banner', 'The name across the full width at the top, the weather in three columns under it'],
  weather: ['Weather first', 'The sky’s word as the headline at the foot, the place and its temperature above it'],
}
export const COMPOSED = new Set(['monument', 'horizon', 'spine', 'sentence', 'corners', 'numeral', 'banner', 'weather'])
export const BIG = {
  none: ['None', 'The temperature in the small line, with the wind'],
  tl: ['Top left', 'The temperature big in the top left, the wind under it'],
  tc: ['Top', 'The temperature big at the top, centred'],
  tr: ['Top right', 'The temperature big in the top right'],
  bl: ['Bottom left', 'The temperature big at the foot on the left; the name moves to the right'],
  bc: ['Bottom', 'The temperature big at the foot, centred; the name moves to the top'],
  br: ['Bottom right', 'The temperature big at the foot on the right, the name on the left'],
}
// old designs said where the big temperature was in the layout itself
const OLD_BIG = { reading: 'tl', corner: 'tr', numeral: 'bl' }
export const arrangeOf = (d) => (ARRANGE[d.arrange] ? d.arrange : 'foot')
export const bigOf = (d) => (BIG[d.big] ? d.big : OLD_BIG[d.arrange] || 'none')
// the big temperature is a step on a scale from the name, never a size of its own: bigSize 1 sets
// it at twice the name, the slider from 1.2× to 2.6×
export const RATIO = 2
export const ratioOf = (d) => Math.max(1.2, Math.min(2.6, RATIO * (d.bigSize ?? 1)))

// --- the pieces he can size: a click on one on the print picks it, its dial sizes it. Each is a
// multiple of the size the layout gives it (1: as laid out); the page's check below keeps it on the page ---
export const PIECES = {
  name: { label: 'The name', field: 'nameSize' },
  big: { label: 'The temperature', field: 'bigSize' },
  head: { label: 'The sky', field: 'headSize' },
  small: { label: 'The small print', field: 'smallSize' },
}
export const SIZE_FIELDS = Object.values(PIECES).map((p) => p.field)
export const sizesOf = (d) => Object.fromEntries(Object.entries(PIECES).map(([k, p]) => [k, Number.isFinite(d[p.field]) && d[p.field] > 0 ? d[p.field] : 1]))
/** does the big temperature here step from the name (the four arrangements), or size on its own */
export const ratioed = (d) => !COMPOSED.has(arrangeOf(d)) || smallOf(d) === 'full'
const LOW = { name: 0.4, big: 0.4, head: 0.4, small: 0.6 }
const HIGH = 3
const lowOf = (piece, d) => (piece === 'big' && ratioed(d) ? 0.6 : LOW[piece])

// a block of lines at his size: the lines the layout fitted (auto) as they are at 1; bigger or
// smaller, the same breaks while they fit the width, more lines where they don't
function scaled(auto, m, text, f, width, ls, most = 4) {
  if (Math.abs(m - 1) < 1e-6) return auto
  const size = auto.size * m
  if (auto.lines.every((l) => widthOf(l, f, size, ls) <= width + 0.5)) return { lines: auto.lines, size }
  return { lines: linesAt(text, f, width, size, ls, most), size }
}
// how far a line's descenders reach (as much as matters: a long tail can come close to the line below)
const descOf = (text, f, size, ls) => Math.min(inkOf(text, f, size, ls).descent, 0.12 * size)

// a line's ink (layout units, y down) and its body (the descenders only as far as matters), by its
// anchor; a turned line (the Spine) turns its boxes with it
function boxesOf(t) {
  const k = inkOf(t.text, t.f, t.size, t.ls || 0)
  const start = t.anchor === 'end' ? t.x - k.w : t.anchor === 'middle' ? t.x - k.w / 2 : t.x
  const full = { x0: start + k.left, x1: start + k.right, top: t.y - k.ascent, bottom: t.y + k.descent }
  const core = { ...full, bottom: t.y + Math.min(k.descent, 0.12 * t.size) }
  if (t.rot !== -90) return { full, core }
  // turned a quarter to read upwards about (x, y): along the line becomes up, under it becomes right
  const turn = (b) => ({ x0: t.x + (b.top - t.y), x1: t.x + (b.bottom - t.y), top: t.y - (b.x1 - t.x), bottom: t.y - (b.x0 - t.x) })
  return { full: turn(full), core: turn(core) }
}
// each group of lines' box, as an art rect (0..1, y up), a little bigger than the letters: the
// strands ease off there (only there, so no block shows), and the ink is read from under it
function quietOf(items) {
  const groups = new Map()
  for (const t of items) {
    const w = widthOf(t.text, t.f, t.size, t.ls || 0)
    const x0 = t.anchor === 'end' ? t.x - w : t.anchor === 'middle' ? t.x - w / 2 : t.x
    let b = { x0, x1: x0 + w, top: t.y - t.size * (t.role === 'big' ? figOf(t.f) : capOf(t.f)), bottom: t.y + t.size * (t.role === 'big' ? 0.04 : 0.22) }
    if (t.rot === -90) b = { x0: t.x + (b.top - t.y), x1: t.x + (b.bottom - t.y), top: t.y - (b.x1 - t.x), bottom: t.y - (b.x0 - t.x) }
    const pad = 4 + 0.08 * t.size
    const g = groups.get(t.group) || { x0: 1e9, x1: -1e9, top: 1e9, bottom: -1e9 }
    groups.set(t.group, { x0: Math.min(g.x0, b.x0 - pad), x1: Math.max(g.x1, b.x1 + pad), top: Math.min(g.top, b.top - pad), bottom: Math.max(g.bottom, b.bottom + pad * 0.6) })
  }
  return [...groups.entries()].slice(0, 4).map(([group, g]) => ({ group, rect: [Math.max(0, g.x0) / 1000, Math.max(0, 1500 - g.bottom) / 1500, Math.min(1000, g.x1) / 1000, Math.min(1500, 1500 - g.top) / 1500] }))
}

// --- the compositions: the place and its weather set together, each a poster of its own. The same
// three faces throughout: the name's face, Geist Light for the figures, Geist for the small print.
// The mark sits at the middle (750), so nothing big crosses it.
const CY = 750
function composed(kind, { add, shown, face, ls, readings: r, facts, p, quiet, maxW, foot, R, S, figAt }) {
  const M = MARGIN
  const ms = S.small
  const cap = capOf(face)
  const fcap = figOf(GEIST_LIGHT)
  const t = Number.isFinite(r.temp) ? Math.round(r.temp) : null
  const deg = t === null ? '' : degrees(t)
  const sky = skyOf(r)
  const wind = Number.isFinite(r.wind) ? (r.wind < 2 ? 'still air' : `wind ${Math.round(r.wind)} km/h from the ${COMPASS8(r.windFrom)}`) : ''
  const m = momentOf(facts.at, p.tz)
  const hour = `${m.day}, ${m.time}`
  const per = (text, f, l = 0) => widthOf(text, f, 100, l) / 100
  const name = (text, x, y, size, anchor = 'start', extra = {}) => add({ text, x, y, size, f: face, ls, anchor, role: 'name', group: 'name', piece: 'name', ...extra })
  const fig = (text, x, y, size, anchor = 'start', group = 'big') => figAt(text, x, y, size, anchor, group)
  const line = (text, x, y, width, anchor = 'start', group = 'small', size = 22) => {
    if (!text || quiet) return
    add({ text, x, y, anchor, size: fit(text, GEIST, width, size, 11) * ms, f: GEIST, role: 'small', group, piece: 'small' })
  }
  const join = (...xs) => xs.filter(Boolean).join('  ·  ')
  // a block's last baseline over a small line under it: clear of its descenders and the line's caps
  const over = (b, f, gap) => Math.max(gap * ms, descOf(b.lines[b.lines.length - 1], f, b.size, ls) + 0.72 * 22 * ms + 6)

  if (kind === 'monument') {
    // as big as the width allows (two lines for a long name), its cap line a little under the mark
    const tw = scaled(wrap(shown, face, maxW, 300, 110, ls), S.name, shown, face, maxW, ls)
    const lh = tw.size * 0.94
    const first = CY + 76 + tw.size * cap
    tw.lines.forEach((l, i) => name(l, 500, first + i * lh, tw.size, 'middle'))
    const last = first + (tw.lines.length - 1) * lh
    line(join(t === null ? '' : `${t} °C`, sky, wind), 500, Math.min(foot, last + Math.max(tw.size * 0.24 + 44 * ms, over(tw, face, 0))), maxW, 'middle')
    return
  }
  if (kind === 'horizon') {
    // one baseline across the middle; the figures' cap height matches the name's
    const k = cap / fcap
    const gap = 0.5
    const s0 = Math.max(40, Math.min(150, maxW / (per(shown, face, ls) + gap + k * per(deg, GEIST_LIGHT, -0.04))))
    const fs = s0 * k * S.big
    const s = s0 * S.name
    const base = CY + 76 + Math.max(s * cap, fs * fcap)
    const room = maxW - fs * per(deg, GEIST_LIGHT, -0.04) - gap * s0
    const ns = fit(shown, face, room, s, 2, ls)
    name(shown, M, base, ns)
    fig(deg, R, base, fs, 'end')
    const under = base + Math.max(48 * ms, ns * 0.34 + 22 * (ms - 1), descOf(shown, face, ns, ls) + 0.72 * 22 * ms + 6)
    line(join(sky, wind), M, under, maxW * 0.62, 'start', 'name')
    line(hour, R, under, maxW * 0.34, 'end', 'big')
    return
  }
  if (kind === 'spine') {
    // the name turned to read upwards, the height of the print, its cap line on the left margin
    const s = fit(shown, face, 1500 - 2 * M, 300, 2, ls) * S.name
    name(shown, M + s * cap, foot, s, 'start', { rot: -90 })
    // the weather stacked at the foot on the right, from the foot up
    const step = 34 * ms
    const ys = [foot, foot - step, foot - 2 * step]
    const lines = [hour, wind, capital(sky)].filter(Boolean)
    lines.forEach((l, i) => line(l, R, ys[i], maxW * 0.5, 'end'))
    const top = (quiet ? foot + 22 * ms : ys[lines.length - 1]) - 22 * 0.72 * ms
    const size = Math.min(220, Math.max(90, s * 0.7)) * S.big
    fig(deg, R, top - Math.max(40, size * 0.16), size, 'end')
    return
  }
  if (kind === 'sentence') {
    // one sentence, the place first, as big as fits above the mark (at his size, it runs on down:
    // a line that would cross the mark goes on under it)
    const inWet = /rain|drizzle|snow|shower|fog|thunder|hail/.test(sky)
    const air = Number.isFinite(r.wind) ? (r.wind < 2 ? 'the air still' : `${breezeOf(r.wind)} from the ${dirOf(r.windFrom)}`) : ''
    const said = [shown, t === null ? sky : `${deg} ${sky ? (inWet ? 'in' : 'and') : ''} ${sky}`.replace(/\s+/g, ' ').trim(), air].filter(Boolean).join(', ') + '.'
    const auto = flow(said, face, maxW, 160, 30, 5, CY - 70 - M, 1.04, ls)
    const size = auto.size * S.name
    const lines = Math.abs(S.name - 1) < 1e-6 ? auto.lines : flowAt(said, face, maxW, size, ls)
    const lh = size * 1.04
    let y = M + size * cap
    for (const l of lines) {
      if (y + size * 0.22 > CY - 70 && y - size * cap < CY + 70) y = CY + 70 + size * cap
      name(l, M, y, size)
      y += lh
    }
    line(dms(p.lat, p.lon), M, foot, maxW * 0.48, 'start', 'small')
    line(`${m.day}, ${m.time} ${m.zone}`.trim(), R, foot, maxW * 0.48, 'end', 'small')
    return
  }
  if (kind === 'corners') {
    // the name and the temperature share the top's cap line; the foot corners hold the rest
    const k = cap / fcap
    const tw = scaled(wrap(shown, face, maxW * 0.66, 110, 44, ls), S.name, shown, face, maxW * 0.66, ls)
    const base = M + tw.size * cap
    tw.lines.forEach((l, i) => name(l, M, base + i * tw.size * 0.94, tw.size))
    const fs = Math.min(tw.size * k, (maxW * 0.3) / per(deg, GEIST_LIGHT, -0.04)) * S.big
    fig(deg, R, Math.max(base, M + fs * fcap), fs, 'end') // (bigger than the name's caps: its own cap line on the margin)
    const step = 32 * ms
    line(capital(sky), M, foot - step, maxW * 0.48, 'start', 'small')
    line(wind, M, foot, maxW * 0.48, 'start', 'small')
    line(m.day, R, foot - step, maxW * 0.48, 'end', 'when')
    line(`${m.time} ${m.zone}`.trim(), R, foot, maxW * 0.48, 'end', 'when')
    return
  }
  if (kind === 'numeral') {
    // the temperature is the poster: as big as the width and the top half allow
    const size = Math.min((maxW * 0.96) / per(deg || '0°', GEIST_LIGHT, -0.04), (CY - 90 - M) / fcap, 640) * S.big
    fig(deg, M, M + size * fcap, size)
    const tw = scaled(wrap(shown, face, maxW, 100, 40, ls), S.name, shown, face, maxW, ls)
    const base = quiet ? foot : foot - over(tw, face, 40)
    tw.lines.forEach((l, i) => name(l, M, base - (tw.lines.length - 1 - i) * tw.size * 0.94, tw.size))
    line(join(capital(sky), wind), M, foot, maxW)
    return
  }
  if (kind === 'banner') {
    // the name across the full width at the top, then three columns on a grid of thirds
    const tw = scaled(wrap(shown, face, maxW, 330, 120, ls), S.name, shown, face, maxW, ls)
    const lh = tw.size * 0.92
    const first = M + tw.size * cap
    tw.lines.forEach((l, i) => name(l, M, first + i * lh, tw.size))
    const y = first + (tw.lines.length - 1) * lh + Math.max(tw.size * 0.24 + 48 * ms, over(tw, face, 0)) // clear of the descenders
    const col = maxW / 3
    line(t === null ? '' : `${t} °C`, M, y, col - 24, 'start', 'small', 26)
    line(capital(sky), M + col, y, col - 24, 'start', 'small', 26)
    line(Number.isFinite(r.wind) ? `${Math.round(r.wind)} km/h ${COMPASS8(r.windFrom)}` : '', M + 2 * col, y, col - 24, 'start', 'small', 26)
    line(`${m.day}, ${m.time}`, M, foot, maxW, 'start', 'when')
    return
  }
  if (kind === 'weather') {
    // the sky's word as the headline; the place and its temperature over it, the wind under it
    const word = capital(sky || 'Clear')
    const hw = scaled(wrap(word, face, maxW, 230, 60, ls), S.head, word, face, maxW, ls)
    const hl = hw.size * 0.92
    const base = quiet ? foot : foot - over(hw, face, 44)
    hw.lines.forEach((l, i) => name(l, M, base - (hw.lines.length - 1 - i) * hl, hw.size, 'start', { group: 'big', piece: 'head' }))
    const top = base - (hw.lines.length - 1) * hl - hw.size * cap
    const said = `${shown}${deg ? `, ${deg}` : ''}`
    const ps = Math.min(64, fit(`${shown}, ${deg}`, face, maxW, 64, 24, ls)) * S.name
    name(said, M, top - Math.max(30, hw.size * 0.2, descOf(said, face, ps, ls) + 8), ps)
    line(wind, M, foot, maxW, 'start', 'small')
    return
  }
}

function posterLayout(design, facts, readings, S) {
  const p = design.place || { name: 'Somewhere', lat: 0, lon: 0 }
  const face = faceOf(design.face)
  const name = nameOfPlace(design)
  const shown = face.upper ? name.toUpperCase() : name
  const ls = face.upper ? 0.02 : -0.01
  const maxW = 1000 - 2 * MARGIN
  const small = smallOf(design)
  const sm = S.small
  const cap = capOf(face)
  const fcap = figOf(GEIST_LIGHT)
  let arrange = arrangeOf(design)
  let big = Number.isFinite(readings.temp) ? bigOf(design) : 'none'
  if (small === 'full' && big[0] === 'b') big = `t${big[1]}` // the legend has the foot
  const items = []
  const add = (t) => items.push({ fill: null, ...t })
  const foot = 1500 - MARGIN
  const R = 1000 - MARGIN
  const X = { l: MARGIN, c: 500, r: R }
  const ANCHOR = { l: 'start', c: 'middle', r: 'end' }
  // the light figures, their ink (not their box) on the margin
  const figAt = (text, x, y, size, anchor = 'start', group = 'big') => {
    const k = inkOf(text, GEIST_LIGHT, size, -0.04)
    const nx = anchor === 'start' ? -k.left : anchor === 'end' ? k.w - k.right : 0
    add({ text, x: x + nx, y, size, f: GEIST_LIGHT, ls: -0.04, anchor, role: 'big', group, piece: 'big' })
  }
  // the name's lines at his size, then where they go (from y0: its last baseline when up, its first when down)
  const nameBlock = (width = maxW, max = face === FACES.condensed ? 118 : 100) => scaled(wrap(shown, face, width, max, 40, ls), S.name, shown, face, width, ls)
  const putName = (tw, y0, anchor, x, up = true) => {
    const lh = tw.size * 0.94
    const n = tw.lines.length
    tw.lines.forEach((text, i) => add({ text, x, y: up ? y0 - (n - 1 - i) * lh : y0 + i * lh, size: tw.size, f: face, ls, anchor, role: 'name', group: 'name', piece: 'name' }))
    return { top: up ? y0 - (n - 1) * lh - tw.size * cap : y0 - tw.size * cap, bottom: up ? y0 : y0 + (n - 1) * lh, size: tw.size }
  }
  // how far the name's last baseline sits over a small line: 40 at the usual sizes, more for big
  // type's descenders or bigger small print
  const over = (tw, gap = 40) => Math.max(gap * sm, descOf(tw.lines[tw.lines.length - 1], face, tw.size, ls) + 0.72 * 21 * sm + 6)
  const smallLine = (text, y, anchor, x, width = maxW, group = 'small') => {
    if (!text) return
    add({ text, y, x, anchor, size: fit(text, GEIST, width, 21, 12) * sm, f: GEIST, role: 'small', group, piece: 'small' })
  }
  let nameSize = 0

  if (small === 'full') {
    // the whole legend, from the foot up, then the name (the old poster, kept as an option)
    let y = foot
    let top = foot
    const put = (text, f, max, min, extra = {}) => {
      const size = fit(text, f, maxW, max, min) * sm
      add({ text, y, x: MARGIN, anchor: 'start', size, f, role: 'small', group: 'small', piece: 'small', ...extra })
      top = y - size * 0.75
    }
    const legend = posterLegend(design, facts, readings)
    for (let i = legend.length - 1; i >= 0; i--) {
      put(legend[i], SMALL, 15, 9, { opacity: 0.86 })
      y -= 22 * sm
    }
    if (legend.length) y -= 10 * sm
    const m = momentOf(facts.at, p.tz)
    const when = `${m.day} ${m.date.split(' ').pop()} · ${m.time} ${m.zone}`.trim()
    put(`${dms(p.lat, p.lon)}   ${when}`, NUM, 15, 9)
    y -= 25 * sm
    const sub = subOfPlace(p)
    if (sub) {
      put(sub, SMALL_BOLD, 19, 11)
      y -= 34 * sm
    } else y -= 10 * sm
    const tw = nameBlock()
    nameSize = putName(tw, Math.min(y, top - descOf(tw.lines[tw.lines.length - 1], face, tw.size, ls) - 4), 'start', MARGIN).size
  }

  if (COMPOSED.has(arrange) && small !== 'full') {
    composed(arrange, { add, shown, face, ls, readings, facts, p, quiet: small === 'none', maxW, foot, R, S, figAt })
    return { w: 1000, h: 1500, items, quiet: quietOf(items) }
  }

  // the big temperature, on a scale from the name (RATIO), in the name's margins; the wind goes
  // with it as its caption
  const ratio = ratioOf({ bigSize: S.big })
  const txt = big !== 'none' ? degrees(readings.temp) : ''
  const wind = big !== 'none' && small !== 'none' && small !== 'full' ? weatherLine(readings, ['wind']) : ''
  const per = (text, f, l) => widthOf(text, f, 100, l) / 100 // width at size 1
  const bigAt = (size, side, y) => figAt(txt, X[side], y, size, ANCHOR[side])
  const bigFits = (want, room) => Math.min(want, room / per(txt, GEIST_LIGHT, -0.04))
  const caption = (size) => Math.max(36 * sm, size * 0.16 + 22 * sm) // a caption's baseline under a big line

  if (small !== 'full' && big[0] === 'b' && big[1] !== 'c') {
    // the number and the name on one baseline at the foot, in the same margins, scaled together so
    // both fit; the wind hangs under the name
    const nameLeft = big[1] === 'r'
    const gap = 0.5
    // on one line if the name keeps a good size (64 up); a longer name wraps onto two instead
    const s = Math.max(64, Math.min(96, maxW / (per(shown, face, ls) + gap + ratio * per(txt, GEIST_LIGHT, -0.04)))) * S.name
    const size = ratio * s
    const bw = size * per(txt, GEIST_LIGHT, -0.04)
    const room = maxW - bw - gap * s
    const one = widthOf(shown, face, s, ls) <= room
    const tw = wrap(shown, face, room, one ? s : Math.min(96 * S.name, s / 0.8), 40 * S.name, ls)
    const base = wind ? foot - over(tw) : foot
    putName(tw, base, nameLeft ? 'start' : 'end', nameLeft ? MARGIN : R)
    bigAt(size, big[1], base)
    smallLine(wind, foot, nameLeft ? 'start' : 'end', nameLeft ? MARGIN : R, room, 'name')
  } else if (small !== 'full' && big === 'bc') {
    // a centred poster: the name across the top, the number at the foot under it, the wind under that
    const tw = nameBlock()
    const nm = putName(tw, MARGIN + tw.size * cap, 'middle', 500, false)
    const size = bigFits(ratio * nm.size, maxW * 0.7)
    const base = wind ? foot - caption(size) + 4 : foot
    bigAt(size, 'c', base)
    smallLine(wind, foot, 'middle', 500, maxW * 0.7, 'big')
  } else {
    if (small !== 'full') {
      // the name at the foot, as arranged; a centred number brings a centred name (one axis)
      const weather = small === 'none' ? '' : weatherLine(readings, big === 'none' ? ['temp', 'wind'] : [])
      if (big === 'tc') arrange = 'centre'
      let nm
      if (arrange === 'masthead' && big === 'none') {
        const tw = nameBlock()
        nm = putName(tw, MARGIN + tw.size * cap, 'start', MARGIN, false)
        smallLine(weather, nm.bottom + over(tw, 44), 'start', MARGIN)
      } else if (arrange === 'centre') {
        const tw = nameBlock()
        nm = putName(tw, weather ? foot - over(tw) : foot, 'middle', 500)
        smallLine(weather, foot, 'middle', 500)
      } else if (arrange === 'split' && weather) {
        // the weather on the right, on the name's last baseline
        const ww = widthOf(weather, GEIST, 19)
        nm = putName(nameBlock(maxW - ww * sm - 48), foot, 'start', MARGIN)
        smallLine(weather, nm.bottom, 'end', R, ww + 4)
      } else {
        const tw = nameBlock()
        nm = putName(tw, weather ? foot - over(tw) : foot, 'start', MARGIN)
        smallLine(weather, foot, 'start', MARGIN)
      }
      nameSize = nm.size
    }
    if (big[0] === 't' || (small === 'full' && big !== 'none')) {
      // the number in its top corner (or centred), its cap line on the top margin, the wind under it
      const side = big[1]
      const size = bigFits(ratio * (nameSize || 96), side === 'c' ? maxW * 0.7 : maxW * 0.5)
      const y = MARGIN + size * fcap
      bigAt(size, side, y)
      smallLine(wind, y + caption(size), ANCHOR[side], X[side], Math.min(420, maxW), 'big')
    }
  }
  return { w: 1000, h: 1500, items, quiet: quietOf(items) }
}

// --- the page's check: every piece stays on the page (its letters' bodies inside the margins, give
// or take the figures' sidebearings, and nothing near the edge), clear of the mark, and clear of
// the other pieces. A piece that isn't is set smaller, as little as it takes ---
const EDGE = 18 // how far a letter may stand into the margin
const CLEAR = 24 // how close anything may come to the edge of the page
const MARK = { x0: 500 - 56, x1: 500 + 56, top: CY - 56, bottom: CY + 56 }
const meets = (a, b, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.top < b.bottom + gap && b.top < a.bottom + gap
// two lines side by side on one line of the page (a band they share, run the same way) keep apart
// by more than a word space, so they read as two: one piece's two statements an em of the smaller
// (the small print's "…123°07′15″W   Thu 10 Dec", never "…WThu"), two pieces set as one phrase
// half an em (Horizon's "Vancouver 6°"); stacked, a hair's clearance (lines keep their own leading)
const sideBySide = (a, b) => (a.t.rot || 0) === (b.t.rot || 0) && (a.t.rot ? a.core.x0 < b.core.x1 && b.core.x0 < a.core.x1 : a.core.top < b.core.bottom && b.core.top < a.core.bottom)
const gapOf = (a, b) => (sideBySide(a, b) ? Math.max(3, (a.t.piece === b.t.piece ? 1 : 0.5) * Math.min(a.t.size, b.t.size)) : 3)
/** what's wrong with a layout: [{ pieces: [a] or [a, b] }] */
function faults(items) {
  const out = []
  const boxes = items.map((t) => ({ t, ...boxesOf(t) }))
  for (const { t, full, core } of boxes) {
    const M = MARGIN
    const off = core.x0 < M - EDGE || core.x1 > 1000 - M + EDGE || core.top < M - EDGE || core.bottom > 1500 - M + EDGE || full.x0 < CLEAR || full.x1 > 1000 - CLEAR || full.top < CLEAR || full.bottom > 1500 - CLEAR
    if (off || meets(core, MARK)) out.push({ pieces: [t.piece] })
  }
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      // a paragraph's lines keep their own leading; lines of one piece side by side mustn't meet
      if (a.t.piece === b.t.piece && !(Math.abs(a.t.y - b.t.y) < 1 && a.t.rot === b.t.rot)) continue
      if (meets(a.core, b.core, gapOf(a, b))) out.push({ pieces: a.t.piece === b.t.piece ? [a.t.piece] : [a.t.piece, b.t.piece], sizes: [a.t.size, b.t.size] })
    }
  return out
}
// which piece of a fault gives way: the one set bigger than laid out, else the bigger type
const blame = (f, S) => (f.pieces.length < 2 ? f.pieces[0] : S[f.pieces[0]] !== S[f.pieces[1]] ? (S[f.pieces[0]] > S[f.pieces[1]] ? f.pieces[0] : f.pieces[1]) : f.sizes[0] >= f.sizes[1] ? f.pieces[0] : f.pieces[1])
const involves = (fs, piece) => fs.some((f) => f.pieces.includes(piece))
/** the largest size ≤ S[piece] (down to its least) at which the piece is in no fault (null: no
 * size of its own clears it) */
function largestOk(lay, S, piece, low) {
  const ok = (m) => !involves(faults(lay({ ...S, [piece]: m }).items), piece)
  let b = S[piece]
  let a = Math.min(low, b)
  if (!ok(a)) return null
  for (let i = 0; i < 9; i++) {
    const m = (a + b) / 2
    if (ok(m)) a = m
    else b = m
  }
  return a
}
function guarded(design, facts, readings) {
  const lay = (S) => posterLayout(design, facts, readings, S)
  const low = (piece) => lowOf(piece, design) * 0.5 // (the page's check may go under the dial's least)
  let S = sizesOf(design)
  let L = lay(S)
  for (let round = 0; round < 10; round++) {
    const fs = faults(L.items)
    if (!fs.length) break
    let changed = false
    const give = (who, m) => {
      if (m < S[who] - 1e-4) {
        S = { ...S, [who]: m }
        changed = true
      }
    }
    for (const piece of new Set(fs.map((f) => blame(f, S)))) {
      const m = largestOk(lay, S, piece, low(piece))
      if (m !== null) {
        give(piece, m)
        continue
      }
      // no size of its own clears it (two pieces both set big): both give way a step, and the next
      // round looks again
      give(piece, Math.max(low(piece), S[piece] * 0.8))
      const others = new Set()
      for (const f of fs) if (f.pieces.length > 1 && f.pieces.includes(piece)) for (const o of f.pieces) if (o !== piece) others.add(o)
      for (const o of others) give(o, Math.max(low(o), S[o] * 0.8))
    }
    if (!changed) break
    L = lay(S)
  }
  return { ...L, sizes: S }
}

/** the words for a design (facts: what paramsFor said about the drawing; readings: at the place),
 * each piece at his size, as far as the page allows (sizes: what each piece came to) */
export function wordsLayout(design, facts, readings) {
  return guarded(design, facts, readings || {})
}
/** a piece's dial: from lo to the most it can grow (clear of the rest, on the page, and while it
 * still grows: a fitted line stops at its room) */
export function sizeRange(design, facts, readings, piece) {
  const r = readings || {}
  const S0 = guarded(design, facts, r).sizes
  const lay = (m) => posterLayout(design, facts, r, { ...S0, [piece]: m })
  const lo = lowOf(piece, design)
  const ok = (m) => !involves(faults(lay(m).items), piece)
  let hi = HIGH
  if (!ok(HIGH)) {
    let a = lo
    let b = HIGH
    if (!ok(a)) hi = a
    else {
      for (let i = 0; i < 10; i++) {
        const m = (a + b) / 2
        if (ok(m)) a = m
        else b = m
      }
      hi = a
    }
  }
  // where it stops growing
  const size = (m) => Math.max(0, ...lay(m).items.filter((t) => t.piece === piece).map((t) => t.size))
  const most = size(hi)
  let a = lo
  let b = hi
  if (size(a) < most - 0.25) {
    for (let i = 0; i < 10; i++) {
      const m = (a + b) / 2
      if (size(m) >= most - 0.25) b = m
      else a = m
    }
    hi = b
  } else hi = lo
  return { lo, hi: Math.max(lo, hi), value: S0[piece] }
}
/** what's wrong with a laid-out print, if anything (for the checks: always [] after the page's check) */
export const faultsOf = (layout) => (layout ? faults(layout.items) : [])
/** the pieces a layout has, in reading order */
export const piecesOf = (layout) => [...new Set((layout ? layout.items : []).map((t) => t.piece).filter(Boolean))]
/** the piece under a point (layout units): the smallest line whose box (a little bigger) holds it */
export function pieceAt(layout, x, y) {
  if (!layout) return null
  let best = null
  for (const t of layout.items) {
    const { core } = boxesOf(t)
    const pad = Math.max(8, 0.12 * t.size)
    if (x < core.x0 - pad || x > core.x1 + pad || y < core.top - pad || y > core.bottom + pad) continue
    const area = (core.x1 - core.x0) * (core.bottom - core.top)
    if (!best || area < best.area) best = { piece: t.piece, area }
  }
  return best ? best.piece : null
}
/** a piece's boxes (layout units), for its outline on the stage: a paragraph's lines are one box,
 * lines side by side (the small print's two ends) or apart (a sentence going on under the mark)
 * each their own */
export function boxesOfPiece(layout, piece) {
  if (!layout) return []
  const gs = layout.items.filter((t) => t.piece === piece).map((t) => ({ ...boxesOf(t).full, size: t.size }))
  const near = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.top < b.bottom + 0.6 * Math.min(a.size, b.size) && b.top < a.bottom + 0.6 * Math.min(a.size, b.size)
  for (let merged = true; merged; ) {
    merged = false
    for (let i = 0; i < gs.length && !merged; i++)
      for (let j = i + 1; j < gs.length && !merged; j++)
        if (near(gs[i], gs[j])) {
          const [a, b] = [gs[i], gs[j]]
          gs[i] = { x0: Math.min(a.x0, b.x0), x1: Math.max(a.x1, b.x1), top: Math.min(a.top, b.top), bottom: Math.max(a.bottom, b.bottom), size: Math.min(a.size, b.size) }
          gs.splice(j, 1)
          merged = true
        }
  }
  return gs.map(({ x0, x1, top, bottom }) => ({ x0, x1, top, bottom }))
}

// --- the ink that reads on what's under the words ---
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = (rgb) => 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2])
const rgbOf = (hex) => {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
/** the preferred ink if it reads on bg, else the light or dark alternative that reads best */
export function inkFor(bg, preferred, light = '#F7F6F2', dark = '#15171C') {
  if (preferred && contrast(rgbOf(preferred), bg) >= 4) return preferred
  return contrast(rgbOf(light), bg) >= contrast(rgbOf(dark), bg) ? light : dark
}

// --- drawn ---
const fam = (f) => `'${f.family}'`

// The words are white or black, and how they meet the print is the blend:
//   plus (the default): plus-lighter. White words add light to the print under them, min(1, under + a),
//     so they're the print's own colour made lighter: a dark green print's words are a pale green.
//     Black words take it away, max(0, under − a) (plus-darker; drawn as an inverted plus-lighter,
//     since only Safari has plus-darker).
//   normal: white or black ink let through by just as much as it needs (from 92%).
// Either way the name and the big number read at 3.4:1, the small line at 4.5:1; a is the least that
// does, and strength takes it on toward solid. → for a group of lines: its ink, how much of it each
// kind of line gets, and a halo (only where even full ink can't reach that: a soft one, in what's under it)
const TARGETS = {
  normal: { name: 3.4, big: 3.4, small: 4.5 },
  // plus-lighter: the big type is light let into the print, so it reads at large-text contrast (3:1)
  // and the strands show through its letters; the small print still needs 4.5:1
  plus: { name: 3, big: 3, small: 4.5 },
}
const TARGET = TARGETS.normal
const targetOf = (mode) => TARGETS[mode] || TARGETS.normal
const FLOOR = { normal: 0.92, plus: 0 }
export const BLENDS = ['plus', 'normal']
export const blendOf = (d) => (BLENDS.includes(d && d.blend) ? d.blend : 'plus')
export const STRENGTH = 0.15
export const strengthOf = (d) => (d && Number.isFinite(d.inkStrength) ? Math.max(0, Math.min(1, d.inkStrength)) : STRENGTH)
const mixOf = (under, c, a, mode) => {
  if (mode !== 'plus') return under.map((v, i) => v + (c[i] - v) * a)
  return lum(c) > 0.5 ? under.map((v) => Math.min(1, v + a)) : under.map((v) => Math.max(0, v - a))
}
export function inkOn(under, white = '#FFFFFF', black = '#0B0B0C', force = null, mode = 'plus') {
  const ink = force || (contrast(rgbOf(white), under) >= contrast(rgbOf(black), under) ? white : black)
  const c = rgbOf(ink)
  const alpha = {}
  let short = 0
  const T = targetOf(mode)
  for (const role of Object.keys(T)) {
    let a = FLOOR[mode] ?? FLOOR.normal
    while (a < 1 && contrast(mixOf(under, c, a, mode), under) < T[role]) a += 0.02
    alpha[role] = Math.min(1, a)
    short = Math.max(short, T[role] - contrast(mixOf(under, c, alpha[role], mode), under))
  }
  const away = ink === white ? under.map((v) => v * 0.82) : under.map((v) => v + (1 - v) * 0.25)
  const hex = `#${away.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')}`
  return { ink, alpha, halo: hex, haloA: short > 0 ? Math.min(0.32, 0.12 + 0.1 * short) : 0, under, white, black, mode }
}
/** the groups' inks made consistent: one ink and one opacity for every word on the print (the ink
 * whose worst group reads best, the opacity the hardest group and role needs, taken on toward solid
 * by strength), so the name, the big number and the weather are always the same colour. Where that
 * falls short of the target, the halo under that group makes up the rest. */
export function evenInks(fills, strength = STRENGTH) {
  const keys = Object.keys(fills)
  if (!keys.length) return fills
  const { white, black, mode } = fills[keys[0]]
  const worst = (ink) => Math.min(...keys.map((k) => contrast(rgbOf(ink), fills[k].under)))
  const one = worst(white) >= worst(black) ? white : black
  for (const k of keys) if (fills[k].ink !== one) fills[k] = inkOn(fills[k].under, white, black, one, mode)
  const c = rgbOf(one)
  const T = targetOf(mode)
  const needOf = (roles) => Math.max(0, ...keys.map((k) => Math.max(...roles.map((r) => fills[k].alpha[r] ?? 0))))
  let alpha
  if (mode === 'plus') {
    // light let into the print: the least that reads, and strength takes it on toward where the
    // letters would bleach (the brightest channel under them reaching white), never past it, so the
    // print always shows through. The name and the big number share one; the small print, too
    // small to read at 3:1, takes what it needs (at least theirs)
    // (the room is read under the big type: the small print often sits on brighter strands; and
    // the dial always has a quarter of light to give, even where the big type is near bleaching)
    const under = keys.filter((k) => k !== 'small')
    const roomOf = (k) => (lum(c) > 0.5 ? 0.96 - Math.max(...fills[k].under) : Math.min(...fills[k].under) - 0.04)
    const room = Math.min(...(under.length ? under : keys).map(roomOf))
    const need = needOf(['name', 'big'])
    const big = Math.min(1, need + Math.max(0.25, room - need) * strength)
    alpha = { name: big, big, small: Math.max(big, needOf(['small'])) }
  } else {
    const need = needOf(Object.keys(T))
    const a = Math.min(1, need + (1 - need) * strength)
    alpha = { name: a, big: a, small: a }
  }
  for (const k of keys) {
    const g = fills[k]
    const short = Math.max(...Object.keys(T).map((role) => T[role] - contrast(mixOf(g.under, c, alpha[role], mode), g.under)))
    fills[k] = { ...g, alpha, haloA: short > 0 ? Math.min(0.32, 0.12 + 0.1 * short) : 0 }
  }
  return fills
}
// how a print's words are drawn: the blend, and whether it's the dark one (plus-darker)
function inkMode(fills) {
  const first = fills && Object.values(fills)[0]
  const plus = !!first && first.mode === 'plus'
  return { plus, dark: plus && first.ink !== first.white }
}

/** the words as SVG over the print. view: the art window shown ({ x, y, zoom }), so they zoom with it.
 * fills: per group of lines, what inkOn said (else every line in ink, with the halo colour). Three
 * layers: the halos, then the words (blended plus-lighter into everything under them), and for dark
 * words a white difference layer either side, so plus-lighter takes light away instead */
export function Words({ layout, ink, halo, fills, view, className }) {
  const id = useId().replace(/:/g, '')
  if (!layout) return null
  const { w, h } = layout
  const v = view || { x: 0.5, y: 0.5, zoom: 1 }
  const vw = w / v.zoom
  const vh = h / v.zoom
  const vx = v.x * w - vw / 2
  const vy = (1 - v.y) * h - vh / 2
  const box = `${vx} ${vy} ${vw} ${vh}`
  const of = (t) => (fills && fills[t.group]) || null
  const { plus, dark } = inkMode(fills)
  const halos = layout.items.filter((t) => {
    const g = of(t)
    return g && g.haloA
  })
  const text = (t, i, extra) => (
    <text key={i} x={t.x} y={t.y} transform={t.rot ? `rotate(${t.rot} ${t.x} ${t.y})` : undefined} fontFamily={fam(t.f)} fontWeight={t.f.weight} fontSize={t.size} letterSpacing={t.ls ? `${t.ls}em` : undefined} textAnchor={t.anchor} {...extra}>
      {t.text}
    </text>
  )
  const cls = (more) => [className, more].filter(Boolean).join(' ')
  return (
    <>
      {halos.length ? (
        <svg className={cls('pp-halo')} viewBox={box} preserveAspectRatio="none" aria-hidden="true">
          <filter id={`${id}-big`} x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <filter id={`${id}-small`} x="-5%" y="-40%" width="110%" height="180%">
            <feGaussianBlur stdDeviation="2.2" />
          </filter>
          {/* a halo that hugs the letters: the print under them, a touch away from the ink, softly */}
          {halos.map((t, i) => {
            const g = of(t)
            const small = t.size < 40
            return text(t, `h${i}`, { fill: g.halo, stroke: g.halo, strokeWidth: t.size * (small ? 0.16 : 0.07), strokeLinejoin: 'round', opacity: g.haloA, filter: `url(#${id}-${small ? 'small' : 'big'})` })
          })}
        </svg>
      ) : null}
      {dark ? <div className="pp-invert" aria-hidden="true" /> : null}
      <svg className={cls(plus ? 'pp-ink pp-plus' : 'pp-ink')} viewBox={box} preserveAspectRatio="none" aria-hidden="true">
        {layout.items.map((t, i) => {
          const g = of(t)
          return text(t, i, { fill: plus ? '#FFFFFF' : g ? g.ink : t.fill || ink, opacity: g ? g.alpha[t.role] || 1 : t.opacity, 'data-piece': t.piece })
        })}
      </svg>
      {dark ? <div className="pp-invert" aria-hidden="true" /> : null}
    </>
  )
}

/** the words drawn onto a 2D canvas the print is already on, the same way as on screen (k: canvas
 * px per layout unit) */
export function drawWords(ctx, layout, fills, ink, k) {
  const W = ctx.canvas.width
  const H = ctx.canvas.height
  const { plus, dark } = inkMode(fills)
  const each = (fn) => {
    for (const t of layout.items) {
      const g = fills && fills[t.group]
      const size = t.size * k
      ctx.save()
      ctx.font = `${t.f.weight} ${size}px "${t.f.family}"`
      ctx.letterSpacing = `${(t.ls || 0) * size}px`
      ctx.textAlign = t.anchor === 'end' ? 'right' : t.anchor === 'middle' ? 'center' : 'left'
      ctx.textBaseline = 'alphabetic'
      // a turned line (the Spine) turns about its own point
      const at = [t.x * k, t.y * k]
      if (t.rot) {
        ctx.translate(at[0], at[1])
        ctx.rotate((t.rot * Math.PI) / 180)
        at[0] = 0
        at[1] = 0
      }
      fn(t, g, at, size)
      ctx.restore()
    }
  }
  const invert = () => {
    ctx.save()
    ctx.globalCompositeOperation = 'difference'
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }
  // the halos first, only where the words need them
  each((t, g, at, size) => {
    if (!g || !g.haloA) return
    const small = t.size < 40
    ctx.globalAlpha = g.haloA
    ctx.filter = `blur(${(small ? 2.2 : 6) * k}px)`
    ctx.fillStyle = g.halo
    ctx.strokeStyle = g.halo
    ctx.lineWidth = size * (small ? 0.16 : 0.07)
    ctx.lineJoin = 'round'
    ctx.strokeText(t.text, at[0], at[1])
    ctx.fillText(t.text, at[0], at[1])
  })
  if (dark) invert()
  each((t, g, at) => {
    ctx.globalCompositeOperation = plus ? 'lighter' : 'source-over'
    ctx.globalAlpha = g ? g.alpha[t.role] || 1 : t.opacity ?? 1
    ctx.fillStyle = plus ? '#FFFFFF' : g ? g.ink : t.fill || ink
    ctx.fillText(t.text, at[0], at[1])
  })
  if (dark) invert()
}
