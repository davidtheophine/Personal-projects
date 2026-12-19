import './styles.css'
import { CONFIG, rowById } from './config.js'
import { createStage } from './stage.js'
import { createRow } from './rows.js'
import { createShop } from './shop.js'
import { keyOut } from './keyer.js'
import { getBlob, setBlob } from './store.js'
import { engineFor, getToken, setToken } from './engine.js'
import { cutoutNow } from './cutouts.js'

const params = new URLSearchParams(location.search)
const engine = engineFor(params.get('engine'))
const $ = (s) => document.querySelector(s)
if (engine.name === 'stub') document.body.classList.add('stub')

// ---------------------------------------------------------------- data
const catalog = await (await fetch('/catalog.json')).json()

// The person: the stand-in, or the visitor's own photo once they've added one.
async function loadPerson() {
  if (localStorage.getItem('forme.person') === 'me') {
    const id = localStorage.getItem('forme.personId')
    const blob = id && (await getBlob(`person:${id}`))
    if (blob) return { id, blob, label: 'You' }
    localStorage.removeItem('forme.person')
  }
  const blob = await (await fetch(CONFIG.standIn.src)).blob()
  return { id: CONFIG.standIn.id, blob, label: CONFIG.standIn.label }
}
const person = await loadPerson()
const personBitmap = await createImageBitmap(person.blob)
person.aspect = personBitmap.width / personBitmap.height
person.url = URL.createObjectURL(person.blob)

// Keyed (background removed) versions are cached alongside the try-ons.
const urlCache = new Map()
async function keyedUrl(key, blob) {
  if (urlCache.has(key)) return urlCache.get(key)
  let keyed = await getBlob(`${key}#keyed`)
  if (!keyed) { keyed = await keyOut(blob); await setBlob(`${key}#keyed`, keyed) }
  const url = URL.createObjectURL(keyed)
  urlCache.set(key, url)
  return url
}

// ---------------------------------------------------------------- page
const stage = createStage($('.person'))
person.keyedUrl = await keyedUrl(person.id, person.blob)
await stage.show(person.keyedUrl)
$('.who').textContent = person.label

const shop = createShop($('.bar'), $('.sheet'))
const selection = Object.fromEntries(CONFIG.rows.map((r) => [r.id, null])) // null = as shown
const outfitItems = () => CONFIG.rows.map((r) => selection[r.id]).filter(Boolean)

const rows = CONFIG.rows.map((row) => {
  const r = createRow({ row, items: catalog.rows[row.id] ?? [], onSelect })
  $('.rows').append(r.el)
  r.el.addEventListener('pointerenter', () => document.body.dataset.hoverRow = row.id)
  r.el.addEventListener('pointerleave', () => delete document.body.dataset.hoverRow)
  return r
})

// ---------------------------------------------------------------- layout
// The person stands at the bottom of the stage, as tall as fits. Each row is
// centred on the height of the body part it dresses.
// On a narrow portrait screen there's no room either side of the body, so the
// person goes up top and the rows stack underneath in body order instead.
function layout() {
  const barH = $('.bar').offsetHeight
  const W = innerWidth, H = innerHeight - barH
  const stacked = W < 720 && H > W
  document.body.classList.toggle('stacked', stacked)
  let ph, pw, px, py
  if (stacked) {
    ph = H * CONFIG.phone.personHeight
    pw = ph * person.aspect
    px = (W - pw) / 2
    py = CONFIG.phone.top
  } else {
    ph = H * 0.97; pw = ph * person.aspect
    const maxW = W * 0.44
    if (pw > maxW) { pw = maxW; ph = pw / person.aspect }
    px = (W - pw) / 2; py = H - ph
  }
  Object.assign($('.person').style, { left: `${px}px`, top: `${py}px`, width: `${pw}px`, height: `${ph}px` })

  const stackTop = py + ph + 6
  const slot = (H - stackTop) / CONFIG.rows.length
  CONFIG.rows.forEach((row, i) => {
    const ch = stacked ? slot - 26 : row.card * ph, cw = ch * (2 / 3)
    const mid = stacked ? stackTop + slot * i + 18 + ch / 2 : py + ((row.zone[0] + row.zone[1]) / 2) * ph
    const el = rows[i].el
    el.style.top = `${mid - ch / 2}px`
    el.style.setProperty('--card-h', `${ch}px`)
    el.style.setProperty('--card-w', `${cw}px`)
    // "As shown" card: the person's own item, cropped from the photo.
    const imgH = ch / (row.zone[1] - row.zone[0]), imgW = imgH * person.aspect
    Object.assign(el.querySelector('.orig-crop').style, {
      backgroundImage: `url("${person.keyedUrl}")`,
      backgroundSize: `${imgW}px ${imgH}px`,
      backgroundPosition: `${(cw - imgW) / 2}px ${-row.zone[0] * imgH}px`,
    })
    rows[i].layout()
  })
}
addEventListener('resize', layout)
layout()

// ---------------------------------------------------------------- try-on
// Garments go on in a fixed order (bottoms, top, shoes, hat), so the top
// drapes over the waistband and shoes go on after the trouser hems. Every
// step is cached under the chain that produced it, so changing only the hat
// re-uses everything below it. The latest swipe always wins.
let renderId = 0
let askedForToken = false
function onSelect(rowId, product, direction) {
  selection[rowId] = product
  shop.update(outfitItems().map((p) => ({ ...p, art: cutoutNow(p) })))
  render(direction)
}

