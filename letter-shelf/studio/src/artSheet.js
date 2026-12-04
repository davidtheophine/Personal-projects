// A sheet of art stamps printed through the paper shader on the GPU, exactly as the Stamp Lab's
// stage prints them — for looking at many at once (studio/scripts/art-print.mjs screenshots it).
// It draws the sheet in .cache/art-sheet.json (/__studio/art/sheet):
//   { k (CSS px to the pt), dpr, ground, gap, rows: [[{ design, mail (an id), label? }, …], …] }
// and sets window.__artDone = { w, h } when it's drawn.
import { boot, drawPrinted, loadArt, makePreview, stampSizeOf } from './lab/render.js'
import { addArtworks } from '@app/src/look/art/library.js'
import { MAIL } from '@app/src/data/mail.js'

const byId = Object.fromEntries(MAIL.map((m) => [m.id, m]))
const env = await boot()
const [spec, picks] = await Promise.all([fetch('/__studio/art/sheet', { cache: 'no-store' }).then((r) => r.json()), fetch('/__studio/art/picks', { cache: 'no-store' }).then((r) => r.json())])
addArtworks(picks.picks || [])
// { suggest: { works: [id…], n, seed, mail } }: a row of the lab's suggestions for each work (its
// hero first), as the Studio would make them
let rows = spec.rows || []
if (spec.suggest) {
  const { artTemplates, heroOf, suggest } = await import('./lab/vary.js')
  void artTemplates
  const byArt = Object.fromEntries((picks.picks || []).map((a) => [a.id, a]))
  rows = spec.suggest.works.map((id, wi) => {
    const hero = heroOf(byArt[id])
    const mail = spec.suggest.mail || MAIL[(wi * 7 + 3) % MAIL.length].id
    const list = [hero, ...suggest(hero, {}, spec.suggest.n || 8, (spec.suggest.seed || 7) + wi * 101)]
    return list.map((design, i) => ({ mail, design, label: i ? '' : 'its own look' }))
  })
}
const ids = [...new Set(rows.flat().map((cell) => cell.design && cell.design.art).filter(Boolean))]
await Promise.all(ids.map((id) => loadArt(id, spec.size || 'big')))
const k = spec.k || 4
const dpr = spec.dpr || 2
const gap = spec.gap ?? 24
const label = spec.labels !== false
// every cell room for the widest and the tallest stamp (66 × 64 pt at the poster stamp's 1.08)
const cw = 66 * 1.08 * k + gap
const ch = 64 * 1.08 * k + gap + (label ? 18 : 0)
const cols = Math.max(1, ...rows.map((r) => r.length))
const W = Math.ceil(cols * cw + gap)
const H = Math.ceil(rows.length * ch + gap)
const el = document.getElementById('c')
const pv = makePreview(el, W, H, dpr)
const { Skia } = env
const c = pv.canvas
c.save()
c.scale(dpr, dpr)
c.drawColor(Skia.Color(spec.ground || '#0B0B0C'))
rows.forEach((row, ri) => {
  row.forEach((cell, ci) => {
    // its own sender's words (a design's `from`), or the cell's
    const mail = byId[cell.design && cell.design.from] || byId[cell.mail] || MAIL[0]
    const x0 = gap + ci * cw
    const y0 = gap + ri * ch
    // centred in its cell
    const { w, h } = stampSizeOf(mail, cell.design)
    const sx = x0 + (cw - gap - w * k) / 2
    const sy = y0 + (ch - gap - (label ? 18 : 0) - h * k) / 2
    drawPrinted(c, mail, cell.design, sx, sy, k, dpr)
    if (label && cell.label) {
      const b = Skia.ParagraphBuilder.Make({ textAlign: 2, maxLines: 1 }, env.kit.provider)
      b.pushStyle({ fontFamilies: ['ls-inter'], fontSize: 11, color: Skia.Color(spec.labelColor || '#B8B4AC') })
      b.addText(cell.label)
      b.pop()
      const p = b.build()
      p.layout(cw - gap)
      p.paint(c, x0, y0 + ch - gap - 14)
    }
  })
})
c.restore()
pv.surface.flush()
window.__artDone = { w: W, h: H }
