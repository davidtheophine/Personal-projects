import { createRoot } from "react-dom/client"
import { DesktopApp } from "./DesktopApp"
import "./desktop.css"

/**
 * A desktop version's app (app.html): the page the frame's browser window loads. It's a page of its own, so nothing of
 * the frame's styles reaches it. Its root carries data-proto-screen, the box comments pin to.
 */
createRoot(document.getElementById("root")!).render(<DesktopApp />)
