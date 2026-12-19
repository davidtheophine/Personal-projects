import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { composite, type CompositeResources } from "@/render/composite"
import { makeBackCanvas } from "@/render/cardBack"
import { TEXTURE_SIZE } from "@/card/cardConfig"
import type { CardModel } from "@/state/cardModel"

/**
 * A debounced THREE.CanvasTexture of the card FRONT, rebuilt from composite()
 * whenever the model or resources change. Disposes the previous texture to
 * avoid GPU leaks.
 */
export function useFrontTexture(
  model: CardModel,
  resources: CompositeResources,
  size: { w: number; h: number } = TEXTURE_SIZE,
  debounceMs = 160,
): THREE.CanvasTexture | null {
  const [tex, setTex] = useState<THREE.CanvasTexture | null>(null)
  const texRef = useRef<THREE.CanvasTexture | null>(null)

  useEffect(() => {
    const id = setTimeout(() => {
      const canvas = composite(model, resources, { w: size.w, h: size.h, rounded: true })
      const t = new THREE.CanvasTexture(canvas)
      t.colorSpace = THREE.SRGBColorSpace
      t.anisotropy = 8
      if (texRef.current) texRef.current.dispose()
      texRef.current = t
      setTex(t)
    }, debounceMs)
    return () => clearTimeout(id)
  }, [model, resources, size.w, size.h, debounceMs])

  useEffect(
    () => () => {
      if (texRef.current) texRef.current.dispose()
    },
    [],
  )

  return tex
}

/** Static back-face texture (mirrored so it reads correctly on the flipped mesh). */
export function useBackTexture(
  size: { w: number; h: number } = TEXTURE_SIZE,
): THREE.CanvasTexture {
  const [tex] = useState(() => {
    const c = makeBackCanvas(size.w, size.h, { mirror: true })
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  })
  return tex
}
