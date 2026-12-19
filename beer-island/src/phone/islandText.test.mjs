import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NAME, SUB, candidates, fitIslandText, scaledMeasure, textBand, widthAt } from './islandText.js'
import { ISLAND_STYLES, OPEN, PILL, COMPACT, TOP, GLYPH_MASS, centerX } from './islandGeometry.js'

// SF Pro's average advance is roughly 0.56 em semibold, 0.52 em regular: close enough to
// exercise the rule (the app measures real laid-out text).
const approx = (text, size, font) => text.length * size * (font === SUB ? 0.52 : 0.56) + text.length * font.tracking
const LONG = 'The Wheat Sheaf Tavern & Grill'
const { square, card } = ISLAND_STYLES

test('the island seats on the hardware cutout and ends in a gap between icon rows', () => {
  for (const s of [PILL, COMPACT, square, card]) assert.equal(s.top, TOP)
  assert.ok(Math.abs(square.top + square.height - 185.83) < 1e-9)
  assert.ok(square.top + square.height > 170.7 && square.top + square.height < 191)
  assert.ok(card.top + card.height > 240 && card.top + card.height < 291.5)
  assert.equal(OPEN, card) // the default (see ISLAND_STYLE)
})

test('the card: wider than tall-and-narrow, the bottle in a circle with room all round', () => {
  // ~7 pt from the icons in columns 1 and 4 (they end at x 94 and start at 307.5)
  const left = (402 - card.width) / 2
  assert.ok(left - 94 >= 6 && 307.5 - (left + card.width) >= 6, `edges ${left}..${left + card.width}`)
  assert.ok(card.width >= 196 && card.height <= 266)
  // the bottle's sweep: a circle centred across the card, clear of the camera
  const D = card.gl * 0.9
  const side = (card.width - D) / 2
  const top = card.glTop + (card.gl - D) / 2
  assert.ok(side >= 30, `side room ${side}`)
  assert.ok(top >= PILL.height + 4, `the neck reaches ${top}, under the camera (${PILL.height})`)
  assert.ok(Math.abs(centerX(card.gl) + card.gl / 2 - 201) < 1e-9)
  // the corners still hold the hardware pill (it stays inside the island at rest and open)
  const pillLeft = (card.width - PILL.width) / 2
  const R = card.radius
  for (let a = 0; a <= Math.PI; a += Math.PI / 32) {
    const x = pillLeft + PILL.radius - PILL.radius * Math.cos(a)
    const y = PILL.radius - PILL.radius * Math.sin(a)
    if (x < R && y < R) assert.ok(Math.hypot(R - x, R - y) <= R + 1e-6, `the pill pokes out at ${x}, ${y}`)
  }
  // loading, the card hugs the bottle's circle: as much room under it as beside it
  const circleBottom = card.glTop + (card.gl + D) / 2
  const under = card.hugHeight - circleBottom
  assert.ok(under > 18 && under < 26, `room under the bottle ${under}`) // tighter than beside it (36)
  // with the words: they sit under the circle, with about the side's room under them
  assert.ok(card.textTop > circleBottom + 8 && card.textTop < circleBottom + 20)
})

test('card: every name sits under the bottle and inside the card, short or long', () => {
  const one = fitIslandText('Tequila Bookworm', '150 m · 2 min walk', approx, card)
  const end = one.lines[one.lines.length - 1]
  assert.ok(Math.abs(card.height - (end.top + end.lh) - 18) < 2, `room under the words ${card.height - (end.top + end.lh)}`)
  for (const [name, sub] of [['Wide Open', '90 m · 1 min walk'], ['Tequila Bookworm', '150 m · 2 min walk'], [LONG, '260 m · 3 min walk'], ['Belfast Love Public House', '1.2 km · 14 min walk']]) {
    const fit = fitIslandText(name, sub, approx, card)
    const last = fit.lines[fit.lines.length - 1]
    assert.ok(last.top + last.lh <= card.textBottom + 0.01, `${name} reaches ${last.top + last.lh}`)
    assert.ok(fit.lines[0].top >= card.textTop, name)
    assert.equal(fit.lines.filter((l) => l.role === 'name').map((l) => l.text).join(' '), name)
  }
})

