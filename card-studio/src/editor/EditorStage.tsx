import { useEffect, useMemo, useRef } from "react"
import { CARD_ASPECT, TEXTURE_SIZE } from "@/card/cardConfig"
import { composite, type CompositeResources } from "@/render/composite"
import { getTemplate } from "@/render/templates"
import { strokeDot, strokeSegment, type BrushSettings } from "@/render/brushEngine"
import type { CardModelApi } from "@/state/useCardModel"

export type Selection = { type: "sticker"; id: string } | { type: "photo" } | null

const STAGE = { w: 560, h: Math.round(560 / CARD_ASPECT) }
const DRAW = TEXTURE_SIZE

interface EditorStageProps {
  api: CardModelApi
  resources: CompositeResources
  tool: "select" | "draw"
  brush: BrushSettings
  selected: Selection
  onSelect: (sel: Selection) => void
}

export function EditorStage({ api, resources, tool, brush, selected, onSelect }: EditorStageProps) {
  const { model } = api
  const wrapRef = useRef<HTMLDivElement>(null)
  const baseRef = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef<HTMLCanvasElement>(null)
  const committedSrc = useRef<string | null>(model.drawing.src)

  // Base = everything except the freehand drawing (which we overlay live).
  const baseResources = useMemo<CompositeResources>(
    () => ({ photo: resources.photo, drawing: null, stickers: resources.stickers }),
    [resources.photo, resources.stickers],
  )

  // Redraw the base whenever the model or resources change.
  useEffect(() => {
    const c = baseRef.current
    if (!c) return
    const composed = composite(model, baseResources, { w: STAGE.w, h: STAGE.h, rounded: true })
    const ctx = c.getContext("2d")!
    ctx.clearRect(0, 0, STAGE.w, STAGE.h)
    ctx.drawImage(composed, 0, 0)
  }, [model, baseResources])

  // Sync the drawing overlay from the model when it changes EXTERNALLY
  // (mount, undo, reset) — not from our own stroke commits.
  useEffect(() => {
    if (model.drawing.src === committedSrc.current) return
    committedSrc.current = model.drawing.src
    const c = drawRef.current
    if (!c) return
    const ctx = c.getContext("2d")!
    ctx.clearRect(0, 0, DRAW.w, DRAW.h)
    if (model.drawing.src) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, DRAW.w, DRAW.h)
      img.src = model.drawing.src
    }
  }, [model.drawing.src])

  // --- pointer plumbing -----------------------------------------------------
  const drag = useRef<
    | null
    | { kind: "draw"; last: { x: number; y: number } }
    | { kind: "sticker"; id: string }
    | { kind: "photo"; startX: number; startY: number; ox: number; oy: number }
  >(null)

  function normPoint(e: React.PointerEvent): { nx: number; ny: number } {
    const rect = wrapRef.current!.getBoundingClientRect()
    return {
      nx: (e.clientX - rect.left) / rect.width,
      ny: (e.clientY - rect.top) / rect.height,
    }
  }

  function hitSticker(nx: number, ny: number): string | null {
    // topmost (highest z) first
    const sorted = [...model.stickers].sort((a, b) => b.z - a.z)
    for (const s of sorted) {
      const halfX = s.scale / 2
      const halfY = (s.scale * CARD_ASPECT) / 2
      if (Math.abs(nx - s.x) <= halfX && Math.abs(ny - s.y) <= halfY) return s.id
    }
    return null
  }

  function inArtWindow(nx: number, ny: number): boolean {
    const aw = getTemplate(model.templateId).artWindow
    return nx >= aw.x && nx <= aw.x + aw.w && ny >= aw.y && ny <= aw.y + aw.h
  }

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    const { nx, ny } = normPoint(e)

    if (tool === "draw") {
      api.beginGesture()
      const ctx = drawRef.current!.getContext("2d")!
      const p = { x: nx * DRAW.w, y: ny * DRAW.h }
      strokeDot(ctx, p, brush)
      drag.current = { kind: "draw", last: p }
      return
    }

    // select tool
    const id = hitSticker(nx, ny)
    if (id) {
      onSelect({ type: "sticker", id })
      api.bringStickerToFront(id)
      api.beginGesture()
      drag.current = { kind: "sticker", id }
      return
    }
    if (inArtWindow(nx, ny) && model.photo.src) {
      onSelect({ type: "photo" })
      api.beginGesture()
      drag.current = {
        kind: "photo",
        startX: nx,
        startY: ny,
        ox: model.photo.transform.offsetX,
        oy: model.photo.transform.offsetY,
      }
      return
    }
    onSelect(null)
    drag.current = null
  }

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return
    const { nx, ny } = normPoint(e)
    const d = drag.current
    if (d.kind === "draw") {
      const ctx = drawRef.current!.getContext("2d")!
      const p = { x: nx * DRAW.w, y: ny * DRAW.h }
      strokeSegment(ctx, d.last, p, brush)
      d.last = p
    } else if (d.kind === "sticker") {
      api.updateSticker(d.id, { x: clamp01(nx), y: clamp01(ny) }, false)
    } else if (d.kind === "photo") {
      const aw = getTemplate(model.templateId).artWindow
      const offsetX = d.ox + (nx - d.startX) / aw.w
      const offsetY = d.oy + (ny - d.startY) / aw.h
      api.setPhotoTransform({ offsetX, offsetY }, false)
    }
  }

  const onPointerUp = () => {
    const d = drag.current
    if (d?.kind === "draw") {
      const src = drawRef.current!.toDataURL("image/png")
      committedSrc.current = src
      api.setDrawing(src)
    }
    drag.current = null
  }

  // selection outline (approx AABB; ignores rotation for v1)
  const selBox = (() => {
    if (selected?.type === "sticker") {
      const s = model.stickers.find((x) => x.id === selected.id)
      if (!s) return null
      const halfX = s.scale / 2
      const halfY = (s.scale * CARD_ASPECT) / 2
      return { left: (s.x - halfX) * 100, top: (s.y - halfY) * 100, w: halfX * 200, h: halfY * 200 }
    }
    if (selected?.type === "photo") {
      const aw = getTemplate(model.templateId).artWindow
      return { left: aw.x * 100, top: aw.y * 100, w: aw.w * 100, h: aw.h * 100 }
    }
    return null
  })()

  return (
    <div className="flex h-full w-full items-center justify-center p-4 sm:p-8">
      <div
        ref={wrapRef}
        className="relative w-full max-w-[min(60vh,520px)] touch-none select-none rounded-[6%] shadow-2xl"
        style={{ aspectRatio: String(CARD_ASPECT), cursor: tool === "draw" ? "crosshair" : "default" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <canvas
          ref={baseRef}
          width={STAGE.w}
          height={STAGE.h}
          className="absolute inset-0 h-full w-full rounded-[6%]"
        />
        <canvas
          ref={drawRef}
          width={DRAW.w}
          height={DRAW.h}
          className="pointer-events-none absolute inset-0 h-full w-full rounded-[6%]"
        />
        {selBox && (
          <div
            className="pointer-events-none absolute rounded-md border-2 border-dashed border-primary/80"
            style={{
              left: `${selBox.left}%`,
              top: `${selBox.top}%`,
              width: `${selBox.w}%`,
              height: `${selBox.h}%`,
            }}
          />
        )}
      </div>
    </div>
  )
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x
}
