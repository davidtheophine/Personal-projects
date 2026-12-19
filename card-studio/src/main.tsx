import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./index.css";

// No StrictMode: it double-mounts effects in dev, which duplicates the
// window-level pointer / device-orientation listeners in useDeviceTilt.
createRoot(document.getElementById("root")!).render(<App />);