async function render(direction) {
  const id = ++renderId
  try {
    let img = person.blob
    let key = person.id
    for (const slot of CONFIG.order) {
      const product = selection[slot]
      if (!product) continue
      key += `|${slot}:${product.id}`
      let out = await getBlob(key)
      if (!out) {
        if (id !== renderId) return
        status(`Trying on the ${product.name}…`)
        stage.working(rowById[slot].zone)
        out = await engine.apply(img, product, slot, (s) => { if (id === renderId) queueStatus(s, product) })
        await setBlob(key, out)
      }
      if (id !== renderId) return // a newer swipe took over; this result stays cached
      img = out
    }
    const url = await keyedUrl(key, img)
    if (id !== renderId) return
    stage.working(null)
    await stage.show(url, { direction })
    status(null)
  } catch (err) {
    if (id !== renderId) return
    stage.working(null)
    status(err.message || String(err), 'error')
    if (err.code === 'quota' && !err.hasToken && !askedForToken) { askedForToken = true; openTokenSheet() }
  }
}

// ---------------------------------------------------------------- status
let statusTimer = 0
function status(text, kind = 'info') {
  const el = $('.status')
  clearTimeout(statusTimer)
  if (!text) { el.classList.remove('on'); return }
  el.textContent = text
  el.dataset.kind = kind
  el.classList.add('on')
  if (kind === 'error') statusTimer = setTimeout(() => el.classList.remove('on'), 7000)
}
function queueStatus(s, product) {
  if (s.queue && s.position != null) status(`In line for the free try-on · ${s.position} ahead`)
  else if (s.stage === 'pending') status(`Trying on the ${product.name}…${s.eta ? ` ~${Math.ceil(s.eta)}s` : ''}`)
}

// ---------------------------------------------------------------- your photo
// A full-length photo becomes the person. It's cropped to 3:4 and kept in this
// browser; try-ons send it to the same free public demos as everything else.
$('.use-photo').textContent = person.id === CONFIG.standIn.id ? 'Use my photo' : 'Back to stand-in'
$('.use-photo').addEventListener('click', () => {
  if (person.id !== CONFIG.standIn.id) {
    localStorage.removeItem('forme.person')
    location.reload()
    return
  }
  $('.photo-sheet').classList.add('open')
})
$('.photo-sheet .cancel').addEventListener('click', () => $('.photo-sheet').classList.remove('open'))
$('.photo-sheet input').addEventListener('change', async (e) => {
  const file = e.target.files?.[0]
  if (!file) return
  const bmp = await createImageBitmap(file)
  const W = 768, H = 1024
  const c = new OffscreenCanvas(W, H)
  const g = c.getContext('2d')
  const s = Math.max(W / bmp.width, H / bmp.height)
  g.drawImage(bmp, (W - bmp.width * s) / 2, (H - bmp.height * s) / 2, bmp.width * s, bmp.height * s)
  const id = `me-${Date.now()}`
  await setBlob(`person:${id}`, await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 }))
  localStorage.setItem('forme.person', 'me')
  localStorage.setItem('forme.personId', id)
  location.reload()
})

// ---------------------------------------------------------------- try-on token
// Hugging Face's free GPUs need a free account (anonymous use is capped per
// network, and an office network spends it fast). The token stays in this
// browser and is only sent to Hugging Face.
const tokenSheet = $('.hf-sheet')
function updateTryonButton() {
  const on = Boolean(getToken()) || engine.name === 'stub'
  $('.tryon-btn').textContent = on ? 'Try-on on' : 'Turn on try-on'
  $('.tryon-btn').classList.toggle('is-on', on)
  tokenSheet.querySelector('.remove').hidden = !getToken()
}
function openTokenSheet() {
  tokenSheet.querySelector('.hf-input').value = ''
  tokenSheet.querySelector('.hf-error').textContent = ''
  tokenSheet.classList.add('open')
  setTimeout(() => tokenSheet.querySelector('.hf-input').focus(), 50)
}
$('.tryon-btn').addEventListener('click', openTokenSheet)
tokenSheet.querySelector('.cancel').addEventListener('click', () => tokenSheet.classList.remove('open'))
tokenSheet.querySelector('.remove').addEventListener('click', () => { setToken(''); updateTryonButton(); tokenSheet.classList.remove('open') })
tokenSheet.querySelector('form').addEventListener('submit', (e) => {
  e.preventDefault()
  const token = tokenSheet.querySelector('.hf-input').value.trim()
  if (!/^hf_[A-Za-z0-9]{20,}$/.test(token)) {
    tokenSheet.querySelector('.hf-error').textContent = 'That doesn’t look like a Hugging Face token. They start with hf_.'
    return
  }
  setToken(token)
  updateTryonButton()
  tokenSheet.classList.remove('open')
  status('Try-on is on')
  setTimeout(() => render(1), 300) // retry whatever you'd picked
})
updateTryonButton()

engine.warm()
window.__ready = true
window.__forme = { selection, rows, render: () => render(1) } // for scripts/drive.mjs
