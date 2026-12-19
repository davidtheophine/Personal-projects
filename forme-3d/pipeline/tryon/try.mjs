// One AI try-on: dress a person photo in a garment from its flat product shot.
// Model: FASHN VTON 1.5 (open source, Apache-2.0), via its public Hugging Face
// demo, so it's free but rate-limited. NOTE: this uploads both images to that
// public demo server, so use it with a stock/model photo, not a personal one.
// For a personal photo, use a private API key instead.
//
//   node pipeline/tryon/try.mjs <person.png> <garment.jpg> <tops|bottoms|one-pieces> <out.png> [seed]
//
// Outfits are built by chaining: the output of one try-on (say, a top) is the
// person image for the next (the bottoms).
import { Client, handle_file } from '@gradio/client'
import { readFileSync, writeFileSync } from 'node:fs'

const [person, garment, category, out, seed = '42'] = process.argv.slice(2)
if (!out) {
  console.error('usage: node pipeline/tryon/try.mjs <person> <garment> <tops|bottoms|one-pieces> <out.png> [seed]')
  process.exit(1)
}
const t0 = Date.now()
const app = await Client.connect('fashn-ai/fashn-vton-1.5')
const blob = (p) => new Blob([readFileSync(p)], { type: p.endsWith('.png') ? 'image/png' : 'image/jpeg' })
const result = await app.predict('/try_on', {
  person_image: handle_file(blob(person)),
  garment_image: handle_file(blob(garment)),
  category,
  garment_photo_type: 'flat-lay', // Zara's product shots are flat lays on grey
  num_timesteps: 50,
  guidance_scale: 1.5,
  seed: Number(seed),
  segmentation_free: true,
})
const img = result.data?.[0]
const url = img?.url ?? img?.path
if (!url) {
  console.error('no image in result', JSON.stringify(result).slice(0, 400))
  process.exit(1)
}
writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()))
console.log(`try-on ok: ${out} in ${((Date.now() - t0) / 1000).toFixed(1)}s`)
process.exit(0)
