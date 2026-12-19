// The demo drawing: a sun with rays and a smiling face, like the reference photo. Polylines in
// pt for a W x H screen, traced by the engine as if by a finger.
export function sunDrawing(W, H) {
  const cx = W * 0.5
  const cy = H * 0.57
  const R = Math.min(W, H) * 0.2
  const lines = []
  const disc = []
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2 - 0.4
    const wob = 1 + Math.sin(a * 3 + 1) * 0.015
    disc.push([cx + Math.cos(a) * R * wob, cy + Math.sin(a) * R * wob])
  }
  lines.push(disc)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13
    const r0 = R * 1.36
    const r1 = R * (1.86 + 0.16 * (i % 2))
    lines.push([
      [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0],
      [cx + Math.cos(a + 0.02) * (r0 + r1) * 0.5, cy + Math.sin(a + 0.02) * (r0 + r1) * 0.5],
      [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1],
    ])
  }
  const smile = []
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI * (0.18 + (0.64 * i) / 24)
    smile.push([cx + Math.cos(a) * R * 0.58, cy - R * 0.02 + Math.sin(a) * R * 0.5])
  }
  lines.push(smile)
  lines.push([[cx - R * 0.32, cy - R * 0.28]])
  lines.push([[cx + R * 0.32, cy - R * 0.28]])
  return lines
}

export const DEMO_BRUSH = { brushSize: 30, depth: 12 }
