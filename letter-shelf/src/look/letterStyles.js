// The stationery each email comes printed on. Real post isn't all one paper: a friend writes on
// coloured stationery with a scalloped edge, in one coloured ink; a colleague types a letter on
// plain stock and signs it in pen; a shop sends a receipt, its ends pinked; an office sends its
// letterhead; a magazine its masthead. Each is set in two faces (and a pen, for what's written by
// hand), on its own paper tint and edge.

/** Paper tints: a little colour, never much. */
export const TINTS = { ivory: '#F7F5EE', cream: '#F4EEE2', blush: '#F5E7E3', sky: '#E9EEF4', sage: '#EBF0E7', white: '#FAFAF7', butter: '#F6F0DC' }
/** Inks: each letter is printed in one. */
export const INKS = { black: '#1F1E1D', red: '#A8352B', navy: '#1F3866', forest: '#2C4B36', plum: '#5B2C51', brown: '#4A3222' }
/** Pens, for a signature or a note added by hand. */
export const PENS = { green: '#2E6A4D', blue: '#2846A0', black: '#262626' }

/** The kinds of stationery: their faces (head, body, a hand) and how the paper takes the ink. */
export const LETTER_STYLES = {
  typed: { label: 'Typed letter', head: 'librecaslontext', body: 'courierprime', hand: 'homemadeapple', press: 'typewriter', size: 13 },
  stationery: { label: 'Stationery', head: 'dmserifdisplay', body: 'ebgaramond', hand: 'mrssaintdelafield', press: 'print', size: 16.5 },
  receipt: { label: 'Receipt', head: 'oswald', body: 'ibmplexmono', hand: 'reeniebeanie', press: 'print', size: 12.2 },
  letterhead: { label: 'Letterhead', head: 'librecaslontext', body: 'instrumentsans', hand: 'mrssaintdelafield', press: 'print', size: 14.5 },
  newsletter: { label: 'Newsletter', head: 'instrumentserif', body: 'librecaslontext', hand: 'mrssaintdelafield', press: 'print', size: 14 },
}

/** The edges paper is cut with. */
export const EDGES = { straight: 'Straight', scallop: 'Scalloped', pinked: 'Pinked', notched: 'Notched corners', deckle: 'Deckled' }

// who writes on what
const BY_MAIL = {
  amara: { style: 'stationery', tint: 'cream', ink: 'red', edge: 'scallop' },
  kettle: { style: 'newsletter', tint: 'butter', ink: 'brown', edge: 'straight' },
  larkspur: { style: 'letterhead', tint: 'white', ink: 'navy', edge: 'straight' },
  juniper: { style: 'receipt', tint: 'white', ink: 'black', edge: 'pinked' },
  theo: { style: 'typed', tint: 'ivory', ink: 'black', pen: 'blue', edge: 'straight' },
  jules: { style: 'stationery', tint: 'sky', ink: 'navy', edge: 'deckle' },
  loop: { style: 'letterhead', tint: 'white', ink: 'black', edge: 'straight' },
  hana: { style: 'stationery', tint: 'sage', ink: 'forest', edge: 'deckle' },
  northline: { style: 'letterhead', tint: 'cream', ink: 'forest', edge: 'notched' },
  marco: { style: 'stationery', tint: 'blush', ink: 'red', edge: 'scallop' },
  halden: { style: 'letterhead', tint: 'white', ink: 'navy', edge: 'straight' },
  commonroom: { style: 'newsletter', tint: 'cream', ink: 'plum', edge: 'notched' },
  nadia: { style: 'stationery', tint: 'blush', ink: 'plum', edge: 'scallop' },
  fieldnote: { style: 'newsletter', tint: 'butter', ink: 'forest', edge: 'straight' },
  mum: { style: 'stationery', tint: 'sky', ink: 'navy', edge: 'scallop' },
  northgrid: { style: 'receipt', tint: 'white', ink: 'black', edge: 'pinked' },
  felix: { style: 'stationery', tint: 'cream', ink: 'brown', edge: 'deckle' },
  paperline: { style: 'letterhead', tint: 'white', ink: 'black', edge: 'straight' },
  ines: { style: 'typed', tint: 'ivory', ink: 'black', pen: 'green', edge: 'straight' },
  parcelpoint: { style: 'receipt', tint: 'white', ink: 'black', edge: 'pinked' },
  harbourview: { style: 'newsletter', tint: 'white', ink: 'navy', edge: 'straight' },
  studiomono: { style: 'receipt', tint: 'white', ink: 'black', edge: 'pinked' },
  tide: { style: 'letterhead', tint: 'white', ink: 'navy', edge: 'straight' },
  frame: { style: 'newsletter', tint: 'sky', ink: 'plum', edge: 'straight' },
  stride: { style: 'letterhead', tint: 'white', ink: 'red', edge: 'straight' },
  atelier: { style: 'newsletter', tint: 'cream', ink: 'plum', edge: 'straight' },
  fernhouse: { style: 'newsletter', tint: 'sage', ink: 'forest', edge: 'straight' },
  harbourline: { style: 'letterhead', tint: 'sky', ink: 'navy', edge: 'straight' },
}

