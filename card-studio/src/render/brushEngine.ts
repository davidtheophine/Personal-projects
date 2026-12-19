// Freehand brush strokes on a 2D canvas. The flat editor owns a drawing canvas
// at texture resolution; it calls strokeSegment as the pointer moves, then
// flattens the canvas to a PNG data URL for the model on pointer-up.

export type BrushType = "pen" | "marker" | "glow" | "eraser"

export interface BrushSettings {
  type: BrushType
  color: string
  size: number // px at the drawing-canvas resolution
}

export interface Pt {
  x: number
  y: number
}

export const BRUSHES: { type: BrushType; label: string }[] = [
  { type: "pen", label: "Pen" },
  { type: "marker", label: "Marker" },
  { type: "glow", label: "Glow" },
  { type: "eraser", label: "Eraser" },
]

/** Apply per-brush drawing state to the context. */
function applyBrush(ctx: CanvasRenderingContext2D, s: BrushSettings): void {
  ctx.lineCap = "round"
  ctx.lineJoin = "round"
  ctx.shadowBlur = 0
  ctx.globalAlpha = 1
  switch (s.type) {
    case "eraser":
      ctx.globalCompositeOperation = "destination-out"
      ctx.strokeStyle = "rgba(0,0,0,1)"
      ctx.lineWidth = s.size
      break
    case "marker":
      ctx.globalCompositeOperation = "source-over"
      ctx.globalAlpha = 0.45
      ctx.strokeStyle = s.color
      ctx.lineWidth = s.size
      break
    case "glow":
      ctx.globalCompositeOperation = "lighter"
      ctx.strokeStyle = s.color
      ctx.shadowBlur = s.size
      ctx.shadowColor = s.color
      ctx.lineWidth = Math.max(1, s.size * 0.4)
      break
    case "pen":
    default:
      ctx.globalCompositeOperation = "source-over"
      ctx.strokeStyle = s.color
      ctx.lineWidth = s.size
      break
  }
}

function resetBrush(ctx: CanvasRenderingContext2D): void {
  ctx.globalAlpha = 1
  ctx.shadowBlur = 0
  ctx.globalCompositeOperation = "source-over"
}

/** Draw one segment from `from` to `to`. */
export function strokeSegment(
  ctx: CanvasRenderingContext2D,
  from: Pt,
  to: Pt,
  s: BrushSettings,
): void {
  ctx.save()
  applyBrush(ctx, s)
  ctx.beginPath()
  ctx.moveTo(from.x, from.y)
  ctx.lineTo(to.x, to.y)
  ctx.stroke()
  resetBrush(ctx)
  ctx.restore()
}

/** Draw a dot (single tap). */
export function strokeDot(ctx: CanvasRenderingContext2D, at: Pt, s: BrushSettings): void {
  ctx.save()
  applyBrush(ctx, s)
  ctx.beginPath()
  ctx.arc(at.x, at.y, Math.max(0.5, ctx.lineWidth / 2), 0, Math.PI * 2)
  ctx.fillStyle = s.type === "eraser" ? "rgba(0,0,0,1)" : s.color
  ctx.fill()
  resetBrush(ctx)
  ctx.restore()
}

export const BRUSH_COLORS = [
  "#ff5d5d", "#ff9a4d", "#ffd23f", "#3ec46d", "#28e0c4",
  "#4d9cff", "#7c5cff", "#ff5d8f", "#ffffff", "#1b1b1f",
]
