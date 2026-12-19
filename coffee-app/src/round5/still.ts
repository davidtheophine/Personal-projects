import { START_LIBRARY, START_MACHINE, START_ORDER } from "./data"
import { R5 } from "./kit"
import type { Order, R5Ctx } from "./types"

const noop = () => {}
/**
 * A frozen R5Ctx for drawing a part outside the app (a close-up frame on the canvas, a component in a row): nothing it
 * calls does anything. Give it what differs from the start
 */
export const stillCtx = (patch: Partial<Omit<R5Ctx, "order">> & { order?: Partial<Order> } = {}): R5Ctx => {
  const { order, ...rest } = patch
  return {
    view: "sentence",
    set: noop,
    go: noop,
    back: noop,
    brew: noop,
    stop: noop,
    progress: 0,
    look: "one",
    still: true,
    sheetH: R5.sheetShort,
    skin: "lit-glass",
    machine: { ...START_MACHINE },
    setMachine: noop,
    rating: null,
    rate: noop,
    tune: {},
    setTune: noop,
    library: START_LIBRARY,
    addCoffee: noop,
    ...rest,
    order: { ...START_ORDER, ...order, levels: { ...START_ORDER.levels, ...order?.levels } },
  }
}
