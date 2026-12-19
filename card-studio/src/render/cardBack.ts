import { roundedRectPath, type Ctx } from "./geometry"
import { RADIUS_FRAC } from "./composite"

const FONT = '"Geist Variable", system-ui, sans-serif'

// A friendly, symmetric-ish default card back (not user-editable in v1).
// Drawn "upright"; use makeBackCanvas({ mirror: true }) for the 3D back face,
// which the mesh rotates 180° about Y.
export function drawCardBack(ctx: Ctx, W: number, H: number): void {
  ctx.clearRect(0, 0, W, H)
  ctx.save()
  roundedRectPath(ctx, 0, 0, W, H, RADIUS_FRAC * W)
  ctx.clip()

  // gradient ground
  const g = ctx.createLinearGradient(0, 0, W, H)
  g.addColorStop(0, "#2a1546")
  g.addColorStop(1, "#0f1030")
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  // subtle dot lattice
  ctx.fillStyle = "rgba(255,255,255,0.05)"
  const step = 0.09 * W
  for (let y = step; y < H; y += step) {
    for (let x = step; x < W; x += step) {
      ctx.beginPath()
      ctx.arc(x, y, 0.006 * W, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // centered badge
  const bx = 0.5 * W
  const by = 0.42 * H
  const r = 0.16 * W
  const badge = ctx.createLinearGradient(bx - r, by - r, bx + r, by + r)
  badge.addColorStop(0, "#ff9a4d")
  badge.addColorStop(1, "#ff5d8f")
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.4)"
  ctx.shadowBlur = 0.04 * W
  roundedRectPath(ctx, bx - r, by - r, r * 2, r * 2, 0.06 * W)
  ctx.fillStyle = badge
  ctx.fill()
  ctx.restore()

  // sparkle glyph
  ctx.fillStyle = "#ffffff"
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `700 ${Math.round(0.2 * W)}px ${FONT}`
  ctx.fillText("✦", bx, by + 0.01 * H)

  // wordmark
  ctx.fillStyle = "rgba(255,255,255,0.92)"
  ctx.font = `800 ${Math.round(0.05 * H)}px ${FONT}`
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${0.01 * W}px`
  } catch {
    /* ignore */
  }
  ctx.fillText("CARD STUDIO", bx, 0.66 * H)
  ctx.font = `500 ${Math.round(0.026 * H)}px ${FONT}`
  ctx.fillStyle = "rgba(255,255,255,0.55)"
  try {
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = "0px"
  } catch {
    /* ignore */
  }
  ctx.fillText("made with love", bx, 0.72 * H)

  ctx.restore()
}

export function makeBackCanvas(
  W: number,
  H: number,
  opts: { mirror?: boolean } = {},
): HTMLCanvasElement {
  const c = document.createElement("canvas")
  c.width = W
  c.height = H
  const ctx = c.getContext("2d")!
  if (opts.mirror) {
    ctx.translate(W, 0)
    ctx.scale(-1, 1)
  }
  drawCardBack(ctx, W, H)
  return c
}
