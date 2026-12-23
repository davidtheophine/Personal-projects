import { useEffect } from "react"

const started = new Set<string>()
const held: HTMLImageElement[] = []

/**
 * Decodes these pictures ahead, one after another, from the scene's warm-up (Reel draws the next scene hidden for
 * 1.2 s before its cut, and a hidden picture is never decoded), so the line's first frames have nothing to wait for
 * in a player in real time. A render waits for every picture anyway, so it draws nothing different. (End's
 * end/ahead.ts, copied so this version stands on its own.)
 */
export function useDecodedAhead(urls: string[]) {
  useEffect(() => {
    const todo = urls.filter((u) => !started.has(u))
    todo.forEach((u) => started.add(u))
    let chain = Promise.resolve()
    for (const u of todo) {
      chain = chain.then(() => {
        const im = new Image()
        im.src = u
        held.push(im)
        return im.decode().catch(() => {})
      })
    }
  }, [])
}
