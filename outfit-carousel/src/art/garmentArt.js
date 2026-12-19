import { makeCanvas, toTexture, fabricWash, shade } from './canvas.js'

// Procedural garment silhouettes. This module owns *what a garment looks like* --
// swapping to keyed product photos happens here and nowhere else.

const S = 512
const seam = (ctx, tone) => {
  ctx.strokeStyle = shade(tone, -0.10)
  ctx.lineWidth = 3
  ctx.stroke()
}

function drawTop(ctx, tone) {
  const cx = S / 2
  ctx.fillStyle = tone
  ctx.beginPath()
  // shoulders out to sleeve cuffs, body tapering slightly to the hem
  ctx.moveTo(cx - 96, 150)
  ctx.lineTo(cx - 150, 176)   // left shoulder -> sleeve top
  ctx.lineTo(cx - 186, 268)
  ctx.lineTo(cx - 132, 292)   // cuff
  ctx.lineTo(cx - 112, 232)
  ctx.lineTo(cx - 104, 392)   // down the side to the hem
  ctx.lineTo(cx + 104, 392)
  ctx.lineTo(cx + 112, 232)
  ctx.lineTo(cx + 132, 292)
  ctx.lineTo(cx + 186, 268)
  ctx.lineTo(cx + 150, 176)
  ctx.lineTo(cx + 96, 150)
  ctx.quadraticCurveTo(cx, 186, cx - 96, 150) // neckline
  ctx.closePath()
  ctx.fill()
  seam(ctx, tone)
}

function drawBottom(ctx, tone) {
  const cx = S / 2
  ctx.fillStyle = tone
  ctx.beginPath()
  ctx.moveTo(cx - 78, 128)    // waistband
  ctx.lineTo(cx + 78, 128)
  ctx.lineTo(cx + 86, 240)
  ctx.lineTo(cx + 74, 424)    // right leg out
  ctx.lineTo(cx + 16, 424)
  ctx.lineTo(cx + 6, 258)     // inseam notch
  ctx.lineTo(cx - 6, 258)
  ctx.lineTo(cx - 16, 424)
  ctx.lineTo(cx - 74, 424)    // left leg
  ctx.lineTo(cx - 86, 240)
  ctx.closePath()
  ctx.fill()
  seam(ctx, tone)
}

function drawHead(ctx, tone) {
  const cx = S / 2
  ctx.fillStyle = tone
  // crown
  ctx.beginPath()
  ctx.ellipse(cx, 276, 104, 88, 0, Math.PI, 0)
  ctx.closePath()
  ctx.fill()
  seam(ctx, tone)
  // brim
  ctx.beginPath()
  ctx.ellipse(cx + 18, 278, 152, 26, 0, 0, Math.PI * 2)
  ctx.fillStyle = shade(tone, -0.06)
  ctx.fill()
  seam(ctx, tone)
}

function oneShoe(ctx, cx, cy, k, tone, flip) {
  const f = flip ? -1 : 1
  const X = (v) => cx + f * v * k
  const Y = (v) => cy + v * k
  ctx.fillStyle = tone
  ctx.beginPath()
  ctx.moveTo(X(-74), Y(40))
  ctx.lineTo(X(-70), Y(-24))
  ctx.quadraticCurveTo(X(-44), Y(-42), X(-24), Y(-24)) // ankle collar
  ctx.quadraticCurveTo(X(26), Y(-12), X(72), Y(22))    // instep -> toe box
  ctx.quadraticCurveTo(X(80), Y(34), X(70), Y(40))
  ctx.closePath()
  ctx.fill()
  seam(ctx, tone)
  ctx.beginPath()                                       // sole
  ctx.moveTo(X(-76), Y(40))
  ctx.lineTo(X(71), Y(41))
  ctx.quadraticCurveTo(X(78), Y(58), X(56), Y(60))
  ctx.lineTo(X(-64), Y(60))
  ctx.quadraticCurveTo(X(-80), Y(58), X(-76), Y(40))
  ctx.closePath()
  ctx.fillStyle = shade(tone, 0.3)
  ctx.fill()
  seam(ctx, tone)
}

// A pair, not a single shoe -- one side-profile shoe under a front-facing form
// reads as a mistake. Back shoe first, slightly inset and darker for depth.
function drawFeet(ctx, tone) {
  const cx = S / 2
  oneShoe(ctx, cx + 18, 268, 1.02, shade(tone, -0.07), false)
  oneShoe(ctx, cx - 34, 300, 1.12, tone, false)
}

const DRAW = { tops: drawTop, bottoms: drawBottom, head: drawHead, feet: drawFeet }

const cache = new Map()

export function garmentTexture(item) {
  if (cache.has(item.id)) return cache.get(item.id)
  const { canvas, ctx } = makeCanvas(S)
  const draw = DRAW[item.rail]
  if (draw) {
    draw(ctx, item.tone)
    fabricWash(ctx, S, 0.022)
  }
  const tex = toTexture(canvas)
  cache.set(item.id, tex)
  return tex
}
