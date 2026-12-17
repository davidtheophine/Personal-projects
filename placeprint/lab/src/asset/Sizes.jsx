// The words' sizes. Click a piece of the words on the print (the name, the temperature, the sky,
// the small print) and a dial beside it sizes it; the Words folder has the same, with a chip for
// each piece there is. A dial runs from small to the most the piece can grow: clear of the other
// words and the mark, on the page, and while it still grows (a line fitted to its room stops there).
import { useMemo } from 'react'
import { Dial } from '../explorer/dials.jsx'
import { Chips } from '../explorer/pickers.jsx'
import { keyOf } from '../lab/vary.js'
import { PIECES, SIZE_FIELDS, piecesOf, ratioOf, ratioed, sizeRange } from './words.jsx'
import { pick, usePick } from './pick.js'

const CHIP = { name: 'Name', big: 'Temperature', head: 'Sky', small: 'Small print' }

/** the dial for one piece. ctx: the print on the stage (its design, facts, readings), with this
 * design's sizes on it */
export function SizeDial({ piece, design, update, ctx, id = 'size.dial' }) {
  const P = PIECES[piece]
  const base = ctx ? { ...ctx.design, ...Object.fromEntries(SIZE_FIELDS.map((f) => [f, design[f]])) } : null
  // the range moves with everything but this piece's own size (so it holds still while you drag;
  // the facts are made afresh with every layout, but from the design and the scene, both in the key)
  const others = base ? keyOf({ ...base, [P.field]: undefined }) : ''
  const range = useMemo(() => (base ? sizeRange(base, ctx.facts, ctx.readings, piece) : null), [others, piece, ctx && ctx.readings]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!range) return null
  const value = Math.min(range.hi, Math.max(range.lo, design[P.field] ?? 1))
  const step = ratioed(design) && piece === 'big'
  const format = (v) => (step ? `${ratioOf({ bigSize: v }).toFixed(1)}× the name` : `${Math.round(v * 100)}%`)
  return <Dial id={id} label={P.label.replace(/^The /, '').replace(/^./, (c) => c.toUpperCase())} value={value} min={range.lo} max={Math.max(range.hi, range.lo + 0.01)} step={0.01} format={format} mark={range.lo <= 1 && 1 <= range.hi ? 1 : undefined} disabled={range.hi - range.lo < 0.02} onChange={(v) => update({ [P.field]: Math.round(v * 100) / 100 })} />
}

/** the Words folder's row: a chip for each piece the print has, and the picked one's dial */
export function SizeRow({ design, update }) {
  const { piece, ctx } = usePick()
  const have = piecesOf(ctx && ctx.layout)
  if (!have.length) return null
  const on = have.includes(piece) ? piece : null
  return (
    <>
      <Chips id="size" label="Size" value={on} options={have.map((k) => [k, CHIP[k], `Size ${PIECES[k].label.toLowerCase()}`])} onChange={(k) => pick.set({ piece: k })} />
      {on ? <SizeDial piece={on} design={design} update={update} ctx={ctx} /> : null}
    </>
  )
}
