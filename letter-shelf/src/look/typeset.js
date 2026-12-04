// An email, set in type and printed on its stationery. Post isn't all one paper (letterStyles.js):
// a colleague types a letter under their name in spaced capitals and signs it in pen; a friend
// writes on stationery with a big printed title, TO and FROM filled in by hand and a date stamp;
// a shop's receipt is set in mono under its wordmark, between dashed rules, with a barcode; an
// office prints its letterhead, its address in the corner; a magazine its masthead between rules.
// Each sets the email in its own faces, at its own sizes, with its own way with a heading, a list,
// a quote, a note, a table and an attachment, all in one ink. What doesn't fit a page runs on to
// the next (the studio's pages); on the phone it's one long sheet.
//
// Two inks: `ink` is printed and `pen` is written by hand (a signature, names filled in, a P.S. in
// the margin, the sheet's pencilled handle). Text can carry **bold** and _underlined_ runs.

import { BlendMode, PaintStyle, TextAlign } from './enums.js'
import { FONTS, textStyle } from './fonts.js'
import { hexRGB, resolve } from './direction.js'
import { letterFor } from './letterStyles.js'

export const LETTERHEADS = { printed: 'Printed name', monogram: 'Monogram', none: 'None' }

/** pt: a reading size (each stationery sets its own: letterStyles.js). */
export const BODY_SIZE = 14.5

// pt, all round the page, by stationery (a scalloped edge takes a little more)
const MARGINS = { typed: 30, stationery: 30, receipt: 24, letterhead: 28, newsletter: 26 }
// line height, in sizes
const LEADING = { typed: 1.42, stationery: 1.36, receipt: 1.5, letterhead: 1.5, newsletter: 1.52 }

const DAYS = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday', Sat: 'Saturday', Sun: 'Sunday' }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const YEAR = 2026

// an ink colour at a strength, as an opaque tint (ink is laid into the paper: a lighter tint is
// less of it)
const tint = (hex, a = 1) => {
  const c = hexRGB(hex)
  return [c[0] * a + 1 - a, c[1] * a + 1 - a, c[2] * a + 1 - a, 1]
}

/** The email's blocks: its own, or its paragraphs (an older mail). */
export function blocksOf(mail) {
  return mail.blocks || (mail.body || []).map((p) => ({ p }))
}

/** How many words it is, the P.S. too. */
export function wordCount(mail) {
  let n = 0
  const count = (s) => (n += String(s || '').split(/\s+/).filter(Boolean).length)
  for (const b of blocksOf(mail)) {
    if (b.list) b.list.forEach(count)
    else if (b.rows) b.rows.forEach((r) => (count(r[0]), count(r[1])))
    else if (b.attach) b.attach.forEach(count)
    else count(b.p ?? b.quote ?? b.note ?? b.h)
  }
  count(mail.ps)
  return n
}

