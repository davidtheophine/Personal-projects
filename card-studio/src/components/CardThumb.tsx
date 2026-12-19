import { useEffect, useRef } from "react"
import { CARD_ASPECT } from "@/card/cardConfig"
import { composite } from "@/render/composite"
import { useCardResources } from "@/scene/useCardResources"
import type { CardModel } from "@/state/cardModel"

const W = 320
const H = Math.round(W / CARD_ASPECT)

/** Read-only flat render of a card front (for the gallery grid). */
export function CardThumb({ model, className }: { model: CardModel; className?: string }) {
  const resources = useCardResources(model)
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const c = ref.current
    if (!c) return
    const composed = composite(model, resources, { w: W, h: H, rounded: true })
    const ctx = c.getContext("2d")!
    ctx.clearRect(0, 0, W, H)
    ctx.drawImage(composed, 0, 0)
  }, [model, resources])

  return <canvas ref={ref} width={W} height={H} className={className} />
}
