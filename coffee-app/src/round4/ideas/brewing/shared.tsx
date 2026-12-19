import type { ReactNode } from "react"
import { CONTROLS, levelView } from "../../data"
import { Bar, Circle, Circles, Fit, Key, circlesFor } from "../../kit"
import { ruler } from "../../sheet/ruler"
import { levelLabel } from "../../sheet/shared"
import type { R4Ctx } from "../../types"
import b from "../../brewing/brewing.module.css"
import ss from "../../sheet/sheet.module.css"

/**
 * What both ideas share with the app as it is: the sheet's three circles (his Ruler circles, each its number and
 * unit, locked while it brews), Stop alone in the bar's place while it brews, and Done | Rate this cup when it's
 * ready. Every piece is the kit's, so Smoked glass and Lit glass style it.
 */

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ")

/** the three circles at the sheet's foot: locked (a well you can't press) while it brews, the level editors after */
export function SheetCircles(ctx: R4Ctx) {
  const locked = ctx.view === "brewing"
  return (
    <Circles top={circlesFor(ctx.sheetH)} still={ctx.still} className={ss.circles}>
      {CONTROLS.map((k) => {
        const v = ctx.order.levels[k.id]
        return (
          <Circle
            key={k.id}
            label={levelLabel(k, v)}
            className={cx(ss.circle, ruler.circleClass, locked && ss.isLocked)}
            locked={locked}
            onPress={locked ? undefined : () => ctx.go(levelView(k.id))}
          >
            <ruler.Rest c={k} v={v} open={false} locked={locked} order={ctx.order} />
          </Circle>
        )
      })}
    </Circles>
  )
}

/** while it brews there's no main action: Stop, a quiet key across the bar's place (as the pick has it) */
export const StopBar = ({ ctx }: { ctx: R4Ctx }) => (
  <div className={b.keyBar} data-part="bar">
    <Key onPress={ctx.stop} className={b.wide}>
      Stop
    </Key>
  </div>
)

/** ready: Rate this cup, the one main action, with Done (home) a key to its left */
export const ReadyBar = ({ ctx }: { ctx: R4Ctx }) => (
  <Bar label="Rate this cup" onPress={() => ctx.go("rate")} alarm={false}>
    <Key onPress={() => ctx.go("home")} className={b.cancelKey}>
      Done
    </Key>
  </Bar>
)

/** the block above the bar (the kit's Fit): the sheet ends GAP above it */
export const Block = ({ children, className }: { children: ReactNode; className?: string }) => <Fit className={className}>{children}</Fit>