/** A name's initials: "Kettle & Co." → KC, "The Fieldnote" → F. */
export function initialsOf(name) {
  return String(name || '')
    .split(/[\s-]+/)
    .filter((w) => !/^(the|and|&|of)$/i.test(w))
    .map((w) => (w.match(/\p{L}/u) || [''])[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

// 'Tue 24 Nov' → its parts
function dateOf(mail) {
  const [dw, dd, mm] = String(mail.date || '').split(/\s+/)
  const m = Math.max(0, ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(mm))
  return { weekday: DAYS[dw] || '', day: Number(dd) || 1, month: MONTHS[m], m: m + 1, year: YEAR }
}

// a small repeatable number from a string
function hashOf(s) {
  let h = 2166136261
  for (const ch of String(s)) {
    h ^= ch.codePointAt(0)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// A paragraph in `font`, with **bold** and _underlined_ runs.
function para(Skia, lib, text, font, st, o) {
  const b = Skia.ParagraphBuilder.Make({ textAlign: o.align ?? TextAlign.Left, maxLines: o.maxLines, ellipsis: o.maxLines ? '…' : undefined }, lib.kit.provider)
  const parts = String(text).split(/(\*\*[^*]+\*\*|_[^_]+_)/g)
  const up = (x) => (o.upper ? x.toUpperCase() : x)
  for (const part of parts) {
    if (!part) continue
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      b.pushStyle(textStyle(Skia, font, { ...st, weight: Math.min(900, (st.weight ?? 400) + 250) }))
      b.addText(up(part.slice(2, -2)))
    } else if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      b.pushStyle({ ...textStyle(Skia, font, st), decoration: 1, decorationColor: Skia.Color(st.color), decorationThickness: 0.9, decorationStyle: 0 })
      b.addText(up(part.slice(1, -1)))
    } else {
      b.pushStyle(textStyle(Skia, font, st))
      b.addText(up(part))
    }
    b.pop()
  }
  const p = b.build()
  p.layout(o.width)
  return p
}

// the lines of a laid-out paragraph, as [top, bottom] from its own top
function lineBands(p) {
  const lines = p.getLineMetrics()
  if (!lines || !lines.length) return [[0, p.getHeight()]]
  return lines.map((l) => [l.baseline - l.ascent, l.baseline + l.descent])
}

// its first line's baseline, from its top
function baselineOf(p) {
  const lines = p.getLineMetrics()
  return lines && lines.length ? lines[0].baseline : p.getHeight() * 0.8
}

// a piece moved by (x, y)
function moved(pc, x, y) {
  if (pc.para || pc.draw) return { ...pc, x: pc.x + x, y: pc.y + y }
  if (pc.rule) return { ...pc, rule: [pc.rule[0] + x, pc.rule[1] + y, pc.rule[2] + x, pc.rule[3] + y] }
  if (pc.ring) {
    if (!pc.photo) return { ...pc, ring: [pc.ring[0] + x, pc.ring[1] + y, pc.ring[2]] }
    // a photo's shader is placed in its own points: move the canvas, not the shape
    return { ...pc, ring: [pc.ring[0] + x, pc.ring[1] + y, pc.ring[2]], at: [(pc.at ? pc.at[0] : 0) + x, (pc.at ? pc.at[1] : 0) + y] }
  }
  if (pc.box) return { ...pc, box: [pc.box[0] + x, pc.box[1] + y, pc.box[2], pc.box[3], pc.box[4]] }
  return pc
}

// Text set round a circle (a date stamp's town), glyph by glyph.
function ringText(Skia, lib, c, text, cx, cy, radius, fontId, size, color) {
  const tf = lib.kit.typeface(fontId, 400)
  if (!tf) return
  const font = Skia.Font(tf, size)
  const ids = font.getGlyphIDs(text)
  const widths = font.getGlyphWidths(ids)
  const total = widths.reduce((s, w) => s + w, 0)
  let a = -total / radius / 2
  const xf = []
  for (let i = 0; i < ids.length; i++) {
    const mid = a + widths[i] / radius / 2
    const cs = Math.cos(mid)
    const sn = Math.sin(mid)
    xf.push(Skia.RSXform(cs, sn, cx + radius * sn - (cs * widths[i]) / 2, cy - radius * cs - (sn * widths[i]) / 2))
    a += widths[i] / radius
  }
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  c.drawTextBlob(Skia.TextBlob.MakeFromRSXform(text, xf, font), 0, 0, p)
}

// The same, round the bottom of the circle: upright, reading left to right.
function ringTextBelow(Skia, lib, c, text, cx, cy, radius, fontId, size, color) {
  const tf = lib.kit.typeface(fontId, 400)
  if (!tf) return
  const font = Skia.Font(tf, size)
  const ids = font.getGlyphIDs(text)
  const widths = font.getGlyphWidths(ids)
  const total = widths.reduce((s, w) => s + w, 0)
  let a = Math.PI + total / radius / 2
  const xf = []
  for (let i = 0; i < ids.length; i++) {
    const mid = a - widths[i] / radius / 2
    const cs = -Math.cos(mid)
    const sn = -Math.sin(mid)
    xf.push(Skia.RSXform(cs, sn, cx + radius * Math.sin(mid) - (cs * widths[i]) / 2, cy - radius * Math.cos(mid) - (sn * widths[i]) / 2))
    a -= widths[i] / radius
  }
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  c.drawTextBlob(Skia.TextBlob.MakeFromRSXform(text, xf, font), 0, 0, p)
}

// The stationery's round date stamp, centred on (0, 0): two rings, the town round the top and the
// year round the bottom, the day and month in the middle.
function dateStamp(Skia, lib, c, R, town, when, face, color) {
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setStyle(PaintStyle.Stroke)
  p.setColor(Skia.Color(color))
  p.setStrokeWidth(1.2)
  c.drawCircle(0, 0, R, p)
  p.setStrokeWidth(0.6)
  c.drawCircle(0, 0, R * 0.66, p)
  ringText(Skia, lib, c, town.toUpperCase(), 0, 0, R * 0.75, face, R * 0.24, color)
  ringTextBelow(Skia, lib, c, `·  ${when.year}  ·`, 0, 0, R * 0.92, face, R * 0.22, color)
  const day = para(Skia, lib, String(when.day), face, { size: R * 0.56, color, lineHeight: R * 0.56 }, { width: R * 1.3, align: TextAlign.Center, maxLines: 1 })
  const mon = para(Skia, lib, when.month.slice(0, 3), face, { size: R * 0.2, color, tracking: 0.16 }, { width: R * 1.3, align: TextAlign.Center, maxLines: 1, upper: true })
  const h = day.getHeight() + mon.getHeight()
  day.paint(c, -R * 0.65, -h / 2 - R * 0.02)
  mon.paint(c, -R * 0.65, -h / 2 + day.getHeight())
}

// A receipt's barcode, w × h from (0, 0): guard bars a little longer, the rest from the seed.
function barcode(Skia, c, seed, w, h, color) {
  let r = seed >>> 0 || 1
  const rand = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0
    return r / 4294967296
  }
  const N = 95
  const u = w / N
  const p = Skia.Paint()
  p.setAntiAlias(true)
  p.setColor(Skia.Color(color))
  const guard = (i) => i < 3 || i >= N - 3 || (i >= 45 && i < 50)
  let i = 0
  let on = false
  while (i < N) {
    if (guard(i)) {
      if ((i < 3 && i % 2 === 0) || (i >= N - 3 && (N - 1 - i) % 2 === 0) || (i >= 45 && i < 50 && i % 2 === 1)) c.drawRect(Skia.XYWHRect(i * u, 0, u, h + 3), p)
      i++
      continue
    }
    // bars and spaces take turns, each one to three modules wide (spaces a touch narrower)
    on = !on
    const run = 1 + Math.floor(rand() * (on ? 3 : 2.4))
    for (let k = 0; k < run && i < N && !guard(i); k++, i++) if (on) c.drawRect(Skia.XYWHRect(i * u, 0, u + 0.05, h), p)
  }
}

// The size `text` sets at to fit `width` on one line: `st.size`, or smaller.
function fitSize(Skia, lib, text, font, st, width, upper) {
  const p = para(Skia, lib, text, font, st, { width: 1e5, maxLines: 1, upper })
  const w = p.getLongestLine()
  return w > width ? st.size * (width / w) * 0.97 : st.size
}

// what a letter is set with: its stationery, faces, ink, measures and a paragraph maker
function contextOf(Skia, lib, mail, W, s) {
  const ls = letterFor(mail)
  const st = ls.style
  const m = MARGINS[st] + (ls.edge === 'scallop' ? 4 : 0)
  const tw = W - 2 * m
  const ink = ls.inkHex
  const P = (text, font, sty, o = {}) => para(Skia, lib, text, font, sty, { width: tw, ...o })
  const bodyStyle = { size: s, color: ink, lineHeight: s * LEADING[st] }
  const mono = st === 'typed' || st === 'receipt'
  const charW = mono ? P('0000000000', ls.body, bodyStyle, { width: 1e5, maxLines: 1 }).getLongestLine() / 10 : 0
  return {
    Skia,
    lib,
    mail,
    ls,
    st,
    s,
    m,
    tw,
    ink,
    pen: st === 'typed' ? ls.penHex : ink,
    P,
    bodyStyle,
    mono,
    charW,
    handScale: FONTS[ls.hand]?.handScale ?? 1,
    muted: tint(ink, 0.64),
    hair: tint(ink, 0.24),
    when: dateOf(mail),
  }
}

const one = (p, extra = {}) => ({ pieces: [{ para: p, x: 0, y: 0, ink: 'ink' }], h: p.getHeight(), ...extra })

// --- the heads: who it's from, when, and what about -------------------------------------------

// A typed letter: the sender's name in spaced capitals across the top, their address under it in
// small type, the date to the right, "Re:" and the subject underlined, as a typist sets it.
function headTyped(x, els) {
  const { P, s, tw, ink, mail, ls } = x
  const pieces = []
  let y = 0
  const mastSt = { size: s * 1.5, color: ink, tracking: 0.34 }
  const mast = P(mail.from, ls.head, { ...mastSt, size: fitSize(x.Skia, x.lib, mail.from, ls.head, mastSt, tw * 0.96, true) }, { align: TextAlign.Center, upper: true, maxLines: 1 })
  pieces.push({ para: mast, x: 0, y, ink: 'ink' })
  y += mast.getHeight() + s * 0.15
  const addr = P([mail.address, mail.city].filter(Boolean).join('   ·   '), ls.body, { size: s * 0.64, color: x.muted, tracking: 0.06 }, { align: TextAlign.Center, upper: true, maxLines: 1 })
  pieces.push({ para: addr, x: 0, y, ink: 'ink' })
  y += addr.getHeight() + s * 2.4
  const date = P(`${x.when.day} ${x.when.month} ${x.when.year}`, ls.body, x.bodyStyle, { align: TextAlign.Right, maxLines: 1 })
  pieces.push({ para: date, x: 0, y, ink: 'ink' })
  y += date.getHeight() + x.bodyStyle.lineHeight
  const re = P(`Re: _${mail.subject}_`, ls.body, x.bodyStyle)
  pieces.push({ para: re, x: 0, y, ink: 'ink' })
  y += re.getHeight()
  els.push({ pieces, h: y, gap: x.bodyStyle.lineHeight, head: true })
  if (mail.greeting) els.push(one(P(mail.greeting, ls.body, x.bodyStyle), { gap: x.bodyStyle.lineHeight }))
}

// Stationery: the subject printed big across the top in display capitals, TO and FROM filled in
// by hand on their lines, a round date stamp beside them, and the greeting written by hand.
function headStationery(x, els) {
  const { P, s, tw, ink, mail, ls } = x
  const pieces = []
  let y = 0
  const titleSt = { size: s * 1.78, color: ink, tracking: 0.02, lineHeight: s * 1.78 * 1.02 }
  const title = P(mail.subject, ls.head, titleSt, { align: TextAlign.Center, upper: true })
  pieces.push({ para: title, x: 0, y, ink: 'ink' })
  y += title.getHeight() + s * 1.0
  const R = s * 1.95
  const colW = tw - 2 * R - s * 0.8
  const top = y
  for (const [label, name] of [
    ['To', 'David'],
    ['From', mail.name || mail.from],
  ]) {
    const lab = P(`${label}:`, ls.head, { size: s * 0.7, color: ink, tracking: 0.16 }, { upper: true, maxLines: 1, width: colW })
    const labW = lab.getLongestLine()
    const nm = P(name, ls.hand, { size: s * 1.42 * x.handScale, color: ink }, { maxLines: 1, width: colW - labW - s * 0.6 })
    const base = y + Math.max(baselineOf(nm), baselineOf(lab) + s * 0.4)
    pieces.push({ para: lab, x: 0, y: base - baselineOf(lab), ink: 'ink' })
    pieces.push({ para: nm, x: labW + s * 0.55, y: base - baselineOf(nm) - s * 0.08, ink: 'pen' })
    pieces.push({ rule: [labW + s * 0.3, base + s * 0.28, colW, base + s * 0.28], ink: tint(ink, 0.55), width: 0.6 })
    y = base + s * 1.05
  }
  const town = mail.city || 'Post'
  const when = x.when
  const cy = Math.max(top + R + 2, (top + y) / 2)
  pieces.push({ draw: (c) => dateStamp(x.Skia, x.lib, c, R, town, when, ls.head, tint(ink, 0.9)), x: tw - R - 1, y: cy })
  y = Math.max(y, cy + R) + s * 0.9
  els.push({ pieces, h: y, gap: s * 0.35, head: true })
  if (mail.greeting) {
    const g = P(mail.greeting, ls.hand, { size: s * 1.5 * x.handScale, color: ink })
    els.push({ pieces: [{ para: g, x: 0, y: 0, ink: 'pen' }], h: g.getHeight(), gap: s * 0.45 })
  }
}

// A receipt: the shop's wordmark, its address, a dashed rule, the subject in capitals, the date
// and time on one line, another dashed rule.
function headReceipt(x, els) {
  const { P, s, tw, ink, mail, ls } = x
  const pieces = []
  let y = 0
  const wordSt = { size: s * 2.15, weight: 600, color: ink, tracking: 0.1 }
  const word = P(mail.from, ls.head, { ...wordSt, size: fitSize(x.Skia, x.lib, mail.from, ls.head, wordSt, tw * 0.96, true) }, { align: TextAlign.Center, upper: true, maxLines: 1 })
  pieces.push({ para: word, x: 0, y, ink: 'ink' })
  y += word.getHeight() + s * 0.2
  const meta = { size: s * 0.82, color: x.muted, lineHeight: s * 0.82 * 1.45 }
  const addr = P(`${mail.address}\n${(mail.city || '').toUpperCase()}`, ls.body, meta, { align: TextAlign.Center })
  pieces.push({ para: addr, x: 0, y, ink: 'ink' })
  y += addr.getHeight() + s * 0.9
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink, 0.7), width: 0.8, dash: [3, 2.4] })
  y += s * 1.0
  const subj = P(mail.subject, ls.body, { size: s, weight: 600, color: ink, tracking: 0.04, lineHeight: s * 1.4 }, { upper: true })
  pieces.push({ para: subj, x: 0, y, ink: 'ink' })
  y += subj.getHeight() + s * 0.2
  const w = x.when
  const date = P(`${String(w.day).padStart(2, '0')}.${String(w.m).padStart(2, '0')}.${w.year}`, ls.body, meta, { maxLines: 1 })
  const time = P(mail.clock || '', ls.body, meta, { maxLines: 1, align: TextAlign.Right })
  pieces.push({ para: date, x: 0, y, ink: 'ink' }, { para: time, x: 0, y, ink: 'ink' })
  y += date.getHeight() + s * 0.7
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink, 0.7), width: 0.8, dash: [3, 2.4] })
  els.push({ pieces, h: y, gap: s * 1.2, head: true })
  if (mail.greeting) els.push(one(P(mail.greeting, ls.body, x.bodyStyle), { gap: s * 0.7 }))
}

