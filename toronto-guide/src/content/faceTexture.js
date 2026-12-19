import * as THREE from 'three'
import { ATLAS, COLORS, SHEET } from '../guideConfig.js'

// Renders the panel faces into a single wide atlas canvas (one column per
// panel) and returns it as a CanvasTexture. One atlas per side; the whole sheet
// is a single continuous mesh, so its content has to live in one texture.

const SERIF_DISPLAY = 'Didot, "Bodoni 72", "Playfair Display", Georgia, serif'
const SERIF_TEXT = 'Georgia, "Times New Roman", serif'
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif'

function hairline(ctx, x1, y, x2, color = COLORS.hair, w = 1.5) {
  ctx.strokeStyle = color
  ctx.lineWidth = w
  ctx.beginPath()
  ctx.moveTo(x1, y + 0.5)
  ctx.lineTo(x2, y + 0.5)
  ctx.stroke()
}

function smallCaps(ctx, text, x, y, { size, color, family = SANS, align = 'left', track = 2, weight = 400 } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.font = `${weight} ${size}px ${family}`
  ctx.letterSpacing = `${track}px`
  ctx.fillText(text.toUpperCase(), x, y)
  ctx.restore()
}

function wrap(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ')
  let line = ''
  let cy = y
  for (const w of words) {
    const test = line ? line + ' ' + w : w
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy)
      line = w
      cy += lineH
    } else {
      line = test
    }
  }
  if (line) ctx.fillText(line, x, cy)
  return cy + lineH
}

// --- tall category face (w × 2w) ------------------------------------------

function drawCategory(ctx, w, h, spec) {
  const c = spec.category
  const M = w * 0.1

  smallCaps(ctx, 'Toronto', M, M * 0.72, { size: w * 0.028, color: COLORS.muted, track: 3 })
  smallCaps(ctx, c.label, w - M, M * 0.72, { size: w * 0.028, color: COLORS.accent, align: 'right', track: 3 })
  hairline(ctx, M, M, w - M, COLORS.ink, 2)

  ctx.fillStyle = COLORS.ink
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `400 ${w * 0.122}px ${SERIF_DISPLAY}`
  const titleY = M + w * 0.19
  ctx.fillText(c.title, M, titleY)

  ctx.save()
  ctx.textAlign = 'right'
  ctx.fillStyle = COLORS.accent
  ctx.font = `400 ${w * 0.088}px ${SERIF_DISPLAY}`
  ctx.fillText(c.index, w - M, titleY - w * 0.004)
  ctx.restore()

  ctx.fillStyle = COLORS.muted
  ctx.font = `italic 400 ${w * 0.046}px ${SERIF_TEXT}`
  const standY = titleY + w * 0.09
  ctx.fillText(c.standfirst, M, standY)

  const listTop = standY + w * 0.07
  const listBottom = h - M * 1.5
  hairline(ctx, M, listTop - w * 0.03, w - M, COLORS.ink, 2)

  const rows = c.entries.length
  const rowH = (listBottom - listTop) / rows
  const textCol = M + w * 0.14

  c.entries.forEach((e, i) => {
    const top = listTop + i * rowH
    if (i > 0) hairline(ctx, M, top, w - M, COLORS.hair, 1)

    ctx.save()
    ctx.fillStyle = COLORS.accent
    ctx.textAlign = 'left'
    ctx.font = `400 ${w * 0.085}px ${SERIF_DISPLAY}`
    ctx.fillText(String(i + 1).padStart(2, '0'), M, top + rowH * 0.42)
    ctx.restore()

    ctx.fillStyle = COLORS.ink
    ctx.textAlign = 'left'
    ctx.font = `400 ${w * 0.062}px ${SERIF_TEXT}`
    ctx.fillText(e.name, textCol, top + rowH * 0.34)

    smallCaps(ctx, e.area, textCol, top + rowH * 0.53, { size: w * 0.03, color: COLORS.muted, track: 1.5 })

    ctx.fillStyle = COLORS.ink
    ctx.globalAlpha = 0.82
    ctx.font = `400 ${w * 0.038}px ${SANS}`
    wrap(ctx, e.note, textCol, top + rowH * 0.72, w - M - textCol, w * 0.05)
    ctx.globalAlpha = 1
  })

  hairline(ctx, M, h - M, w - M, COLORS.hair, 1.5)
  smallCaps(ctx, 'A Folding Guide', M, h - M * 0.5, { size: w * 0.026, color: COLORS.muted, track: 2 })
  smallCaps(ctx, `${c.index} / 05`, w - M, h - M * 0.5, { size: w * 0.026, color: COLORS.muted, align: 'right', track: 2 })
}

