import type { CSSProperties, ReactElement } from "react"
import type * as THREE from "three"
import type { Finish } from "@/card/cardConfig"

export interface CardSceneProps {
  frontTexture?: THREE.Texture | null
  backTexture?: THREE.Texture | null
  finish?: Finish
  interactive?: boolean
  flipped?: boolean
  onFlipChange?: (flipped: boolean) => void
  className?: string
  style?: CSSProperties
}

export default function CardScene(props: CardSceneProps): ReactElement
