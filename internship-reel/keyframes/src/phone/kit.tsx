import type { ReactNode } from "react"
import { Icon } from "../frame/Frame"
import "./phone.css"

/**
 * A few parts to build screens from, in a plain phone look (phone.css): a screen with its status bar, top nav and
 * footer; a title; sections; cards with rows; tiles; buttons. Enough for the sample screens, and a start for yours.
 * Icons are Lucide's, by name (src/frame/icons.ts; name a new one in src/screens/icons.json, then `npm run icons`):
 * "-24" for the size the rows use.
 */

/** The status bar as David's Figma frames draw it: 9:41 and the levels */
export function StatusBar() {
  return (
    <div className="ph-status" aria-hidden>
      <span className="ph-status-time">9:41</span>
      <span className="ph-status-levels" />
    </div>
  )
}

/** A screen: its page scrolls under the status bar and the top nav (a glass back button, if `back`), and a footer floats over the bottom */
export function Screen({ back, actions, footer, children }: { back?: () => void; actions?: ReactNode; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className={`ph-screen${footer ? " has-foot" : ""}`}>
      <div className="ph-scroll">
        <div className="ph-body">{children}</div>
      </div>
      <header className="ph-top">
        <StatusBar />
        <div className="ph-nav">
          {back ? <button type="button" className="ph-glass" aria-label="Back" onClick={back}><Icon name="chevron-left-24" size={24} /></button> : <span />}
          {actions}
        </div>
      </header>
      {footer && <footer className="ph-foot">{footer}</footer>}
    </div>
  )
}

export function Title({ children, lede }: { children: ReactNode; lede?: ReactNode }) {
  return (
    <div className="ph-heading">
      <h1 className="ph-title">{children}</h1>
      {lede && <p className="ph-lede">{lede}</p>}
    </div>
  )
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="ph-section">
      {title && <h2 className="ph-section-title">{title}</h2>}
      {children}
    </section>
  )
}

export function Card({ padded, children }: { padded?: boolean; children: ReactNode }) {
  return <div className={`ph-card${padded ? " is-padded" : ""}`}>{children}</div>
}

/** A row: an icon in a circle, a title and a line under it, and what's at its end. A button if it does something */
export function Row({ icon, title, subtitle, end, onClick }: { icon?: string; title: ReactNode; subtitle?: ReactNode; end?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      {icon && <span className="ph-row-icon"><Icon name={`${icon}-24`} size={24} /></span>}
      <span className="ph-row-text">
        <span className="ph-row-title">{title}</span>
        {subtitle && <span className="ph-row-subtitle">{subtitle}</span>}
      </span>
      {(end || onClick) && <span className="ph-row-end">{end ?? <Icon name="chevron-right" />}</span>}
    </>
  )
  return onClick ? <button type="button" className="ph-row" onClick={onClick}>{inner}</button> : <div className="ph-row">{inner}</div>
}

/** A tile: a card of its own, two to a row (wrap them in <Tiles>) */
export function Tile({ icon, title, subtitle, onClick }: { icon?: string; title: ReactNode; subtitle?: ReactNode; onClick?: () => void }) {
  const inner = (
    <>
      {icon ? <span className="ph-row-icon"><Icon name={`${icon}-24`} size={24} /></span> : <span />}
      <span className="ph-row-text">
        <span className="ph-row-title">{title}</span>
        {subtitle && <span className="ph-row-subtitle">{subtitle}</span>}
      </span>
    </>
  )
  return onClick ? <button type="button" className="ph-tile" onClick={onClick}>{inner}</button> : <div className="ph-tile">{inner}</div>
}
export function Tiles({ children }: { children: ReactNode }) {
  return <div className="ph-tiles">{children}</div>
}

export function Button({ variant = "primary", onClick, children }: { variant?: "primary" | "secondary"; onClick?: () => void; children: ReactNode }) {
  return <button type="button" className={`ph-button is-${variant}`} onClick={onClick}>{children}</button>
}

/** A key, as a row's end shows it */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="ph-kbd">{children}</kbd>
}
