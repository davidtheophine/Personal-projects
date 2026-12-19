import type { ComponentType } from "react"
import type { FrameSpec } from "../directions/types"
import { FoundScreen, HomeScreen, InMachineScreen, LibraryScreen, MarkBox } from "./context/Screens"
import { coffeeOf, roastOf, settingsLine, THREE } from "./data"
import { MARK_BOX, type MarkProps, type MarkSize } from "./types"
import f from "./frames.module.css"

/**
 * The frames every coffee direction shares, built from its Mark. A direction may replace any of them with its own
 * (keep the id), and adds its own `system` frame and any variants.
 */

type MarkC = ComponentType<MarkProps>

/** The three coffees at hero size, each with what it is and how it brews */
export const trioFrame = (Mark: MarkC, opts: { dark?: boolean } = {}): FrameSpec => ({
  id: "trio",
  name: "The three coffees",
  group: "The coffee",
  w: 48 * 2 + MARK_BOX.hero.w * 3 + 48 * 2,
  h: 470,
  fill: opts.dark ? "#000" : "#fff",
  render: () => (
    <div className={f.trio} data-dark={opts.dark || undefined}>
      {THREE.map((c) => (
        <div key={c.id} className={f.col}>
          <MarkBox Mark={Mark} coffee={c} size="hero" dark={opts.dark} />
          <div className={f.words}>
            <b>{c.name}</b>
            <span className={f.dim}>
              {c.roaster} · {c.country} · {c.process} · {roastOf(c.roast).name}
            </span>
            <span className={f.figure}>{settingsLine(c)}</span>
          </div>
        </div>
      ))}
    </div>
  ),
})

const SIZES: MarkSize[] = ["hero", "card", "row"]
const NAMES: Record<MarkSize, string> = { hero: "Hero", card: "Card", row: "Row" }

/** One coffee at every size, on white and on black: does the system survive small and dark? */
export const sizesFrame = (Mark: MarkC, light = "hambela", dark = "gayo"): FrameSpec => ({
  id: "sizes",
  name: "Sizes, light and dark",
  group: "System",
  w: 48 + MARK_BOX.hero.w + 48 + MARK_BOX.card.w + 48 + MARK_BOX.row.w + 190,
  h: 2 * (40 + MARK_BOX.hero.h + 12 + 16 + 40),
  render: () => (
    <div className={f.sizes}>
      {[false, true].map((isDark) => {
        const c = coffeeOf(isDark ? dark : light)
        return (
          <div key={String(isDark)} className={f.band} data-dark={isDark || undefined}>
            {SIZES.map((sz) => (
              <div key={sz} className={f.size}>
                <MarkBox Mark={Mark} coffee={c} size={sz} dark={isDark} />
                <span className={f.cap}>
                  {NAMES[sz]} · {MARK_BOX[sz].w} × {MARK_BOX[sz].h} · {c.name}
                </span>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  ),
})

const phone = (id: string, name: string, render: FrameSpec["render"], h = 874): FrameSpec => ({ id, name, group: "In use", w: 402, h, fill: id.endsWith("-dark") ? "#000" : undefined, render })
/** The library's whole scroll, so all nine show (a scrolled frame at full height, as Figma shows one) */
const LIBRARY_H = 1230

/** The mark in the screens it lives in: the scan's result (the long name), the coffee in the machine, Home, the
 * library (all nine, on white and on black). `notesInMark`: the mark already prints its notes, so the coffee's page
 * drops its notes line */
export const inUseFrames = (Mark: MarkC, { notesInMark = false }: { notesInMark?: boolean } = {}): FrameSpec[] => [
  phone("found", "Scan · Found it", () => <FoundScreen Mark={Mark} coffee={coffeeOf("pink")} />),
  phone("in-machine", "The coffee in the machine", () => <InMachineScreen Mark={Mark} coffee={coffeeOf("geisha")} notes={!notesInMark} />),
  phone("home", "On Home", () => <HomeScreen Mark={Mark} coffee={coffeeOf("geisha")} />),
  phone("library", "Coffees", () => <LibraryScreen Mark={Mark} h={LIBRARY_H} />, LIBRARY_H),
  phone("library-dark", "Coffees, on black", () => <LibraryScreen Mark={Mark} dark h={LIBRARY_H} />, LIBRARY_H),
]
