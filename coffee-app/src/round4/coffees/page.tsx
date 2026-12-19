import { Avatar, Key } from "../kit"
import s from "./coffees.module.css"

/**
 * A page's top row (pages with no sheet: the library, the coffee's page, the scanner): the back key at the left and,
 * where it's a page of the app rather than a task, the settings button at the right (his "make these a setting icon
 * button everywhere"; `<Avatar ground="black" />` on a page with no sheet). The back key is the kit's Key, 44 round,
 * centred on the settings button's row (both centres at y 36).
 */
export function PageTop({ onBack, onSettings, close, label = "Back" }: { onBack: () => void; onSettings?: () => void; close?: boolean; label?: string }) {
  return (
    <>
      <Key onPress={onBack} label={label} className={s.back}>
        {close ? <CloseGlyph /> : <BackGlyph />}
      </Key>
      {onSettings && <Avatar ground="black" onPress={onSettings} />}
    </>
  )
}

/** a chevron, 24 on a 1.5 stroke, its optical centre a touch right of the box's (it points left) */
export const BackGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden style={{ display: "block", transform: "translateX(-1px)" }}>
    <path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)
export const CloseGlyph = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden style={{ display: "block" }}>
    <path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
