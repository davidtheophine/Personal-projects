import type { CSSProperties, ReactNode } from "react"
import { BackButton } from "../kit"
import k from "../kit/kit.module.css"

/**
 * A page's top row (pages with no sheet: the library, a coffee's page): the kit's BackButton at R5.top, top left.
 * No settings button (round 5: Settings is in the menu). `onSettings` is kept for callers and ignored. `close` draws
 * a close key (×) in the same glass instead of the chevron.
 */
export function PageTop({ onBack, close, label = "Back" }: { onBack: () => void; onSettings?: () => void; close?: boolean; label?: string }) {
  if (!close) return <BackButton onPress={onBack} label={label} />
  return <CloseKey onPress={onBack} label={label} />
}

/**
 * The close key: BackButton's glass (data-part="avatar" on black, so the materials style it), an × in it. `style`
 * places it (the camera sheet puts it in its own top row); `children` swaps the glyph (the chevron, back to the camera)
 */
export function CloseKey({ onPress, label = "Close", style, children }: { onPress: () => void; label?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <button className={`${k.avatar} ${k.topLeft}`} style={style} aria-label={label} onClick={onPress} data-part="avatar" data-ground="black">
      {children ?? <CloseGlyph />}
    </button>
  )
}

/** a chevron, 24 on a 1.5 stroke, its optical centre a touch right of the box's (it points left) */
export const BackGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden style={{ display: "block", transform: "translateX(-1px)" }}>
    <path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
/** an ×, 20 on the kit chevron's 2 stroke */
export const CloseGlyph = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden style={{ display: "block" }}>
    <path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
  </svg>
)
