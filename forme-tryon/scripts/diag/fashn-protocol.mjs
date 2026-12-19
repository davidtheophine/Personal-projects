import { Client, handle_file } from '@gradio/client'
const app = await Client.connect('fashn-ai/fashn-vton-1.5')
const c = app.config
console.log('server gradio version:', c.version, '| protocol:', c.protocol, '| api_prefix:', c.api_prefix, '| root:', c.root)
const base = 'https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5/resolve/main/assets/examples'
try {
  const r = await app.predict('/try_on', {
    person_image: handle_file(`${base}/person3.png`),
    garment_image: handle_file(`${base}/garment3.jpeg`),
    category: 'tops', garment_photo_type: 'flat-lay', num_timesteps: 30, guidance_scale: 1.5, seed: 42, segmentation_free: true,
  })
  console.log('predict OK:', JSON.stringify(r.data).slice(0, 300))
} catch (e) {
  console.log('predict threw:', e?.message ?? e, '| keys:', Object.keys(e ?? {}), JSON.stringify(e).slice(0, 400))
}
process.exit(0)
