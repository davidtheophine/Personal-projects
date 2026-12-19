import { makeCanvas, toTexture, fabricWash } from './canvas.js'

// A tailor's dress form rather than a person -- it shares a rendering language
// with the drawn garments, and it sidesteps every question a photographic body
// would raise about which body.

const S = 1024

export function figureTexture(ink = '#cfc7b8') {
  const { canvas, ctx } = makeCanvas(S)
  const cx = S / 2
  ctx.fillStyle = ink

  // head
  ctx.beginPath()
  ctx.ellipse(cx, 168, 62, 76, 0, 0, Math.PI * 2)
  ctx.fill()
  // neck
  ctx.fillRect(cx - 26, 226, 52, 60)

  // torso: shoulders -> waist -> hips, the classic dress-form curve
  ctx.beginPath()
  ctx.moveTo(cx - 150, 306)
  ctx.quadraticCurveTo(cx - 172, 400, cx - 116, 484)  // ribcage in to waist
  ctx.quadraticCurveTo(cx - 96, 520, cx - 128, 566)   // out to hip
  ctx.quadraticCurveTo(cx - 140, 604, cx - 96, 618)
  ctx.lineTo(cx + 96, 618)
  ctx.quadraticCurveTo(cx + 140, 604, cx + 128, 566)
  ctx.quadraticCurveTo(cx + 96, 520, cx + 116, 484)
  ctx.quadraticCurveTo(cx + 172, 400, cx + 150, 306)
  ctx.quadraticCurveTo(cx, 274, cx - 150, 306)
  ctx.closePath()
  ctx.fill()

  // arms, held slightly away from the body so tops read against them
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * 128, 318)
    ctx.quadraticCurveTo(cx + s * 168, 414, cx + s * 156, 572)
    ctx.lineTo(cx + s * 126, 572)
    ctx.quadraticCurveTo(cx + s * 138, 424, cx + s * 104, 342)
    ctx.closePath()
    ctx.fill()
  }

  // legs
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(cx + s * 18, 606)
    ctx.lineTo(cx + s * 104, 606)
    ctx.quadraticCurveTo(cx + s * 96, 780, cx + s * 82, 912)
    ctx.lineTo(cx + s * 30, 912)
    ctx.quadraticCurveTo(cx + s * 26, 780, cx + s * 18, 606)
    ctx.closePath()
    ctx.fill()
  }

  fabricWash(ctx, S, 0.018)
  return toTexture(canvas)
}