// A letterhead: the office's name set as its wordmark, its address in the corner, a rule in its
// ink, then the date, and the subject as the letter's title.
function headLetterhead(x, els) {
  const { P, s, tw, ink, mail, ls } = x
  const pieces = []
  const addrSt = { size: s * 0.66, color: x.muted, lineHeight: s * 0.66 * 1.5 }
  const addr = P(`${mail.address}\n${mail.city || ''}`, ls.body, addrSt, { align: TextAlign.Right })
  const wordW = Math.min(tw * 0.62, tw - addr.getLongestLine() - s)
  const wordSt0 = { size: s * 1.5, weight: 500, color: ink, tracking: -0.005, lineHeight: s * 1.5 * 1.08 }
  // as big as it fits on a line, down to a little smaller; past that, it takes two
  const wordSt = { ...wordSt0, size: Math.max(s * 1.5 * 0.76, fitSize(x.Skia, x.lib, mail.from, ls.head, wordSt0, wordW * 0.95)) }
  wordSt.lineHeight = wordSt.size * 1.08
  const word = P(mail.from, ls.head, wordSt, { width: wordW, maxLines: 2 })
  pieces.push({ para: word, x: 0, y: 0, ink: 'ink' }, { para: addr, x: 0, y: 3, ink: 'ink' })
  let y = Math.max(word.getHeight(), addr.getHeight()) + s * 0.75
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink, 0.9), width: 0.9 })
  y += s * 1.6
  const date = P(`${x.when.day} ${x.when.month} ${x.when.year}`, ls.body, { size: s * 0.82, color: x.muted }, { maxLines: 1 })
  pieces.push({ para: date, x: 0, y, ink: 'ink' })
  y += date.getHeight() + s * 0.9
  const subj = P(mail.subject, ls.head, { size: s * 1.34, weight: 500, color: ink, lineHeight: s * 1.34 * 1.22 })
  pieces.push({ para: subj, x: 0, y, ink: 'ink' })
  y += subj.getHeight()
  els.push({ pieces, h: y, gap: s * 1.1, head: true })
  if (mail.greeting) els.push(one(P(mail.greeting, ls.body, x.bodyStyle), { gap: s * 0.7 }))
}

