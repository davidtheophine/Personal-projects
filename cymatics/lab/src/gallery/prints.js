// The Gallery's prints: a photograph's mask (R the grains' coverage, G the plate, B powder;
// patterns/photo.js) made into a picture as a real process would make it. One file per family in
// print/, the fields they share in print/fields.js. Plain JS: they run in the Gallery's workers
// (printWorker.js) and in Node.
//
//   const img = printOf(mask, kind)   → ImageData (or { width, height, data } outside a browser)
//   PRINT_KINDS                       the kinds, e.g. 'ink.etching', 'cyanotype'
//
// The Gallery's switch (families, versions, words) is families.js.
import { fieldsOf } from './print/fields.js'
import { etching, letterpress, marbled, stipple } from './print/ink.js'
import { line, outline, tattoo } from './print/pen.js'
import { banknote, hatched } from './print/engraving.js'
import { cyanotype } from './print/cyanotype.js'
import { mercury } from './print/mercury.js'
import { holoFoil, silverFoil } from './print/foil.js'
import { caustics } from './print/caustics.js'

const PRINTS = {
  'ink.etching': etching,
  'ink.stipple': stipple,
  'ink.letterpress': letterpress,
  'ink.marbled': marbled,
  'ink.line': line,
  'ink.outline': outline,
  'ink.tattoo': tattoo,
  'engraving.banknote': banknote,
  'engraving.hatched': hatched,
  cyanotype,
  mercury,
  'foil.silver': silverFoil,
  'foil.holographic': holoFoil,
  caustics,
}

export const PRINT_KINDS = Object.keys(PRINTS)

export function printOf(mask, kind) {
  const print = PRINTS[kind]
  if (!print) throw new Error(`no print called ${kind}`)
  return print(fieldsOf(mask))
}