// --- cover + description (split by the vertical crease at mid-height) ------

function drawCoverDesc(ctx, w, h, spec) {
  const cov = spec.cover
  const d = spec.description
  const M = w * 0.1
  const mid = h / 2

  // TOP HALF — cover (a square region; this is all you see when closed)
  ctx.strokeStyle = COLORS.hair
  ctx.lineWidth = 1.5
  ctx.strokeRect(M * 0.7, M * 0.7, w - M * 1.4, mid - M * 1.1)

  ctx.textAlign = 'center'
  smallCaps(ctx, cov.kicker, w / 2, h * 0.1, { size: w * 0.03, color: COLORS.accent, align: 'center', track: 3.5 })

  ctx.fillStyle = COLORS.ink
  ctx.textBaseline = 'middle'
  ctx.font = `400 ${w * 0.135}px ${SERIF_DISPLAY}`
  ctx.letterSpacing = `${w * 0.004}px`
  ctx.fillText(cov.title, w / 2 + w * 0.004, h * 0.2)
  ctx.letterSpacing = '0px'

  hairline(ctx, w * 0.32, h * 0.255, w * 0.68, COLORS.ink, 1.5)
  ctx.fillStyle = COLORS.muted
  ctx.textBaseline = 'alphabetic'
  ctx.font = `italic 400 ${w * 0.038}px ${SERIF_TEXT}`
  ctx.fillText(cov.subtitle, w / 2, h * 0.3)
  smallCaps(ctx, cov.edition, w / 2, h * 0.41, { size: w * 0.025, color: COLORS.muted, align: 'center', track: 3 })

  // BOTTOM HALF — description (revealed by the vertical unfold)
  ctx.textAlign = 'left'
  smallCaps(ctx, d.kicker, M, mid + w * 0.11, { size: w * 0.03, color: COLORS.accent, track: 3 })
  hairline(ctx, M, mid + w * 0.15, w - M, COLORS.hair, 1.5)

  let y = mid + w * 0.24
  ctx.fillStyle = COLORS.ink
  ctx.globalAlpha = 0.88
  ctx.font = `400 ${w * 0.042}px ${SERIF_TEXT}`
  for (const para of d.body) {
    y = wrap(ctx, para, M, y, w - 2 * M, w * 0.06)
    y += w * 0.02
  }
  ctx.globalAlpha = 1

  y += w * 0.03
  d.legend.forEach((name, i) => {
    const ry = y + i * w * 0.075
    ctx.fillStyle = COLORS.accent
    ctx.textAlign = 'left'
    ctx.font = `400 ${w * 0.04}px ${SERIF_DISPLAY}`
    ctx.fillText(String(i + 1).padStart(2, '0'), M, ry)
    ctx.fillStyle = COLORS.ink
    ctx.font = `400 ${w * 0.042}px ${SERIF_TEXT}`
    ctx.fillText(name, M + w * 0.11, ry)
    hairline(ctx, M, ry + w * 0.022, w - M, COLORS.hair, 1)
  })

  smallCaps(ctx, d.credit, w / 2, h - M * 0.5, { size: w * 0.022, color: COLORS.muted, align: 'center', track: 1.5 })
}

const DRAW = { category: drawCategory, coverdesc: drawCoverDesc }

// Build one side's atlas: faces laid left→right, one column each. `mirror`
// pre-flips each face horizontally so the back reads correctly after the flip.
export function makeAtlas(faces, { mirror = false } = {}) {
  const fw = ATLAS.faceW
  const fh = ATLAS.faceH
  const canvas = document.createElement('canvas')
  canvas.width = fw * SHEET.panels
  canvas.height = fh
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = COLORS.paper
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  faces.forEach((spec, i) => {
    ctx.save()
    if (mirror) {
      ctx.translate((i + 1) * fw, 0)
      ctx.scale(-1, 1) // mirror within this column, in place
    } else {
      ctx.translate(i * fw, 0)
    }
    DRAW[spec.type](ctx, fw, fh, spec)
    ctx.restore()
  })

  const t = new THREE.CanvasTexture(canvas)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
