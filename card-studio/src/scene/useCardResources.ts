import { useEffect, useMemo, useState } from "react"
import { loadImageUrl } from "@/lib/media"
import { stickerResources } from "@/render/stickers"
import { type CompositeResources } from "@/render/composite"
import type { CardModel } from "@/state/cardModel"

/**
 * Load the bitmaps composite() needs from a model's refs (photo/drawing data
 * URLs + sticker canvases). Returns a memoized CompositeResources that changes
 * only when the underlying sources change.
 */
export function useCardResources(model: CardModel): CompositeResources {
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null)
  const [drawing, setDrawing] = useState<HTMLImageElement | null>(null)
  const photoSrc = model.photo.src
  const drawSrc = model.drawing.src

  useEffect(() => {
    let alive = true
    if (!photoSrc) {
      setPhoto(null)
      return
    }
    loadImageUrl(photoSrc)
      .then((img) => alive && setPhoto(img))
      .catch(() => alive && setPhoto(null))
    return () => {
      alive = false
    }
  }, [photoSrc])

  useEffect(() => {
    let alive = true
    if (!drawSrc) {
      setDrawing(null)
      return
    }
    loadImageUrl(drawSrc)
      .then((img) => alive && setDrawing(img))
      .catch(() => alive && setDrawing(null))
    return () => {
      alive = false
    }
  }, [drawSrc])

  const stickerKey = model.stickers.map((s) => s.assetId).sort().join(",")
  const stickers = useMemo(
    () => stickerResources(model.stickers.map((s) => s.assetId)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stickerKey],
  )

  return useMemo<CompositeResources>(
    () => ({ photo, drawing, stickers }),
    [photo, drawing, stickers],
  )
}
