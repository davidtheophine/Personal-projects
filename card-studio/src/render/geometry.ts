// 2D canvas geometry helpers shared by the compositor, templates and export.

export type Ctx = CanvasRenderingContext2D

/** Trace a rounded-rectangle path (does not fill/stroke). */
export function roundedRectPath(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2))
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Compute the draw rect to cover-fit a source (sw x sh) into `box`, with an
 * extra zoom (`scale`) and a normalized pan (`offX`/`offY`, fraction of box).
 */
export function coverRect(
  sw: number,
  sh: number,
  box: Box,
  scale = 1,
  offX = 0,
  offY = 0,
): Box {
  const base = Math.max(box.w / sw, box.h / sh)
  const s = base * scale
  const w = sw * s
  const h = sh * s
  const x = box.x + (box.w - w) / 2 + offX * box.w
  const y = box.y + (box.h - h) / 2 + offY * box.h
  return { x, y, w, h }
}

/** Draw text shrunk to fit `maxWidth` (never grows past the requested size). */
export function fitText(
  ctx: Ctx,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontPx: number,
  makeFont: (px: number) => string,
): void {
  let px = fontPx
  ctx.font = makeFont(px)
  while (ctx.measureText(text).width > maxWidth && px > 6) {
    px -= Math.max(1, px * 0.06)
    ctx.font = makeFont(px)
  }
  ctx.fillText(text, x, y)
}

/** Multiply a normalized box by pixel dimensions. */
export function px(box: Box, W: number, H: number): Box {
  return { x: box.x * W, y: box.y * H, w: box.w * W, h: box.h * H }
}
