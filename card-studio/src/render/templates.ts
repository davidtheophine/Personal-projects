import type { CardFields } from "@/state/cardModel"
import { roundedRectPath, type Box, type Ctx } from "./geometry"

export interface TextSlot {
  key: keyof CardFields
  x: number // normalized anchor
  y: number
  w: number // normalized max width
  align: CanvasTextAlign
  baseline?: CanvasTextBaseline
  size: number // fraction of card height -> font px
  weight: number
  color: string
  uppercase?: boolean
  letterSpacing?: number // fraction of card width
  italic?: boolean
  family?: string
}

/**
 * A card template. Draw contract (composite calls in this order):
 *   1. drawBackground  — everything BEHIND the photo (bg fill + art-window mat)
 *   2. <photo drawn into artWindow by composite>
 *   3. drawFrame       — over the photo, UNDER the text (borders, text backplates)
 *   4. <text slots drawn by composite>
 */
export interface Template {
  id: string
  name: string
  swatches: string[] // colours for the picker chip
  artWindow: Box & { radius: number } // radius = fraction of card width
  slots: TextSlot[]
  drawBackground: (ctx: Ctx, W: number, H: number) => void
  drawFrame: (ctx: Ctx, W: number, H: number) => void
}

function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function pill(ctx: Ctx, cx: number, cy: number, w: number, h: number, fill: string) {
  roundedRectPath(ctx, cx - w / 2, cy - h / 2, w, h, h / 2)
  ctx.fillStyle = fill
  ctx.fill()
}

function matBehind(ctx: Ctx, aw: Box, radius: number, W: number, H: number, fill = "#ffffff") {
  ctx.save()
  ctx.shadowColor = "rgba(0,0,0,0.22)"
  ctx.shadowBlur = 0.03 * W
  ctx.shadowOffsetY = 0.007 * H
  roundedRectPath(ctx, aw.x - 6, aw.y - 6, aw.w + 12, aw.h + 12, radius)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
}

const px = (b: Box, W: number, H: number): Box => ({ x: b.x * W, y: b.y * H, w: b.w * W, h: b.h * H })

// ---------------------------------------------------------------------------

const confetti: Template = {
  id: "confetti",
  name: "Confetti",
  swatches: ["#ff7a4d", "#ff5d8f", "#ffd23f"],
  artWindow: { x: 0.1, y: 0.175, w: 0.8, h: 0.46, radius: 0.05 },
  slots: [
    { key: "displayName", x: 0.5, y: 0.115, w: 0.86, align: "center", baseline: "middle", size: 0.062, weight: 800, color: "#ffffff", uppercase: true, letterSpacing: 0.004 },
    { key: "role", x: 0.5, y: 0.695, w: 0.66, align: "center", baseline: "middle", size: 0.036, weight: 800, color: "#7a2f13", uppercase: true, letterSpacing: 0.006 },
    { key: "team", x: 0.5, y: 0.752, w: 0.8, align: "center", baseline: "middle", size: 0.028, weight: 600, color: "#ffffff" },
    { key: "tagline", x: 0.5, y: 0.887, w: 0.76, align: "center", baseline: "middle", size: 0.031, weight: 500, color: "#5a1e0c", italic: true },
  ],
  drawBackground(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, "#ff9a4d")
    g.addColorStop(0.55, "#ff6a6a")
    g.addColorStop(1, "#ff5d8f")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const rnd = seeded(7)
    const colors = ["#ffd23f", "#ffffff", "#6ee7d3", "#ffb0c9"]
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W
      const y = rnd() * H
      const s = (0.008 + rnd() * 0.016) * W
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rnd() * Math.PI)
      ctx.globalAlpha = 0.5
      ctx.fillStyle = colors[(rnd() * colors.length) | 0]
      ctx.fillRect(-s / 2, -s / 6, s, s / 3)
      ctx.restore()
    }
    ctx.globalAlpha = 1
    matBehind(ctx, px(confetti.artWindow, W, H), 0.055 * W, W, H)
  },
  drawFrame(ctx, W, H) {
    pill(ctx, 0.5 * W, 0.695 * H, 0.5 * W, 0.062 * H, "#ffd23f")
    roundedRectPath(ctx, 0.1 * W, 0.845 * H, 0.8 * W, 0.085 * H, 0.03 * W)
    ctx.fillStyle = "rgba(255,255,255,0.82)"
    ctx.fill()
  },
}

