import fs from "fs"
import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, mergeConfig } from "vite"
import type { UserConfig, UserConfigExport } from "vite"
import prototype from "./prototype.config"
import prototypeFiles from "./vite-prototype-files"

const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, "package.json"), "utf8")) as { name: string }

/**
 * The harness's build settings, the same in every prototype made from it: part of the frame (AGENTS.md lists its
 * files), so a newer frame can be copied over this file. A prototype's own settings live in prototype.config.ts,
 * laid over these (Vite's mergeConfig: the prototype's aliases come first, so they win, and its plugins run after).
 */
const harness: UserConfig = {
  // relative, so the build works from whatever folder a host serves it from (screens are hash routes: no deep paths)
  base: "./",
  // the name a build keeps its comments under in a browser (src/frame/store.ts), so prototypes on one host keep theirs
  define: { __PROTOTYPE_NAME__: JSON.stringify(pkg.name) },
  build: {
    // Two pages: the frame, and a desktop version's app, which the frame's browser window loads in an iframe
    rollupOptions: { input: { main: path.resolve(__dirname, "index.html"), app: path.resolve(__dirname, "app.html") } },
  },
  // the comments file, while the dev server runs (vite-prototype-files.ts)
  plugins: [react(), tailwindcss(), prototypeFiles()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}

// prototype.config.ts can be settings or a function of the command and mode, as a vite.config.ts can
const own = prototype as UserConfigExport
export default defineConfig(async (env) => mergeConfig(harness, typeof own === "function" ? await own(env) : await own))