// A newsletter: its masthead between a heavy rule and a fine one, the issue and the date in small
// capitals, and the subject as the issue's headline in italic.
function headNewsletter(x, els) {
  const { P, s, tw, ink, mail, ls } = x
  const pieces = []
  let y = 0
  const mastSt = { size: s * 2.7, color: ink, tracking: -0.01 }
  const mast = P(mail.from, ls.head, { ...mastSt, size: fitSize(x.Skia, x.lib, mail.from, ls.head, mastSt, tw * 0.96) }, { align: TextAlign.Center, maxLines: 1 })
  pieces.push({ para: mast, x: 0, y, ink: 'ink' })
  y += mast.getHeight() + s * 0.2
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 1.6 })
  y += 2.8
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 0.5 })
  y += s * 0.5
  const w = x.when
  const said = JSON.stringify(mail.blocks || '').match(/issue (\d+)/i)
  const issue = said ? said[1] : 12 + (hashOf(mail.id) % 140)
  const lineText = `No. ${issue}   ·   ${w.weekday} ${w.day} ${w.month} ${w.year}   ·   ${mail.city || ''}`
  const lineSt = { size: s * 0.6, color: ink, tracking: 0.14 }
  // (a little narrower than the measure, as a phone's type sets a hair wider than the preview's)
  const line = P(lineText, ls.body, { ...lineSt, size: fitSize(x.Skia, x.lib, lineText, ls.body, lineSt, tw * 0.94, true) }, { align: TextAlign.Center, upper: true, maxLines: 1 })
  pieces.push({ para: line, x: 0, y, ink: 'ink' })
  y += line.getHeight() + s * 0.45
  pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 0.5 })
  y += s * 1.5
  const headSt = { size: s * 1.9, color: ink, italic: true, lineHeight: s * 1.9 * 1.06 }
  const head = P(mail.subject, ls.head, headSt, { align: TextAlign.Center })
  pieces.push({ para: head, x: 0, y, ink: 'ink' })
  y += head.getHeight()
  els.push({ pieces, h: y, gap: s * 1.3, head: true })
  if (mail.greeting) els.push(one(P(mail.greeting, ls.body, x.bodyStyle), { gap: s * 0.7 }))
}

// --- the email's blocks, as each stationery sets them -----------------------------------------

