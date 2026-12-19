// Curated sticker set, rendered from emoji (zero image assets, cross-platform).

export interface StickerAsset {
  id: string
  label: string
  emoji: string
}

export const STICKERS: StickerAsset[] = [
  { id: "star", label: "Star", emoji: "⭐️" },
  { id: "sparkles", label: "Sparkles", emoji: "✨" },
  { id: "fire", label: "Fire", emoji: "🔥" },
  { id: "heart", label: "Heart", emoji: "❤️" },
  { id: "purple-heart", label: "Purple heart", emoji: "💜" },
  { id: "party", label: "Party", emoji: "🎉" },
  { id: "crown", label: "Crown", emoji: "👑" },
  { id: "rainbow", label: "Rainbow", emoji: "🌈" },
  { id: "rocket", label: "Rocket", emoji: "🚀" },
  { id: "gem", label: "Gem", emoji: "💎" },
  { id: "clover", label: "Clover", emoji: "🍀" },
  { id: "coffee", label: "Coffee", emoji: "☕️" },
  { id: "sunglasses", label: "Cool", emoji: "😎" },
  { id: "unicorn", label: "Unicorn", emoji: "🦄" },
  { id: "donut", label: "Donut", emoji: "🍩" },
  { id: "balloon", label: "Balloon", emoji: "🎈" },
  { id: "chart", label: "Chart", emoji: "📈" },
  { id: "moneybag", label: "Money", emoji: "💰" },
  { id: "maple", label: "Maple", emoji: "🍁" },
  { id: "lightning", label: "Lightning", emoji: "⚡️" },
  { id: "trophy", label: "Trophy", emoji: "🏆" },
  { id: "peace", label: "Peace", emoji: "✌️" },
  { id: "wave", label: "Wave", emoji: "👋" },
  { id: "smile", label: "Smile", emoji: "😄" },
]

const EMOJI_FONT =
  '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

const cache = new Map<string, HTMLCanvasElement>()

/** Render one sticker to a cached 256×256 canvas. */
export function stickerCanvas(assetId: string): HTMLCanvasElement | null {
  const asset = STICKERS.find((s) => s.id === assetId)
  if (!asset) return null
  const hit = cache.get(assetId)
  if (hit) return hit
  const size = 256
  const c = document.createElement("canvas")
  c.width = size
  c.height = size
  const ctx = c.getContext("2d")!
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"
  ctx.font = `${Math.round(size * 0.78)}px ${EMOJI_FONT}`
  ctx.fillText(asset.emoji, size / 2, size * 0.55)
  cache.set(assetId, c)
  return c
}

/** Build the sticker image map composite() expects, for the given asset ids. */
export function stickerResources(ids: string[]): Record<string, HTMLCanvasElement> {
  const out: Record<string, HTMLCanvasElement> = {}
  for (const id of new Set(ids)) {
    const c = stickerCanvas(id)
    if (c) out[id] = c
  }
  return out
}