/** The stationery `mail` is printed on: { style, label, head, body, hand, press, size, tint, ink,
 *  pen, edge } with its colours as hex (tintHex, inkHex, penHex). */
export function letterFor(mail) {
  const pick = BY_MAIL[mail?.id] || (mail?.org ? { style: 'letterhead', tint: 'white', ink: 'black', edge: 'straight' } : { style: 'typed', tint: 'ivory', ink: 'black', pen: 'blue', edge: 'straight' })
  const st = LETTER_STYLES[pick.style] || LETTER_STYLES.typed
  return { ...st, ...pick, tintHex: TINTS[pick.tint] || TINTS.white, inkHex: INKS[pick.ink] || INKS.black, penHex: PENS[pick.pen || 'blue'] }
}

/**
 * The sheet's outline for its edge, w × h pt, as a path — or null for a straight (or deckled:
 * the paper shader tears that) edge. Scalloped: a stamp's perforation all round, big; pinked: the
 * zig-zag of pinking shears across the top and the foot; notched: a ticket's round-cut corners.
 */
export function letterEdgePath(Skia, edge, w, h, PathOp) {
  const rect = Skia.PathBuilder.Make().addRect(Skia.XYWHRect(0, 0, w, h)).build()
  if (edge === 'scallop') {
    const r = 5.2
    const holes = Skia.PathBuilder.Make()
    const along = (len) => {
      const n = Math.max(2, Math.round(len / 15))
      return Array.from({ length: n + 1 }, (_, i) => (len * i) / n)
    }
    for (const x of along(w)) {
      holes.addCircle(x, 0, r)
      holes.addCircle(x, h, r)
    }
    for (const y of along(h)) {
      holes.addCircle(0, y, r)
      holes.addCircle(w, y, r)
    }
    return Skia.Path.MakeFromOp(rect, holes.build(), PathOp.Difference)
  }
  if (edge === 'pinked') {
    const p = 9
    const d = 3.6
    const n = Math.max(2, Math.round(w / p))
    const step = w / n
    const b = Skia.PathBuilder.Make()
    b.moveTo(0, d)
    for (let i = 0; i < n; i++) {
      b.lineTo(step * (i + 0.5), 0)
      b.lineTo(step * (i + 1), d)
    }
    b.lineTo(w, h - d)
    for (let i = n - 1; i >= 0; i--) {
      b.lineTo(step * (i + 0.5), h)
      b.lineTo(step * i, h - d)
    }
    b.close()
    return b.build()
  }
  if (edge === 'notched') {
    const r = 10
    const corners = Skia.PathBuilder.Make()
    for (const [x, y] of [[0, 0], [w, 0], [w, h], [0, h]]) corners.addCircle(x, y, r)
    return Skia.Path.MakeFromOp(rect, corners.build(), PathOp.Difference)
  }
  return null
}