function blockEls(x, b, els, first) {
  const { P, s, tw, ink, st, ls, mono } = x
  const B = x.bodyStyle
  const lh = B.lineHeight
  const pgap = st === 'typed' ? lh : st === 'receipt' ? s * 0.95 : s * 0.75
  if (b.p) {
    // a newsletter's first paragraph is its standfirst, a size up
    const lede = st === 'newsletter' && first
    const p = P(b.p, ls.body, lede ? { ...B, size: s * 1.12, lineHeight: s * 1.12 * 1.46 } : B)
    els.push(one(p, { gap: pgap, split: p }))
    return
  }
  if (b.h) {
    let p
    if (st === 'typed') p = P(`_${b.h.toUpperCase()}_`, ls.body, B)
    else if (st === 'receipt') p = P(b.h, ls.body, { size: s * 0.96, weight: 600, color: ink, tracking: 0.08 }, { upper: true })
    else if (st === 'stationery') p = P(b.h, ls.head, { size: s * 0.98, color: ink, tracking: 0.08 }, { upper: true })
    else if (st === 'letterhead') p = P(b.h, ls.head, { size: s * 1.1, weight: 600, color: ink })
    else p = P(b.h, ls.head, { size: s * 1.5, color: ink, lineHeight: s * 1.5 * 1.1 })
    els.push(one(p, { gap: st === 'typed' ? 0 : s * 0.42, before: st === 'typed' ? 0 : s * 0.5, keepWithNext: true }))
    return
  }
  if (b.list) {
    const indent = mono ? x.charW * 2 : s * 1.15
    b.list.forEach((txt, i) => {
      const p = P(txt, ls.body, B, { width: tw - indent })
      const band = lineBands(p)[0]
      const mid = (band[0] + band[1]) / 2 + 0.5
      let mark
      if (mono) mark = { para: P('-', ls.body, B, { width: indent, maxLines: 1 }), x: 0, y: 0, ink: 'ink' }
      else if (st === 'stationery') mark = { ring: [s * 0.32, mid, s * 0.15], stroke: tint(ink), width: 0.8 }
      else if (st === 'newsletter') mark = { box: [s * 0.2, mid - s * 0.12, s * 0.24, s * 0.24, 0], fill: tint(ink) }
      else mark = { rule: [0, mid, s * 0.6, mid], ink: tint(ink), width: 0.9 }
      const last = i === b.list.length - 1
      els.push({ pieces: [mark, { para: p, x: indent, y: 0, ink: 'ink' }], h: p.getHeight(), gap: last ? pgap : mono ? 0 : s * 0.22 })
    })
    return
  }
  if (b.quote) {
    if (st === 'newsletter') {
      // a pull quote, between two short rules
      const q = P(b.quote, ls.head, { size: s * 1.4, color: ink, lineHeight: s * 1.4 * 1.2 }, { align: TextAlign.Center, width: tw - s * 2 })
      const g = s * 0.9
      const h = q.getHeight() + 2 * g
      els.push({ pieces: [{ rule: [tw / 2 - 20, 0, tw / 2 + 20, 0], ink: tint(ink), width: 0.8 }, { para: q, x: s, y: g, ink: 'ink' }, { rule: [tw / 2 - 20, h, tw / 2 + 20, h], ink: tint(ink), width: 0.8 }], h, gap: pgap, before: s * 0.3 })
      return
    }
    const indent = mono ? x.charW * 4 : s * 1.15
    const q = P(b.quote, ls.body, { ...B, color: tint(ink, 0.86) }, { width: tw - indent })
    const pieces = [{ para: q, x: indent, y: 0, ink: 'ink' }]
    if (!mono) pieces.unshift({ rule: [s * 0.15, 3, s * 0.15, q.getHeight() - 3], ink: tint(ink, 0.6), width: 1.2 })
    els.push({ pieces, h: q.getHeight(), gap: pgap, before: s * 0.1 })
    return
  }
  if (b.note) {
    if (st === 'typed') {
      els.push(one(P(`_NOTE_ — ${b.note}`, ls.body, B), { gap: pgap }))
      return
    }
    if (st === 'stationery') {
      // centred between two small ornaments
      const q = P(b.note, ls.body, { ...B, size: s * 1.04, lineHeight: s * 1.04 * 1.36 }, { align: TextAlign.Center, width: tw - s * 2.4 })
      const g = s * 0.95
      const h = q.getHeight() + 2 * g
      const orn = (y) => [
        { rule: [tw / 2 - 34, y, tw / 2 - 7, y], ink: tint(ink, 0.8), width: 0.6 },
        { ring: [tw / 2, y, 2], stroke: tint(ink, 0.8), width: 0.7 },
        { rule: [tw / 2 + 7, y, tw / 2 + 34, y], ink: tint(ink, 0.8), width: 0.6 },
      ]
      els.push({ pieces: [...orn(0), { para: q, x: s * 1.2, y: g, ink: 'ink' }, ...orn(h)], h, gap: pgap, before: s * 0.35 })
      return
    }
    const pad = s * 0.85
    const q = P(b.note, ls.body, { ...B, size: s * 0.95, lineHeight: s * 0.95 * 1.45 }, { width: tw - 2 * pad, align: st === 'receipt' ? TextAlign.Center : TextAlign.Left })
    const h = q.getHeight() + 2 * pad * 0.85
    const frame = st === 'receipt' ? { box: [0, 0, tw, h, 0], stroke: tint(ink, 0.75), width: 0.8, dash: [3, 2.4] } : st === 'newsletter' ? null : { box: [0, 0, tw, h, 0], stroke: tint(ink, 0.85), width: 0.75 }
    const pieces = frame ? [frame] : [{ rule: [0, 0, tw, 0], ink: tint(ink), width: 2 }, { rule: [0, h, tw, h], ink: tint(ink, 0.6), width: 0.5 }]
    pieces.push({ para: q, x: frame ? pad : 0, y: pad * 0.85, ink: 'ink' })
    els.push({ pieces, h, gap: pgap, before: s * 0.2 })
    return
  }
  if (b.rows) {
    if (st === 'typed') {
      // dot leaders, as a typist lines up a table
      const cols = Math.floor(tw / x.charW)
      b.rows.forEach((r, i) => {
        const [a, v] = [String(r[0]), String(r[1])]
        const n = cols - a.length - v.length - 2
        const line = n >= 2 ? `${a} ${'.'.repeat(n)} ${v}` : `${a}\n${' '.repeat(Math.max(0, cols - v.length))}${v}`
        const p = P(r[2] === 'total' ? `**${line}**` : line, ls.body, B, { width: tw + x.charW })
        els.push(one(p, { gap: i === b.rows.length - 1 ? pgap : 0 }))
      })
      return
    }
    const pad = st === 'receipt' ? s * 0.3 : s * 0.5
    const pieces = []
    let y = 0
    if (st !== 'receipt') pieces.push({ rule: [0, 0, tw, 0], ink: x.hair, width: 0.6 })
    b.rows.forEach((r, i) => {
      const total = r[2] === 'total'
      const rs = { size: s * (st === 'receipt' ? 1 : 0.92) * (total ? 1.06 : 1), lineHeight: s * 1.32 }
      if (total) {
        if (st === 'receipt') {
          pieces.push({ rule: [0, y + 1, tw, y + 1], ink: tint(ink), width: 0.6 }, { rule: [0, y + 3.4, tw, y + 3.4], ink: tint(ink), width: 0.6 })
          y += 4
        } else pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 0.9 })
      }
      const wt = total ? 600 : 400
      const label = P(r[0], ls.body, { ...rs, color: total || st === 'receipt' ? ink : x.muted, weight: wt }, { width: tw * 0.6 })
      const value = P(r[1], ls.body, { ...rs, color: ink, weight: total ? 600 : st === 'receipt' ? 400 : 500 }, { align: TextAlign.Right })
      const h = Math.max(label.getHeight(), value.getHeight()) + 2 * pad
      pieces.push({ para: label, x: 0, y: y + pad, ink: 'ink' }, { para: value, x: 0, y: y + pad, ink: 'ink' })
      y += h
      if (st !== 'receipt' && i < b.rows.length - 1 && b.rows[i + 1][2] !== 'total') pieces.push({ rule: [0, y, tw, y], ink: x.hair, width: 0.5 })
    })
    if (st === 'receipt') pieces.push({ rule: [0, y + s * 0.3, tw, y + s * 0.3], ink: tint(ink, 0.7), width: 0.8, dash: [3, 2.4] })
    else pieces.push({ rule: [0, y, tw, y], ink: x.hair, width: 0.6 })
    els.push({ pieces, h: y + (st === 'receipt' ? s * 0.3 : 0), gap: s * 1.0, before: s * 0.2 })
    return
  }
  if (b.attach) {
    const [name, detail] = b.attach
    if (mono) {
      const text = st === 'typed' ? `Enc.: ${name}${detail ? ` (${detail})` : ''}` : `ATTACHED  ${name}${detail ? `\n          ${detail}` : ''}`
      els.push(one(P(text, ls.body, B), { gap: pgap }))
      return
    }
    const w = Math.min(tw, s * 17)
    const h = s * 3.3
    const thumb = h - s * 1.1
    const nm = P(name, ls.body, { size: s * 0.88, weight: 560, color: ink }, { width: w - thumb - s * 1.8, maxLines: 1 })
    const det = P(detail || '', ls.body, { size: s * 0.74, color: x.muted }, { width: w - thumb - s * 1.8, maxLines: 1 })
    const ty = (h - nm.getHeight() - det.getHeight()) / 2
    els.push({
      pieces: [
        { box: [0, 0, w, h, 2], stroke: tint(ink, 0.45), width: 0.7 },
        { box: [s * 0.55 + thumb * 0.2, s * 0.55, thumb * 0.6, thumb, 1], stroke: tint(ink, 0.7), width: 0.8 },
        { rule: [s * 0.55 + thumb * 0.32, s * 0.55 + thumb * 0.36, s * 0.55 + thumb * 0.68, s * 0.55 + thumb * 0.36], ink: tint(ink, 0.5), width: 0.6 },
        { rule: [s * 0.55 + thumb * 0.32, s * 0.55 + thumb * 0.52, s * 0.55 + thumb * 0.68, s * 0.55 + thumb * 0.52], ink: tint(ink, 0.5), width: 0.6 },
        { rule: [s * 0.55 + thumb * 0.32, s * 0.55 + thumb * 0.68, s * 0.55 + thumb * 0.58, s * 0.55 + thumb * 0.68], ink: tint(ink, 0.5), width: 0.6 },
        { para: nm, x: thumb + s * 1.2, y: ty, ink: 'ink' },
        { para: det, x: thumb + s * 1.2, y: ty + nm.getHeight(), ink: 'ink' },
      ],
      h,
      gap: pgap,
      before: s * 0.2,
    })
  }
}

