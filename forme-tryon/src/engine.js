// Try-on engines. Each takes the current photo of the person plus one product
// and returns a new photo of the person wearing it.
//
// free: public Hugging Face demos, called straight from the visitor's browser
//   (each visitor spends their own free quota; nothing to host or pay for).
//   - tops & bottoms: FASHN VTON 1.5, a dedicated try-on model (Apache-2.0).
//   - shoes & hats: Qwen-Image-Edit-2509, told to put image 2 on image 1.
// stub: fakes it locally (draws the product over the body part). Used by the
//   automated checks, so they never upload anything. ?engine=stub

import { Client, handle_file } from '@gradio/client'
import { CONFIG, rowById } from './config.js'

// Hugging Face's free GPUs (ZeroGPU) refuse anonymous callers once a tiny
// per-network allowance is spent ("ZeroGPU runs limit"), so try-on needs a free
// HF account token. It lives in this browser only and is only sent to HF.
const TOKEN_KEY = 'forme.hfToken'
export const getToken = () => localStorage.getItem(TOKEN_KEY) || ''
export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
  for (const k of Object.keys(clients)) delete clients[k] // reconnect with (or without) it
}

// The client only passes 'data' events unless asked: without 'status' a refused
// job just ends silently, and you never see why (or your place in the queue).
const clients = {}
const connect = (space) => {
  const token = getToken()
  return (clients[space] ??= Client.connect(space, { events: ['data', 'status'], ...(token ? { token } : {}) }))
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function fetchBlob(url) {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Couldn't load ${url.split('?')[0].split('/').pop()} (${res.status})`)
  return res.blob()
}

async function size(blob) {
  const b = await createImageBitmap(blob)
  return { width: b.width, height: b.height }
}

// Walk a Gradio job's events: report queue status, return the data.
async function run(job, onStatus) {
  for await (const msg of job) {
    if (msg.type === 'status') {
      if (msg.stage === 'error') throw friendly(typeof msg.message === 'string' ? msg.message : JSON.stringify(msg.message))
      onStatus?.(msg)
    } else if (msg.type === 'data') return msg.data
  }
  throw new Error('The try-on server closed without sending a result.')
}

export class QuotaError extends Error {
  constructor(hasToken) {
    super(hasToken
      ? "Today's free Hugging Face GPU allowance on your account is used up. It resets daily."
      : 'Free try-on runs on Hugging Face and needs a free account. Add a token to turn it on.')
    this.code = 'quota'
    this.hasToken = hasToken
  }
}
function friendly(message = '') {
  if (/zerogpu|quota|runs limit/i.test(message)) return new QuotaError(Boolean(getToken()))
  if (/queue|busy|too many/i.test(message)) return new Error('The free try-on server is busy. Try again in a minute.')
  return new Error(message || 'The try-on server returned an error.')
}

const PROMPTS = {
  shoes: 'Replace only the shoes the man in image 1 is wearing with the exact shoes shown in image 2, on both feet. Keep his face, body, pose, all his clothes, the trousers, the background and the lighting exactly the same.',
  hats: 'Put the exact hat shown in image 2 on the head of the man in image 1, worn naturally. Keep his face, body, pose, all his clothes, the background and the lighting exactly the same.',
}

export const freeEngine = {
  name: 'free',
  warm() { connect(CONFIG.engines.garments.space).catch(() => {}) },
  async apply(personBlob, product, slot, onStatus) {
    const garment = await fetchBlob(product.image)
    if (slot === 'tops' || slot === 'bottoms') {
      const app = await connect(CONFIG.engines.garments.space)
      const data = await run(app.submit('/try_on', {
        person_image: handle_file(personBlob),
        garment_image: handle_file(garment),
        category: slot,
        garment_photo_type: 'flat-lay', // Zara's product shots are flat lays
        num_timesteps: CONFIG.engines.garments.steps,
        guidance_scale: 1.5,
        seed: 42,
        segmentation_free: true,
      }), onStatus)
      return fetchBlob(data[0].url)
    }
    const app = await connect(CONFIG.engines.accessories.space)
    const { width, height } = await size(personBlob)
    const data = await run(app.submit('/infer', {
      images: [{ image: handle_file(personBlob), caption: null }, { image: handle_file(garment), caption: null }],
      prompt: PROMPTS[slot],
      seed: 7,
      randomize_seed: false,
      true_guidance_scale: 4,
      num_inference_steps: CONFIG.engines.accessories.steps,
      height,
      width,
      rewrite_prompt: false,
    }), onStatus)
    const first = Array.isArray(data[0]) ? data[0][0] : data[0]
    return fetchBlob(first?.image?.url ?? first?.url)
  },
}

export const stubEngine = {
  name: 'stub',
  warm() {},
  async apply(personBlob, product, slot, onStatus) {
    if (new URLSearchParams(location.search).get('fail') === 'quota' && !getToken()) throw new QuotaError(false)
    onStatus?.({ stage: 'pending', queue: true, position: 1 })
    await sleep(500)
    onStatus?.({ stage: 'pending', queue: false })
    await sleep(500)
    const base = await createImageBitmap(personBlob)
    const art = await createImageBitmap(await fetchBlob(product.thumb ?? product.image))
    const c = new OffscreenCanvas(base.width, base.height)
    const g = c.getContext('2d')
    g.drawImage(base, 0, 0)
    const [z0, z1] = rowById[slot].zone
    const h = (z1 - z0) * base.height
    const w = h * (art.width / art.height)
    g.globalAlpha = 0.9
    g.drawImage(art, (base.width - w) / 2, z0 * base.height, w, h)
    g.globalAlpha = 1
    g.font = '600 18px system-ui'
    g.fillStyle = '#b91c1c'
    g.fillText('STUB', 14, 28)
    return c.convertToBlob({ type: 'image/png' })
  },
}

export const engineFor = (name) => (name === 'stub' ? stubEngine : freeEngine)