test('the island narrows inside its rounded foot', () => {
  assert.equal(widthAt(square.height / 2, square), square.width)
  assert.ok(widthAt(square.height - 10, square) < square.width - 20)
  assert.equal(widthAt(square.height, square), 0)
})

test('square: a short name sits on the foot over the bottle, at 15 pt', () => {
  const fit = fitIslandText('Tequila Bookworm', '150 m · 2 min walk', approx, square)
  assert.equal(fit.wrapped, false)
  assert.equal(fit.lines[0].size, 15)
  const last = fit.lines[fit.lines.length - 1]
  assert.ok(Math.abs(last.top + last.lh - (square.height - square.foot)) < 1.01)
  const band = textBand(fit, square)
  assert.ok(band > 30 && band < 60, `band ${band}`)
})

test('square: the long name wraps at the balancing break, nothing cut off, a bigger band', () => {
  const short = textBand(fitIslandText('Tequila Bookworm', '150 m · 2 min walk', approx, square), square)
  const fit = fitIslandText(LONG, '260 m · 3 min walk', approx, square)
  assert.equal(fit.wrapped, true)
  const names = fit.lines.filter((l) => l.role === 'name').map((l) => l.text)
  assert.equal(names.join(' '), LONG)
  assert.equal(fit.lines.length, 3)
  assert.ok(textBand(fit, square) > short)
})

test('card: the long name wraps below the bottle and never climbs into its sweep', () => {
  const fit = fitIslandText(LONG, '260 m · 3 min walk', approx, card)
  assert.equal(fit.wrapped, true)
  assert.ok(fit.lines[0].top > card.glTop + card.gl * 0.95)
  assert.equal(textBand(fit, card), 0)
})

test('measured widths scale with size, tracking stays fixed', () => {
  const m = scaledMeasure({ 'n:Ab': 20 - 0.4 }, 15)
  assert.ok(Math.abs(m('Ab', 15, NAME) - 19.6) < 1e-9)
  assert.ok(Math.abs(m('Ab', 7.5, NAME) - (10 - 0.4)) < 1e-9)
  assert.equal(m('missing', 15, NAME), Infinity)
  assert.deepEqual(candidates('A B C'), ['A B C', 'A', 'B C', 'A B', 'C'])
})

test('compact: the bottle sits in the left end of the pill, its blurred centre near the end-cap centre', () => {
  const left = (402 - COMPACT.width) / 2
  const cap = { x: left + COMPACT.radius, y: COMPACT.top + COMPACT.height / 2 }
  assert.ok(COMPACT.glyphCx > cap.x && COMPACT.glyphCx - cap.x < 4, `${COMPACT.glyphCx} vs the end-cap centre ${cap.x}`)
  assert.ok(Math.abs(COMPACT.radius - COMPACT.height / 2) < 1e-9)
  // the pivot: below the box's centre (the body outweighs the neck), above the centre of mass
  assert.ok(GLYPH_MASS > 0.5 && GLYPH_MASS < (15 + 2.67) / 30)
  // turning about it, the neck tip and the heel keep their distance from every edge of the pill
  const tip = GLYPH_MASS * COMPACT.glyph // pivot to the cap's top, in pt
  const heel = (1 - GLYPH_MASS) * COMPACT.glyph
  const reach = Math.max(tip, heel)
  assert.ok(COMPACT.radius - reach >= 7, `top and bottom room ${COMPACT.radius - reach}`)
  assert.ok(COMPACT.glyphCx - reach - left >= 9.5, `left room ${COMPACT.glyphCx - reach - left}`)
  // and the distance mirrors it in the right end, clear of the camera
  assert.ok(COMPACT.textRight <= left + COMPACT.width - 10)
  assert.ok(COMPACT.textRight - COMPACT.textWidth >= (402 + PILL.width) / 2 - 1e-9) // never under the camera
  assert.ok(COMPACT.textWidth >= 44.6 + 1) // "9.9 km" at 14 pt semibold
})