// --- the feet: the sign-off, the signature, a P.S., the small print --------------------------

function footTyped(x, els) {
  const { P, s, tw, mail, ls } = x
  const B = x.bodyStyle
  const pieces = []
  const x2 = Math.round(tw * 0.46)
  let y = 0
  const signoff = P(mail.signoff || '', ls.body, B, { width: tw - x2 })
  pieces.push({ para: signoff, x: x2, y, ink: 'ink' })
  y += signoff.getHeight() + s * 0.1
  // a person signs in pen over the space left for it, their name typed under; an office's name is
  // just typed
  if (!mail.org) {
    const sig = P(mail.name || mail.from, ls.hand, { size: s * 2.8 * x.handScale, color: x.pen }, { width: tw - x2 + s, maxLines: 1 })
    pieces.push({ para: sig, x: x2 - s * 0.3, y, ink: 'pen', sig: true, rot: -5 })
    y += sig.getHeight() * 0.86
  } else y += x.bodyStyle.lineHeight
  const typed = P(mail.from, ls.body, B, { width: tw - x2 + x.charW * 2, maxLines: 1 })
  pieces.push({ para: typed, x: x2, y, ink: 'ink', sig: mail.org ? true : undefined })
  y += typed.getHeight()
  if (mail.ps) {
    // and a P.S. added by hand, down the margin
    y += s * 1.3
    const ps = P(`P.S. ${mail.ps}`, ls.hand, { size: s * 1.34 * x.handScale, color: x.pen, lineHeight: s * 1.34 * x.handScale * 1.5 }, { width: tw * 0.8 })
    pieces.push({ para: ps, x: s * 0.3, y, ink: 'pen', rot: -2.2 })
    y += ps.getHeight()
  }
  y += s * 2.2
  const to = P('David\nBy email', ls.body, { ...B, size: s * 0.88, lineHeight: s * 0.88 * 1.4 })
  pieces.push({ para: to, x: 0, y, ink: 'ink' })
  y += to.getHeight()
  if (mail.footer) {
    y += s * 1.5
    const small = P(mail.footer, ls.body, { size: s * 0.66, color: x.muted, lineHeight: s * 0.66 * 1.5 }, { align: TextAlign.Center })
    pieces.push({ para: small, x: 0, y, ink: 'ink' })
    y += small.getHeight()
  }
  els.push({ pieces, h: y, gap: 0, before: s * 0.2, foot: true })
}

function footStationery(x, els) {
  const { P, s, mail, ls, ink } = x
  const B = x.bodyStyle
  const pieces = []
  let y = 0
  const signoff = P(mail.signoff || '', ls.body, B)
  pieces.push({ para: signoff, x: 0, y, ink: 'ink' })
  y += signoff.getHeight() - s * 0.1
  const sig = P(mail.name || mail.from, ls.hand, { size: s * 2.0 * x.handScale, color: ink }, { maxLines: 1 })
  pieces.push({ para: sig, x: s * 0.5, y, ink: 'pen', sig: true, rot: -3 })
  // (a P.S. tucks in under the signature's long tails)
  y += sig.getHeight() * (mail.ps ? 0.78 : 1)
  if (mail.ps) {
    y += s * 0.4
    const ps = P(`P.S. ${mail.ps}`, ls.body, { ...B, size: s * 0.94, lineHeight: s * 0.94 * 1.38 })
    pieces.push({ para: ps, x: 0, y, ink: 'ink' })
    y += ps.getHeight()
  }
  els.push({ pieces, h: y, gap: 0, before: s * 0.3, foot: true })
}

