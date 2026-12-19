import type { ReactNode } from "react"
import { BAGS } from "../brew/data"
import type { Bag, StateId } from "../brew/types"
import type { PhoneProps, PhoneScreen } from "../directions/types"
import "./board.css"

/**
 * Parts for a direction's frames on the canvas. They draw nothing of a direction's look themselves: a phone-sized
 * screen box, a live motion specimen with its timing, and a spec line in Figma's own inspector style.
 */

/** A phone screen, 402 × 874 (an iPhone 17 frame in Figma), drawn by the direction's Phone, frozen where it starts */
export function PhoneShot({ Phone, screen = "home", state = "ready", bag = BAGS.geisha }: { Phone: (p: PhoneProps) => ReactNode; screen?: PhoneScreen; state?: StateId; bag?: Bag }) {
  return (
    <div className="bd-phone">
      <Phone screen={screen} state={state} bag={bag} still />
    </div>
  )
}

/** A motion specimen: the live thing, looping or on press, and what Figma's Motion timeline would carry */
export function MotionSpec({ title, timing, easing, figma, children }: { title: string; timing: string; easing: string; figma?: string; children: ReactNode }) {
  return (
    <div className="bd-motion">
      <div className="bd-motion-stage">{children}</div>
      <div className="bd-spec">
        <span className="bd-spec-title">{title}</span>
        <span>{timing}</span>
        <span>{easing}</span>
        {figma && <span className="bd-spec-figma">{figma}</span>}
      </div>
    </div>
  )
}

/** A line of specs under an element, as Figma's inspector would show it ("Glass · refraction 0.4 · frost 8") */
export function Spec({ children }: { children: ReactNode }) {
  return <div className="bd-spec">{children}</div>
}
