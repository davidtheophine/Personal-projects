import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import labFiles from './vite-lab-files.js'

// npm run dev, then open the lab. Two labs in one app, each with its own files:
//   rig.html     the Pattern Rig (how sound becomes a figure)    data/patterns/
//   index.html   the Look Lab (how a figure is shown)            data/looks/
//   wall.html    the Wall: the rig's sound tiled across the screen (reads data/patterns/, writes nothing)
//   gallery.html the Gallery: the rig's photographs (data/patterns/photos/), as salt, sand, ink or a cyanotype
//   writer.html  the Writer: the rig's figures printed onto film as a sound plays (rolls in data/writer/)
//   spike.html   the day-0 GPU spike (textbook figures)
//   site/        the public site: the plate, songs, photographs (no lab files: it keeps photos in the
//                visitor's browser). `npm run build:site` builds it alone into dist-site/ for Vercel.
// ?scratch for tests, ?readonly to look without writing.
const page = (f) => resolve(import.meta.dirname, f)
export default defineConfig(({ mode }) => {
  const site = mode === 'site'
  return {
    plugins: [react(), ...(site ? [] : [labFiles({ labs: ['looks', 'patterns'] })])],
    server: { port: 5190, strictPort: false },
    worker: { format: 'es' },
    build: {
      target: 'es2022',
      outDir: site ? 'dist-site' : 'dist',
      rollupOptions: {
        input: site
          ? { site: page('site/index.html') }
          : {
              looks: page('index.html'),
              patterns: page('rig.html'),
              wall: page('wall.html'),
              gallery: page('gallery.html'),
              writer: page('writer.html'),
              spike: page('spike.html'),
              site: page('site/index.html'),
            },
      },
    },
  }
})
