import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import labFiles from './vite-lab-files.js'

// The lab draws the app's own bottle: the engine and the island's numbers come from the project
// (../src), and `three` is pinned to the project's single copy, so the bundle has exactly one.
const up = (p = '') => fileURLToPath(new URL(`../${p}`, import.meta.url))

// npm run dev, then open the lab. ?scratch for tests, ?readonly to look without writing.
export default defineConfig({
  plugins: [react(), labFiles()],
  resolve: {
    alias: [
      { find: /^three$/, replacement: up('node_modules/three/build/three.module.js') },
      { find: '@engine', replacement: up('src/engine') },
      { find: '@phone', replacement: up('src/phone') },
      { find: '@assets', replacement: up('assets') },
    ],
  },
  optimizeDeps: { include: ['three'] }, // pre-bundled up front (never a mid-session reload)
  server: { port: 5190, strictPort: false, fs: { allow: [up()] } },
  build: { chunkSizeWarningLimit: 1200 }, // three alone is ~700 kB minified
})
