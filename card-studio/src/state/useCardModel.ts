import { useCallback, useMemo, useRef, useState } from "react"
import type { Finish } from "@/card/cardConfig"
import { makeId } from "@/lib/id"
import {
  DEFAULT_TRANSFORM,
  type CardFields,
  type CardModel,
  type StickerInstance,
  type Transform,
} from "./cardModel"

export interface CardModelApi {
  model: CardModel
  update: (fn: (m: CardModel) => CardModel, history?: boolean) => void
  setField: (key: keyof CardFields, value: string) => void
  setTemplate: (id: string) => void
  setFinish: (finish: Finish) => void
  setPhoto: (src: string | null) => void
  setPhotoTransform: (t: Partial<Transform>, history?: boolean) => void
  addSticker: (assetId: string) => string
  updateSticker: (id: string, patch: Partial<StickerInstance>, history?: boolean) => void
  removeSticker: (id: string) => void
  bringStickerToFront: (id: string) => void
  setDrawing: (src: string | null) => void
  beginGesture: () => void // snapshot before a drag so one undo reverts the whole gesture
  undo: () => void
  canUndo: boolean
  reset: (m: CardModel) => void
}

/** Single-state card model with coalesced undo (mockup-studio's pattern). */
export function useCardModel(initial: CardModel): CardModelApi {
  const [model, setModel] = useState<CardModel>(initial)
  const modelRef = useRef(model)
  modelRef.current = model
  const history = useRef<CardModel[]>([])
  const [canUndo, setCanUndo] = useState(false)

  const pushHistory = useCallback((m: CardModel) => {
    history.current.push(m)
    if (history.current.length > 60) history.current.shift()
    setCanUndo(true)
  }, [])

  const update = useCallback(
    (fn: (m: CardModel) => CardModel, hist = true) => {
      setModel((prev) => {
        if (hist) pushHistory(prev)
        return { ...fn(prev), updatedAt: new Date().toISOString() }
      })
    },
    [pushHistory],
  )

  const setField = useCallback(
    (key: keyof CardFields, value: string) =>
      update((m) => ({ ...m, fields: { ...m.fields, [key]: value } })),
    [update],
  )
  const setTemplate = useCallback((id: string) => update((m) => ({ ...m, templateId: id })), [update])
  const setFinish = useCallback((finish: Finish) => update((m) => ({ ...m, finish })), [update])
  const setPhoto = useCallback(
    (src: string | null) =>
      update((m) => ({
        ...m,
        photo: { src, transform: src ? m.photo.transform : { ...DEFAULT_TRANSFORM } },
      })),
    [update],
  )
  const setPhotoTransform = useCallback(
    (t: Partial<Transform>, hist = true) =>
      update((m) => ({ ...m, photo: { ...m.photo, transform: { ...m.photo.transform, ...t } } }), hist),
    [update],
  )
  const addSticker = useCallback(
    (assetId: string) => {
      const id = makeId()
      update((m) => {
        const z = m.stickers.reduce((mx, s) => Math.max(mx, s.z), 0) + 1
        const s: StickerInstance = { id, assetId, x: 0.5, y: 0.52, scale: 0.16, rotation: 0, z }
        return { ...m, stickers: [...m.stickers, s] }
      })
      return id
    },
    [update],
  )
  const updateSticker = useCallback(
    (id: string, patch: Partial<StickerInstance>, hist = true) =>
      update((m) => ({ ...m, stickers: m.stickers.map((s) => (s.id === id ? { ...s, ...patch } : s)) }), hist),
    [update],
  )
  const removeSticker = useCallback(
    (id: string) => update((m) => ({ ...m, stickers: m.stickers.filter((s) => s.id !== id) })),
    [update],
  )
  const bringStickerToFront = useCallback(
    (id: string) =>
      update((m) => {
        const z = m.stickers.reduce((mx, s) => Math.max(mx, s.z), 0) + 1
        return { ...m, stickers: m.stickers.map((s) => (s.id === id ? { ...s, z } : s)) }
      }),
    [update],
  )
  const setDrawing = useCallback((src: string | null) => update((m) => ({ ...m, drawing: { src } })), [update])

  const beginGesture = useCallback(() => pushHistory(modelRef.current), [pushHistory])

  const undo = useCallback(() => {
    const prev = history.current.pop()
    if (prev) {
      setModel(prev)
      setCanUndo(history.current.length > 0)
    }
  }, [])

  const reset = useCallback((m: CardModel) => {
    history.current = []
    setCanUndo(false)
    setModel(m)
  }, [])

  return useMemo(
    () => ({
      model,
      update,
      setField,
      setTemplate,
      setFinish,
      setPhoto,
      setPhotoTransform,
      addSticker,
      updateSticker,
      removeSticker,
      bringStickerToFront,
      setDrawing,
      beginGesture,
      undo,
      canUndo,
      reset,
    }),
    [
      model, update, setField, setTemplate, setFinish, setPhoto, setPhotoTransform,
      addSticker, updateSticker, removeSticker, bringStickerToFront, setDrawing,
      beginGesture, undo, canUndo, reset,
    ],
  )
}
