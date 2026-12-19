import type { ComponentType, ReactNode } from "react"
import { HomeIndicator, StatusBar } from "../../round2/kit"
import { COFFEES, IN_MACHINE, coffeeOf, roastOf, settingsLine } from "../data"
import { MARK_BOX, type Coffee, type MarkProps, type MarkSize } from "../types"
import s from "./context.module.css"

/**
 * The neutral screens every coffee direction is drawn into: the scan's result, the coffee in the machine, Home and
 * the library. They're deliberately plain (white, Inter, one ink), so the only thing that changes from row to row is
 * the mark. They aren't a direction: Home's look is being chosen in the other track.
 */

type MarkC = ComponentType<MarkProps>

/** A mark in its box, never past its edges */
export function MarkBox({ Mark, coffee, size, dark, w, h }: { Mark: MarkC; coffee: Coffee; size: MarkSize; dark?: boolean; w?: number; h?: number }) {
  const box = { w: w ?? MARK_BOX[size].w, h: h ?? MARK_BOX[size].h }
  return (
    <div className={s.markBox} style={{ width: box.w, height: box.h }} data-part={`mark-${size}`}>
      <Mark coffee={coffee} size={size} w={box.w} h={box.h} dark={dark} still />
    </div>
  )
}

function Phone({ children, dark, statusInk, h }: { children: ReactNode; dark?: boolean; statusInk?: string; h?: number }) {
  return (
    <div className={s.phone} data-dark={dark || undefined} style={h ? { height: h } : undefined}>
      <StatusBar ink={statusInk ?? (dark ? "#fff" : "#000")} />
      {children}
      <HomeIndicator ink={dark ? "#fff" : "#000"} />
    </div>
  )
}

const Chevron = ({ back }: { back?: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden className={s.chev} style={back ? { transform: "scaleX(-1)" } : undefined}>
    <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** The scanner has read the bag: what the coffee is, and what the machine will do with it */
export function FoundScreen({ Mark, coffee }: { Mark: MarkC; coffee: Coffee }) {
  return (
    <Phone statusInk="#fff">
      <div className={s.camera}>
        <div className={s.bag} style={{ background: coffee.label.colour }} />
        <span className={s.finder} aria-hidden>
          <i /> <i /> <i /> <i />
        </span>
      </div>
      <div className={s.found}>
        <span className={s.grabber} aria-hidden />
        <div className={s.head}>
          <h1 className={s.title}>{coffee.name}</h1>
          <p className={s.sub}>
            {coffee.roaster} · {coffee.country} · {coffee.process}
          </p>
        </div>
        <MarkBox Mark={Mark} coffee={coffee} size="hero" />
        <p className={s.machineLine}>
          <span className={s.dim}>Brews at</span> <span className={s.figure}>{settingsLine(coffee)}</span>
        </p>
        <div className={s.actions}>
          <button type="button" className={s.primary}>Use this coffee</button>
          <button type="button" className={s.ghost}>Scan again</button>
        </div>
      </div>
    </Phone>
  )
}

/** The coffee in the machine: what it is first, then how the machine brews it */
export function InMachineScreen({ Mark, coffee, notes = true }: { Mark: MarkC; coffee: Coffee; notes?: boolean }) {
  return (
    <Phone>
      <div className={s.page}>
        <div className={s.nav}>
          <button type="button" className={s.round} aria-label="Back">
            <Chevron back />
          </button>
        </div>
        <div className={s.head}>
          <p className={s.eyebrow}>In the machine</p>
          <h1 className={s.title}>{coffee.name}</h1>
          <p className={s.sub}>{coffee.roaster}</p>
        </div>
        <MarkBox Mark={Mark} coffee={coffee} size="hero" />
        {notes && <p className={s.notes}>{coffee.notes.map((n) => n.word).join(", ")}</p>}
        <dl className={s.facts}>
          <div>
            <dt>Origin</dt>
            <dd>
              {coffee.region}, {coffee.country}
            </dd>
          </div>
          <div>
            <dt>Process</dt>
            <dd>{coffee.process}</dd>
          </div>
          <div>
            <dt>Roast</dt>
            <dd>{roastOf(coffee.roast).name}</dd>
          </div>
        </dl>
        <div className={s.brews}>
          <p className={s.figure}>
            {settingsLine(coffee)} · {coffee.settings.ratio}
          </p>
          <p className={s.dim}>{coffee.why}</p>
        </div>
        <button type="button" className={s.secondary}>Change coffee</button>
      </div>
    </Phone>
  )
}

/** Home, plain, with the coffee in its row: the mark at its smallest, in place */
export function HomeScreen({ Mark, coffee }: { Mark: MarkC; coffee: Coffee }) {
  return (
    <Phone>
      <div className={s.home}>
        <div className={s.head}>
          <h1 className={s.title}>Ready</h1>
          <p className={s.sub}>Next brew tomorrow at 7:00</p>
        </div>
        <div className={s.cups}>
          <button type="button" className={s.roundBig} aria-label="One cup fewer">
            −
          </button>
          <span className={s.cupsFigure}>
            <b>2</b> cups
          </span>
          <button type="button" className={s.roundBig} aria-label="One cup more">
            +
          </button>
        </div>
        <div className={s.bottom}>
          <button type="button" className={s.coffeeRow}>
            <MarkBox Mark={Mark} coffee={coffee} size="row" />
            <span className={s.rowText}>
              <b>{coffee.name}</b>
              <span className={s.dim}>{settingsLine(coffee)}</span>
            </span>
            <Chevron />
          </button>
          <button type="button" className={s.primary}>Brew 2 cups</button>
        </div>
      </div>
    </Phone>
  )
}

/** Every coffee he's had, as the system: does it read as a collection, and still tell them apart? */
export function LibraryScreen({ Mark, dark, h }: { Mark: MarkC; dark?: boolean; h?: number }) {
  const roasters = new Set(COFFEES.map((c) => c.roaster)).size
  return (
    <Phone dark={dark} h={h}>
      <div className={s.page}>
        <div className={s.head} style={{ paddingTop: 50 }}>
          <h1 className={s.title}>Coffees</h1>
          <p className={s.sub}>
            {COFFEES.length} coffees from {roasters} roasters
          </p>
        </div>
        <div className={s.grid}>
          {COFFEES.map((c) => (
            <div key={c.id} className={s.cell}>
              <MarkBox Mark={Mark} coffee={c} size="card" dark={dark} />
              <b>{c.name}</b>
              <span className={s.dim}>{c.id === IN_MACHINE ? "In the machine" : c.roaster}</span>
            </div>
          ))}
        </div>
      </div>
    </Phone>
  )
}

export const inMachineCoffee = () => coffeeOf(IN_MACHINE)