const sunrise: Template = {
  id: "sunrise",
  name: "Sunrise",
  swatches: ["#ffe066", "#ff9e57", "#ff6f91"],
  artWindow: { x: 0.14, y: 0.2, w: 0.72, h: 0.44, radius: 0.36 },
  slots: [
    { key: "displayName", x: 0.5, y: 0.115, w: 0.86, align: "center", baseline: "middle", size: 0.06, weight: 800, color: "#5c2a00", letterSpacing: 0.002 },
    { key: "role", x: 0.5, y: 0.71, w: 0.8, align: "center", baseline: "middle", size: 0.036, weight: 700, color: "#8a3b00", uppercase: true, letterSpacing: 0.008 },
    { key: "team", x: 0.5, y: 0.765, w: 0.8, align: "center", baseline: "middle", size: 0.028, weight: 600, color: "#a85a1f" },
    { key: "tagline", x: 0.5, y: 0.88, w: 0.78, align: "center", baseline: "middle", size: 0.031, weight: 500, color: "#5c2a00", italic: true },
  ],
  drawBackground(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, "#ffe98a")
    g.addColorStop(0.5, "#ffb057")
    g.addColorStop(1, "#ff6f91")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(0.5 * W, 0.42 * H)
    ctx.globalAlpha = 0.14
    ctx.fillStyle = "#fff6d6"
    for (let i = 0; i < 16; i++) {
      ctx.rotate((Math.PI * 2) / 16)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0.02 * W, -0.9 * H)
      ctx.lineTo(-0.02 * W, -0.9 * H)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    ctx.globalAlpha = 1
    // circular mat behind the round photo window
    const cx = 0.5 * W
    const cy = 0.42 * H
    ctx.save()
    ctx.shadowColor = "rgba(120,40,0,0.28)"
    ctx.shadowBlur = 0.03 * W
    ctx.beginPath()
    ctx.arc(cx, cy, 0.36 * W + 8, 0, Math.PI * 2)
    ctx.fillStyle = "#fffaf0"
    ctx.fill()
    ctx.restore()
  },
  drawFrame() {
    /* nothing over the photo */
  },
}

const spotlight: Template = {
  id: "spotlight",
  name: "Spotlight",
  swatches: ["#12123a", "#7c5cff", "#28e0c4"],
  artWindow: { x: 0.12, y: 0.185, w: 0.76, h: 0.47, radius: 0.06 },
  slots: [
    { key: "displayName", x: 0.5, y: 0.115, w: 0.88, align: "center", baseline: "middle", size: 0.064, weight: 800, color: "#ffffff", letterSpacing: 0.002 },
    { key: "role", x: 0.5, y: 0.705, w: 0.8, align: "center", baseline: "middle", size: 0.036, weight: 700, color: "#28e0c4", uppercase: true, letterSpacing: 0.01 },
    { key: "team", x: 0.5, y: 0.76, w: 0.8, align: "center", baseline: "middle", size: 0.028, weight: 600, color: "#b9b6e0" },
    { key: "tagline", x: 0.5, y: 0.885, w: 0.8, align: "center", baseline: "middle", size: 0.03, weight: 500, color: "#d9d7f0", italic: true },
  ],
  drawBackground(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, "#1a1450")
    g.addColorStop(1, "#0c0c2a")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const glow = ctx.createRadialGradient(0.5 * W, 0.4 * H, 0.02 * W, 0.5 * W, 0.4 * H, 0.5 * W)
    glow.addColorStop(0, "rgba(124,92,255,0.55)")
    glow.addColorStop(0.6, "rgba(40,224,196,0.16)")
    glow.addColorStop(1, "rgba(0,0,0,0)")
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
  },
  drawFrame(ctx, W, H) {
    const aw = px(spotlight.artWindow, W, H)
    roundedRectPath(ctx, aw.x - 5, aw.y - 5, aw.w + 10, aw.h + 10, 0.06 * W)
    ctx.lineWidth = 0.01 * W
    ctx.strokeStyle = "#28e0c4"
    ctx.shadowColor = "rgba(40,224,196,0.8)"
    ctx.shadowBlur = 0.03 * W
    ctx.stroke()
    ctx.shadowBlur = 0
  },
}

const bubble: Template = {
  id: "bubble",
  name: "Bubblegum",
  swatches: ["#8ee3ff", "#c8a2ff", "#ffffff"],
  artWindow: { x: 0.11, y: 0.18, w: 0.78, h: 0.46, radius: 0.05 },
  slots: [
    { key: "displayName", x: 0.5, y: 0.115, w: 0.86, align: "center", baseline: "middle", size: 0.06, weight: 800, color: "#3a2a7a", letterSpacing: 0.002 },
    { key: "role", x: 0.5, y: 0.7, w: 0.62, align: "center", baseline: "middle", size: 0.034, weight: 800, color: "#ffffff", uppercase: true, letterSpacing: 0.006 },
    { key: "team", x: 0.5, y: 0.752, w: 0.8, align: "center", baseline: "middle", size: 0.027, weight: 600, color: "#5a4aa0" },
    { key: "tagline", x: 0.5, y: 0.88, w: 0.78, align: "center", baseline: "middle", size: 0.03, weight: 500, color: "#3a2a7a", italic: true },
  ],
  drawBackground(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, W, H)
    g.addColorStop(0, "#a8ecff")
    g.addColorStop(1, "#d9b8ff")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    const rnd = seeded(21)
    for (let i = 0; i < 18; i++) {
      const x = rnd() * W
      const y = rnd() * H
      const r = (0.02 + rnd() * 0.05) * W
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = "rgba(255,255,255,0.22)"
      ctx.fill()
    }
    matBehind(ctx, px(bubble.artWindow, W, H), 0.055 * W, W, H)
  },
  drawFrame(ctx, W, H) {
    pill(ctx, 0.5 * W, 0.7 * H, 0.46 * W, 0.058 * H, "#c8a2ff")
  },
}

export const TEMPLATES: Template[] = [confetti, sunrise, spotlight, bubble]
export const TEMPLATE_ORDER = TEMPLATES.map((t) => t.id)

export function getTemplate(id: string): Template {
  return TEMPLATES.find((t) => t.id === id) ?? confetti
}
