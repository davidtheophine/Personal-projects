// Diagnose the free FASHN Space using ITS OWN public example images, passed by
// URL (nothing of ours is uploaded). Prints every event so the real error shows.
import { Client, handle_file } from '@gradio/client'
const base = 'https://huggingface.co/spaces/fashn-ai/fashn-vton-1.5/resolve/main/assets/examples'
console.log('connecting…')
const app = await Client.connect('fashn-ai/fashn-vton-1.5', { events: ['data', 'status'] })
console.log('connected; submitting')
const job = app.submit('/try_on', {
  person_image: handle_file(`${base}/person3.png`),
  garment_image: handle_file(`${base}/garment3.jpeg`),
  category: 'tops', garment_photo_type: 'flat-lay', num_timesteps: 30, guidance_scale: 1.5, seed: 42, segmentation_free: true,
})
const t0 = Date.now()
for await (const msg of job) {
  const t = ((Date.now() - t0) / 1000).toFixed(1)
  if (msg.type === 'status') console.log(t, 'status', JSON.stringify({ stage: msg.stage, queue: msg.queue, position: msg.position, eta: msg.eta, message: msg.message, success: msg.success }))
  else if (msg.type === 'data') { console.log(t, 'DATA', JSON.stringify(msg.data).slice(0, 300)); break }
  else console.log(t, msg.type, JSON.stringify(msg).slice(0, 200))
}
console.log('iterator ended after', ((Date.now() - t0) / 1000).toFixed(1), 's')
process.exit(0)
