import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"

/**
 * Draws a frame once as the player's page loads, before anything plays, and all but invisibly: over the film's own
 * frame at its size, at 0.5% opacity (about one level of any colour; below 1/255 Chrome draws nothing, and primes
 * nothing), for a few refreshes once its pictures and clips are ready, then gone. The first time a session draws a
 * kind of thing, the GPU makes what it needs to draw it: on the end's cut, when nothing earlier in the session had
 * drawn its ground and its phone (playing from the Active Trader scene), that took about 25 ms and the cut held for
 * 50. Made at load, they are ready when the cut comes (about 5 ms). Only in the player (#/film/): a render
 * (#/filmframe/) never draws it.
 */
export function primeOnLoad(frame: () => ReactNode) {
  if (typeof window === "undefined" || !location.hash.startsWith("#/film/")) return
  const idle = (f: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(f, { timeout: 3000 }) : setTimeout(f, 300))
  let tries = 0
  const start = () => {
    const target = document.querySelector(".frame")
    if (!target) {
      if (++tries < 20) setTimeout(() => idle(start), 250)
      return
    }
    const r = target.getBoundingClientRect()
    const box = document.createElement("div")
    box.setAttribute("aria-hidden", "true")
    Object.assign(box.style, {
      position: "fixed",
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: "1920px",
      height: "1080px",
      transform: `scale(${r.width / 1920 || 1})`,
      transformOrigin: "0 0",
      opacity: "0.005",
      overflow: "hidden",
      pointerEvents: "none",
      zIndex: "2147483647",
    })
    document.body.appendChild(box)
    const root = createRoot(box)
    root.render(frame())
    const until = performance.now() + 6000
    let drawn = 0
    const check = () => {
      const ready = [...box.querySelectorAll("img")].every((im) => im.complete) && [...box.querySelectorAll("video")].every((v) => v.readyState >= 2 && !v.seeking)
      if ((ready && ++drawn >= 4) || performance.now() > until) {
        root.unmount()
        box.remove()
        return
      }
      requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  }
  idle(start)
}