function footReceipt(x, els) {
  const { P, s, tw, mail, ls, ink } = x
  const B = x.bodyStyle
  const pieces = []
  let y = 0
  const signoff = P(mail.signoff || '', ls.body, B, { align: TextAlign.Center })
  pieces.push({ para: signoff, x: 0, y, ink: 'ink' })
  y += signoff.getHeight() + s * 0.15
  const name = P(mail.name || mail.from, ls.head, { size: s * 1.25, weight: 600, color: ink, tracking: 0.12 }, { align: TextAlign.Center, upper: true, maxLines: 1 })
  pieces.push({ para: name, x: 0, y, ink: 'ink', sig: true })
  y += name.getHeight() + s * 1.3
  const seed = hashOf(mail.id)
  const bw = Math.min(tw * 0.66, 210)
  const bh = s * 2.6
  pieces.push({ draw: (c) => barcode(x.Skia, c, seed, bw, bh, tint(ink)), x: (tw - bw) / 2, y })
  y += bh + 6
  const digits = String(seed).padStart(12, '0').slice(0, 12)
  const code = P(`${digits[0]} ${digits.slice(1, 6)} ${digits.slice(6, 11)} ${digits[11]}`, ls.body, { size: s * 0.72, color: ink, tracking: 0.2 }, { align: TextAlign.Center, maxLines: 1 })
  pieces.push({ para: code, x: 0, y, ink: 'ink' })
  y += code.getHeight()
  if (mail.footer) {
    y += s * 1.3
    const small = P(mail.footer, ls.body, { size: s * 0.7, color: x.muted, lineHeight: s * 0.7 * 1.5 }, { align: TextAlign.Center })
    pieces.push({ para: small, x: 0, y, ink: 'ink' })
    y += small.getHeight()
  }
  els.push({ pieces, h: y, gap: 0, before: s * 0.4, foot: true })
}

function footLetterhead(x, els) {
  const { P, s, tw, mail, ls, ink } = x
  const B = x.bodyStyle
  const pieces = []
  let y = 0
  const signoff = P(mail.signoff || '', ls.body, B)
  pieces.push({ para: signoff, x: 0, y, ink: 'ink' })
  y += signoff.getHeight() + s * 0.2
  const name = P(mail.name || mail.from, ls.head, { size: s * 1.14, weight: 600, color: ink }, { maxLines: 1 })
  pieces.push({ para: name, x: 0, y, ink: 'ink', sig: true })
  y += name.getHeight()
  if (mail.ps) {
    y += s * 0.8
    const ps = P(`P.S. ${mail.ps}`, ls.body, { ...B, size: s * 0.92, color: x.muted, lineHeight: s * 0.92 * 1.45 })
    pieces.push({ para: ps, x: 0, y, ink: 'ink' })
    y += ps.getHeight()
  }
  if (mail.footer) {
    y += s * 1.9
    pieces.push({ rule: [0, y, tw, y], ink: tint(ink, 0.5), width: 0.5 })
    y += s * 0.75
    const small = P(mail.footer, ls.body, { size: s * 0.64, color: x.muted, lineHeight: s * 0.64 * 1.6, tracking: 0.01 }, { align: TextAlign.Center })
    pieces.push({ para: small, x: 0, y, ink: 'ink' })
    y += small.getHeight()
  }
  els.push({ pieces, h: y, gap: 0, before: s * 0.2, foot: true })
}

function footNewsletter(x, els) {
  const { P, s, tw, mail, ls, ink } = x
  const B = x.bodyStyle
  const pieces = []
  let y = 0
  const signoff = P(mail.signoff || '', ls.body, B)
  pieces.push({ para: signoff, x: 0, y, ink: 'ink' })
  y += signoff.getHeight()
  const name = P(mail.name || mail.from, ls.head, { size: s * 1.5, color: ink, italic: true }, { maxLines: 1 })
  pieces.push({ para: name, x: 0, y, ink: 'ink', sig: true })
  y += name.getHeight()
  if (mail.ps) {
    y += s * 0.8
    const ps = P(`P.S. ${mail.ps}`, ls.body, { ...B, size: s * 0.92, lineHeight: s * 0.92 * 1.45 })
    pieces.push({ para: ps, x: 0, y, ink: 'ink' })
    y += ps.getHeight()
  }
  if (mail.footer) {
    y += s * 1.9
    pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 0.5 })
    y += 2.8
    pieces.push({ rule: [0, y, tw, y], ink: tint(ink), width: 1.6 })
    y += s * 0.8
    const small = P(mail.footer, ls.body, { size: s * 0.64, color: x.muted, lineHeight: s * 0.64 * 1.6, tracking: 0.02 }, { align: TextAlign.Center })
    pieces.push({ para: small, x: 0, y, ink: 'ink' })
    y += small.getHeight()
  }
  els.push({ pieces, h: y, gap: 0, before: s * 0.2, foot: true })
}

const HEADS = { typed: headTyped, stationery: headStationery, receipt: headReceipt, letterhead: headLetterhead, newsletter: headNewsletter }
const FEET = { typed: footTyped, stationery: footStationery, receipt: footReceipt, letterhead: footLetterhead, newsletter: footNewsletter }

/**
 * The email laid out, page by page. Each page is a list of pieces, in the page's points:
 *   { para, x, y, ink: 'ink' | 'pen', clip? ([top, bottom] of the paragraph shown), knockout?,
 *     sig?, rot? (degrees, about its top-left) }
 *   { rule: [x0, y0, x1, y1], ink (a colour), width, dash? }, { ring: [cx, cy, r], fill | stroke }
 *   { box: [x, y, w, h, r], fill } or { box, stroke, width, dash? }
 *   { draw (c → drawn with its origin at x, y), x, y }
 * Returns { pages, size } (size: the body's point size, the stationery's).
 */
export function typesetLetter(Skia, lib, mail, direction, W, L) {
  const d = resolve(direction)
  return setAt(Skia, lib, mail, d, W, L, letterFor(mail).size)
}

/**
 * The email set at body size `s` on its stationery. With `panel` (pt), it's one continuous sheet
 * instead of pages: no page breaks, and the sheet as long as it needs to be in whole panels (the
 * folds it was folded on), with at least `sheet.endPad` of paper below its last line and
 * `sheet.minPanels` panels.
 */
