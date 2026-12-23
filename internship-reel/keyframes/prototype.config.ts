import { defineConfig } from "vite"

/**
 * This prototype's own build settings. `vite.config.ts` is the frame's, the same in every prototype; it lays these
 * over its own. So put aliases, plugins and options here, never in `vite.config.ts`, and a newer frame can be copied
 * over it without losing them.
 *
 * Anything Vite takes works (vite.dev/config). Aliases here win over the frame's, and plugins run after its own.
 * A function, `defineConfig(({ command, mode }) => ({ … }))`, works too. TypeScript's settings have a file of their
 * own beside this one: `tsconfig.prototype.json`.
 */
// a port of its own, so the link to it stays the same while other prototypes run
export default defineConfig({ server: { port: 5184, strictPort: true } })
