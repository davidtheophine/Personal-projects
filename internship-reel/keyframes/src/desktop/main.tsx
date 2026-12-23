import "@fontsource-variable/geist"
import { createRoot } from "react-dom/client"
import { SHOTS } from "../private/content"
import { ReelApp } from "./ReelApp"
import "./reel.css"

/**
 * The keyframes' app (app.html): the page the frame's browser window loads. It's a page of its own, so nothing of the
 * frame's styles reaches it. Its root carries data-proto-screen, the box comments pin to.
 */
createRoot(document.getElementById("root")!).render(<ReelApp />)

// the shots' ids, for scripts/frames.mjs
;(window as Window & { __shots?: Record<string, number> }).__shots = Object.fromEntries(SHOTS.map((s) => [s.id, s.post]))