export function setAt(Skia, lib, mail, d, W, L, s, panel = 0, sheet = {}) {
  const x = contextOf(Skia, lib, mail, W, s)
  const { m, tw, ink, st, ls } = x
  const els = [] // { pieces (relative to the element's top-left), h, gap, before, split?, keepWithNext?, foot? }
  HEADS[st](x, els)
  blocksOf(mail).forEach((b, i) => blockEls(x, b, els, i === 0))
  FEET[st](x, els)

  // --- onto pages (or one sheet) -----------------------------------------------------------------
  const pages = [[]]
  let page = pages[0]
  let y = m
  const bottom = panel > 0 ? Infinity : L - m
  let marks = [] // the body's elements on this page: where their pieces start, their top
  const place = (el, top, i, continued = false) => {
    marks.push({ i, start: page.length, top, continued })
    for (const pc of el.pieces) page.push(moved(pc, m, top))
  }
  const newPage = () => {
    page = []
    marks = []
    pages.push(page)
    const n = para(Skia, lib, `— ${pages.length} —`, ls.body, { size: s * 0.66, color: tint(ink, 0.5), tracking: 0.1 }, { width: tw, align: TextAlign.Center })
    page.push({ para: n, x: m, y: m - 6, ink: 'ink' })
    y = m + n.getHeight() + s * 0.8
  }
  for (let i = 0; i < els.length; i++) {
    const el = els[i]
    y += el.before || 0
    // a heading stays with what follows it
    const need = el.keepWithNext && els[i + 1] ? el.h + el.gap + Math.min(els[i + 1].h, s * 3) : el.h
    if (y + need <= bottom) {
      place(el, y, i)
      y += el.h + el.gap
      continue
    }
    if (el.split && y + s * 3 <= bottom) {
      // a paragraph runs on over the page: the lines that fit here, the rest on the next
      const bands = lineBands(el.split)
      let cut = 0
      while (cut < bands.length && y + bands[cut][1] <= bottom) cut++
      if (cut > 0 && cut < bands.length) {
        const split = bands[cut][0]
        place({ pieces: [{ ...el.pieces[0], clip: [0, split] }] }, y, i)
        newPage()
        place({ pieces: [{ ...el.pieces[0], clip: [split, el.h] }] }, y - split, i, true)
        y += el.h - split + el.gap
        continue
      }
    }
    // the sign-off never turns the page on its own: the email's last block comes over with it
    const last = marks[marks.length - 1]
    const bring = el.foot && last && !last.continued && marks.length > 1 ? page.splice(last.start) : null
    newPage()
    if (bring) {
      const dy = y - last.top
      for (const pc of bring) page.push(moved(pc, 0, dy))
      const prev = els[last.i]
      y += prev.h + prev.gap + (el.before || 0)
    }
    place(el, y, i)
    y += el.h + el.gap
  }
  if (panel > 0) {
    const contentEnd = y
    const height = Math.max((sheet.minPanels ?? 3) * panel, Math.ceil((contentEnd + Math.max(m, sheet.endPad ?? m)) / panel) * panel)
    return { pages, size: s, height, contentEnd, style: st }
  }
  return { pages, size: s, style: st }
}

// draw one page's pieces of an ink ('ink' or 'pen') into a canvas
function drawPieces(Skia, c, pieces, which) {
  for (const pc of pieces) {
    if (pc.draw) {
      if ((pc.layer || 'ink') !== which) continue
      c.save()
      c.translate(pc.x, pc.y)
      pc.draw(c)
      c.restore()
      continue
    }
    if (pc.photo) {
      if (which !== 'ink') continue
      const [ax, ay] = pc.at || [0, 0]
      c.save()
      c.translate(ax, ay)
      c.drawCircle(pc.ring[0] - ax, pc.ring[1] - ay, pc.ring[2], pc.photo)
      c.restore()
      continue
    }
    if (pc.rule || pc.ring || pc.box) {
      if ((pc.layer || 'ink') !== which) continue
      const p = Skia.Paint()
      p.setAntiAlias(true)
      if (pc.fill) p.setColor(Skia.Color(pc.fill))
      else {
        p.setStyle(PaintStyle.Stroke)
        p.setStrokeWidth(pc.width)
        p.setColor(Skia.Color(pc.stroke || pc.ink))
      }
      if (pc.dash) p.setPathEffect(Skia.PathEffect.MakeDash(pc.dash, 0))
      if (pc.rule) {
        const [x0, y0, x1, y1] = pc.rule
        const b = Skia.PathBuilder.Make()
        b.moveTo(x0, y0)
        b.lineTo(x1, y1)
        c.drawPath(b.build(), p)
      } else if (pc.ring) c.drawCircle(pc.ring[0], pc.ring[1], pc.ring[2], p)
      else {
        const [x, y, w, h, r] = pc.box
        if (r > 0) c.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), p)
        else c.drawRect(Skia.XYWHRect(x, y, w, h), p)
      }
      continue
    }
    if (pc.ink !== which) continue
    c.save()
    if (pc.clip) c.clipRect(Skia.XYWHRect(pc.x - 4, pc.y + pc.clip[0], 10000, pc.clip[1] - pc.clip[0]), 1, true)
    if (pc.rot) c.rotate(pc.rot, pc.x, pc.y + pc.para.getHeight() * 0.6)
    if (pc.knockout) {
      // printed reversed: the words are where the ink isn't
      const out = Skia.Paint()
      out.setBlendMode(BlendMode.DstOut)
      c.saveLayer(out)
      pc.para.paint(c, pc.x, pc.y)
      c.restore()
    } else pc.para.paint(c, pc.x, pc.y)
    c.restore()
  }
}

/** Each page of the letter as two pictures, W × L: what's printed (`ink`) and what's written (`pen`). */
export function recordLetterPages(Skia, lib, mail, direction, W, L) {
  const { pages, size } = typesetLetter(Skia, lib, mail, direction, W, L)
  return {
    size,
    pages: pages.map((pieces) => {
      const out = {}
      for (const which of ['ink', 'pen']) {
        const rec = Skia.PictureRecorder()
        const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, L))
        drawPieces(Skia, c, pieces, which)
        out[which] = rec.finishRecordingAsPicture()
      }
      return out
    }),
  }
}

/** The first page, both inks in one picture (the app's letter, for now). */
export function recordLetterFirstPage(Skia, lib, mail, direction, W, L) {
  const { pages } = typesetLetter(Skia, lib, mail, direction, W, L)
  const rec = Skia.PictureRecorder()
  const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, L))
  drawPieces(Skia, c, pages[0], 'ink')
  drawPieces(Skia, c, pages[0], 'pen')
  return rec.finishRecordingAsPicture()
}

/**
 * The letter as one long sheet, W wide and as tall as it needs (in whole panels of `panel` pt, the
 * folds it was folded on): what's printed (`ink`) and written (`pen`), for reading it on a phone.
 */
export function recordLetterSheet(Skia, lib, mail, direction, W, panel = 160, sheet = {}) {
  const d = resolve(direction)
  const s = letterFor(mail).size
  const { pages, height, contentEnd, style } = setAt(Skia, lib, mail, d, W, 1e7, s, panel, sheet)
  const out = { size: s, height, contentEnd, style }
  for (const which of ['ink', 'pen']) {
    const rec = Skia.PictureRecorder()
    const c = rec.beginRecording(Skia.XYWHRect(0, 0, W, height))
    drawPieces(Skia, c, pages[0], which)
    out[which] = rec.finishRecordingAsPicture()
  }
  return out
}
