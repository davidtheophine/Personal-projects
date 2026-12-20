import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import labFiles from './vite-lab-files.js'

// npm run dev, then open the lab. ?scratch for tests, ?readonly to look without writing.
// Several labs in one app (each page names its own, <html data-lab="looks">): labFiles({ labs:
// ['looks', 'patterns'] }), and each page as a build input (reference/adapter.md, "Sibling labs").
export default defineConfig({
  plugins: [react(), labFiles({ labs: ['film'] })], // (film: the launch film's notes, data/film/saved.json)
  // its own port (5190–5192 are other labs'), so the links stay put: the lab at /, the explainer at /learn/
  server: { port: 5196, strictPort: true },
  // the adapter waits for its baked examples at the top level
  // the lab (/) and the release version (/app/)
  // (HOST=1, for Vercel: the release version alone; the lab needs this Mac's dev server and its files)
  build: { target: 'esnext', rollupOptions: { input: process.env.HOST ? { app: 'app/index.html' } : { lab: 'index.html', app: 'app/index.html' } } },
  optimizeDeps: { esbuildOptions: { target: 'esnext' } },
})
