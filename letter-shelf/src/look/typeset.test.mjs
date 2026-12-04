import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fontFiles, fontKit } from './fonts.js'
import { DIRECTIONS } from './direction.js'
import { initialsOf, setAt, typesetLetter, wordCount } from './typeset.js'
import { LETTER_STYLES, letterEdgePath, letterFor } from './letterStyles.js'
import { PathOp } from './enums.js'
import { MAIL } from '../data/mail.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../..')
const require = createRequire(import.meta.url)
const ck = join(root, 'node_modules/canvaskit-wasm/bin/full')
const { JsiSkApi } = require(join(root, 'node_modules/@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia.js'))
const W = 350
const L = 480

let lib = null
async function setup() {
  if (lib) return lib
  const CK = await require(join(ck, 'canvaskit.js'))({ locateFile: (f) => join(ck, f) })
  const Skia = JsiSkApi(CK)
  const loaded = fontFiles().map(([id, style, file]) => [id, style, Skia.Typeface.MakeFreeTypeFaceFromData(Skia.Data.fromBytes(new Uint8Array(readFileSync(join(root, 'assets/fonts', file)))))])
  lib = { Skia, kit: fontKit(Skia, loaded) }
  return lib
}

test('each stationery reads at its own size, every kind is in the inbox, and initials read right', () => {
  for (const [k, st] of Object.entries(LETTER_STYLES)) assert.ok(st.size >= 12 && st.size <= 17, `${k}: ${st.size} pt`)
  const used = new Set(MAIL.map((m) => letterFor(m).style))
  for (const k of Object.keys(LETTER_STYLES)) assert.ok(used.has(k), `someone writes on ${k}`)
  // people write on stationery or type; receipts, letterheads and newsletters come from organisations
  for (const m of MAIL) if (['receipt', 'letterhead', 'newsletter'].includes(letterFor(m).style)) assert.ok(m.org, `${m.id} is an organisation`)
  assert.equal(initialsOf('Amara Osei'), 'AO')
  assert.equal(initialsOf('Kettle & Co.'), 'KC')
  assert.equal(initialsOf('The Fieldnote'), 'F')
  assert.equal(initialsOf('Inês Carvalho'), 'IC')
})

test('the cut edges are shapes inside the sheet (a straight or deckled one is the rectangle)', async () => {
  const { Skia } = await setup()
  for (const edge of ['scallop', 'pinked', 'notched']) {
    const path = letterEdgePath(Skia, edge, 386, 800, PathOp)
    const b = path.computeTightBounds()
    assert.ok(b.x >= -0.01 && b.y >= -0.01 && b.x + b.width <= 386.01 && b.y + b.height <= 800.01, `${edge} inside the sheet`)
    // the middle of the sheet is paper; a corner (scalloped, notched) or the tip of a tooth isn't
    assert.ok(path.contains(193, 400), `${edge}: paper in the middle`)
    assert.ok(!path.contains(edge === 'pinked' ? 1 : 0.5, 0.5), `${edge}: cut at its corner`)
  }
  assert.equal(letterEdgePath(Skia, 'straight', 386, 800, PathOp), null)
  assert.equal(letterEdgePath(Skia, 'deckle', 386, 800, PathOp), null)
})

test('every letter sets on one to three pages (a very long one on a few more), and nothing runs off a page', async () => {
  const { Skia, kit } = await setup()
  for (const key of ['bond']) {
    for (const mail of MAIL) {
      const { pages, size } = typesetLetter(Skia, { kit }, mail, DIRECTIONS[key], W, L)
      // (a very long email runs to several pages: the phone reads it as one sheet)
      assert.ok(pages.length >= 1 && pages.length <= (mail.long ? 8 : 3), `${key}/${mail.id}: ${pages.length} pages`)
      // a page is never turned for the sign-off alone: past its number, sign-off, signature, P.S.
      // and small print, the last page carries some of the email
      const footOnly = 1 + 2 + (mail.ps ? 1 : 0) + (mail.footer ? 1 : 0)
      assert.ok(pages.length === 1 || pages.at(-1).filter((pc) => pc.para).length > footOnly, `${key}/${mail.id}: the last page has the email's end, not just its sign-off`)
      assert.ok(Math.abs(size - letterFor(mail).size) < 1e-6, `${key}/${mail.id}: ${size} pt`)
      for (const [i, page] of pages.entries()) {
        for (const pc of page) {
          if (!pc.para) continue
          const bottom = pc.clip ? pc.y + pc.clip[1] : pc.y + pc.para.getHeight()
          assert.ok(bottom <= L - 30 + 6, `${key}/${mail.id} page ${i + 1}: a piece ends at ${bottom.toFixed(1)}`)
        }
      }
    }
  }
})

test('a short email fits a page or two; it is always signed, once, on its last page', async () => {
  const { Skia, kit } = await setup()
  for (const mail of MAIL) {
    const { pages } = typesetLetter(Skia, { kit }, mail, DIRECTIONS.bond, W, L)
    if (wordCount(mail) <= 45 && !mail.org) assert.ok(pages.length <= 2, `${mail.id} (${wordCount(mail)} words) on ${pages.length} pages`)
    const sig = pages.at(-1).filter((pc) => pc.sig)
    assert.equal(sig.length, 1, `${mail.id}: signed on its last page`)
  }
})

test('read on a phone, a letter is one long sheet in whole panels, signed under its last lines, with paper to spare below', async () => {
  const { Skia, kit } = await setup()
  const panel = 160
  for (const key of ['bond']) {
    for (const mail of MAIL) {
      const s = letterFor(mail).size
      const { pages, height, contentEnd } = setAt(Skia, { kit }, mail, DIRECTIONS[key], W, 1e7, s, panel, { minPanels: 5, endPad: 60 })
      assert.equal(pages.length, 1, `${key}/${mail.id}: one sheet`)
      assert.ok(height >= 5 * panel && height % panel === 0, `${key}/${mail.id}: ${height} pt`)
      const paras = pages[0].filter((pc) => pc.para)
      const bottom = Math.max(...paras.map((pc) => pc.y + pc.para.getHeight()))
      // its last line is where it says, and there's paper enough below it
      assert.ok(Math.abs(bottom - contentEnd) < 1, `${key}/${mail.id}: ends at ${bottom.toFixed(1)}, says ${contentEnd.toFixed(1)}`)
      assert.ok(contentEnd <= height - 60, `${key}/${mail.id}: ${(height - contentEnd).toFixed(0)} pt below its last line`)
      // signed straight after the letter, not pushed to the foot of the sheet
      const body = paras.filter((pc) => !pc.sig)
      const sig = paras.find((pc) => pc.sig)
      const above = Math.max(...body.filter((pc) => pc.y < sig.y).map((pc) => pc.y + pc.para.getHeight()))
      assert.ok(sig.y - above < 3 * s + 10, `${key}/${mail.id}: signed ${(sig.y - above).toFixed(0)} pt below the email`)
      if (mail.long) assert.ok(height >= 8 * panel, `${key}/${mail.id}: a long letter needs scrolling (${height} pt)`)
    }
  }
})
