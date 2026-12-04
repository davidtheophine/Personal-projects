// Before the hosted build: CanvasKit (the app's own build, as the studio serves it) into public/host.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const studio = join(dirname(fileURLToPath(import.meta.url)), '..')
const ck = join(studio, '../node_modules/canvaskit-wasm/bin/full')
const out = join(studio, 'public/host/canvaskit')
mkdirSync(out, { recursive: true })
for (const f of ['canvaskit.js', 'canvaskit.wasm']) copyFileSync(join(ck, f), join(out, f))
console.log('CanvasKit → public/host/canvaskit')
