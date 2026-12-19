import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base: './' so the built SPA works from any hosted sub-path (GitHub Pages,
// Vercel with Root Directory = toronto-guide, etc.) — same as the other
// prototypes in this repo.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    host: true, // expose on LAN for phone testing (npm run dev -- --host)
  },
})
