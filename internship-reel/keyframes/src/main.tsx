import "@fontsource-variable/geist"
import { createRoot } from "react-dom/client"
import { App } from "./App"
import "./index.css"
import { applyStoredPreferences } from "./frame/preferences"

// The frame's sidebar, appearance and view are picked before the first paint, so nothing opens moving; its styles,
// public/frame.css, load before anything draws (a page in an iframe can link the same file)
applyStoredPreferences()
const frameCss = document.createElement("link")
frameCss.rel = "stylesheet"
frameCss.href = new URL("frame.css", document.baseURI).href
frameCss.onload = frameCss.onerror = () => createRoot(document.getElementById("root")!).render(<App />)
document.head.append(frameCss)
