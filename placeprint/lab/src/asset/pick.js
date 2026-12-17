// Which piece of the print's words is picked for sizing: a click on it on the print, or its chip in
// the Words folder. Shared by the stage and the folder. ctx: the print the stage shows (its layout
// and what it was laid out from), so the folder knows the pieces there are and how far each goes.
import { useSyncExternalStore } from 'react'

let state = { piece: null, ctx: null }
const subs = new Set()
export const pick = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch }
    for (const f of subs) f()
  },
  subscribe(f) {
    subs.add(f)
    return () => subs.delete(f)
  },
}
export const usePick = () => useSyncExternalStore(pick.subscribe, pick.get)
