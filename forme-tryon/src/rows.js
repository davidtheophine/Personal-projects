// One carousel row: real products in native scroll-snap (phones keep their own
// momentum physics), with a desktop layer on top: a mouse wheel steps one
// product per notch, and a mouse drag throws with momentum projection.
// "As shown" (the person's own item) sits in the middle, with products on both
// sides, so either way you swipe tries something on.

import { CONFIG } from './config.js'
import { cutout } from './cutouts.js'

// Apple's scroll projection: where a flick at velocity v (px/s) comes to rest.
const project = (v, d = 0.998) => ((v / 1000) * d) / (1 - d)

export function createRow({ row, items, onSelect }) {
  const el = document.createElement('section')
  el.className = 'row'
  el.dataset.row = row.id
  el.innerHTML = `
    <div class="row-label"><span class="row-name">${row.label}</span><span class="row-pick"></span></div>
    <div class="track" tabindex="0" role="listbox" aria-label="${row.label}"></div>`
  const track = el.querySelector('.track')
  const pick = el.querySelector('.row-pick')

  const home = Math.floor(items.length / 2) // index of "As shown"
  const list = [...items.slice(0, home), null, ...items.slice(home)]
  const cards = list.map((item, i) => {
    const card = document.createElement('button')
    card.type = 'button'
    card.className = 'card' + (item ? '' : ' original')
    card.setAttribute('role', 'option')
    card.innerHTML = item
      ? `<img src="${item.thumb}" alt="${item.name}" loading="lazy" draggable="false"><span class="kind">${item.kind}</span>`
      : `<span class="orig-crop"></span><span class="kind">As shown</span>`
    card.addEventListener('click', (e) => { if (!dragMoved) scrollToIndex(i); e.preventDefault() })
    if (item) cutout(item).then((url) => { card.querySelector('img').src = url })
    track.append(card)
    return card
  })

  let selected = home
  let centred = home
  const label = (i) => (list[i] ? `${list[i].name} · $${list[i].price.toFixed(2)}` : 'As shown')
  pick.textContent = label(home)

  const centreOf = (card) => card.offsetLeft + card.offsetWidth / 2
  const nearestIndex = (scrollLeft = track.scrollLeft) => {
    const mid = scrollLeft + track.clientWidth / 2
    let best = 0, bestD = Infinity
    cards.forEach((c, i) => { const d = Math.abs(centreOf(c) - mid); if (d < bestD) { bestD = d; best = i } })
    return best
  }
  function scrollToIndex(i, behavior = 'smooth') {
    i = Math.max(0, Math.min(cards.length - 1, i))
    track.scrollTo({ left: centreOf(cards[i]) - track.clientWidth / 2, behavior })
  }

  // Cards grow a little as they pass the centre, so you can feel which one
  // is about to be worn.
  let raf = 0
  function paint() {
    raf = 0
    const mid = track.scrollLeft + track.clientWidth / 2
    const w = cards[0].offsetWidth || 1
    // The card brightens as it approaches the body, then dissolves into it:
    // the one at the centre is the one being worn, so it isn't drawn twice.
    const inner = CONFIG.absorb.start, edge = CONFIG.absorb.end
    for (const c of cards) {
      const d = Math.abs(centreOf(c) - mid) / w
      const near = Math.max(0, 1 - d)
      const stacked = document.body.classList.contains('stacked')
      const fade = stacked || d >= inner ? 1 : d <= edge ? 0 : (d - edge) / (inner - edge)
      c.style.setProperty('--near', near.toFixed(3))
      c.style.setProperty('--alpha', ((0.78 + 0.22 * Math.min(1, near / 0.6)) * fade).toFixed(3))
      c.classList.toggle('worn', stacked && d < 0.5)
    }
    const i = nearestIndex()
    if (i !== centred) { centred = i; pick.textContent = label(i) }
  }
  const schedulePaint = () => { raf ||= requestAnimationFrame(paint) }

  // A row "settles" when scrolling stops; only then is the product tried on.
  let idle = 0
  function settled() {
    const i = nearestIndex()
    cards.forEach((c, k) => c.setAttribute('aria-selected', String(k === i)))
    if (i === selected) return
    const direction = Math.sign(i - selected) || 1
    selected = i
    onSelect(row.id, list[i], direction)
  }
  track.addEventListener('scroll', () => {
    schedulePaint()
    clearTimeout(idle)
    idle = setTimeout(settled, CONFIG.motion.settleIdleMs)
  }, { passive: true })
  track.addEventListener('scrollend', () => { clearTimeout(idle); settled() })

  // Desktop wheel: a vertical notch steps one product. A trackpad's sideways
  // swipe stays native.
  let wheelAcc = 0, wheelLock = 0
  track.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
    e.preventDefault()
    wheelAcc += e.deltaY
    const now = performance.now()
    if (Math.abs(wheelAcc) < 30 || now < wheelLock) return
    scrollToIndex(nearestIndex() + Math.sign(wheelAcc))
    wheelAcc = 0
    wheelLock = now + 170
  }, { passive: false })

  // Mouse drag: 1:1 tracking, then a throw that lands where it was heading.
  let dragging = false, dragMoved = false, startX = 0, startLeft = 0, lastX = 0, lastT = 0, velocity = 0
  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    dragging = true; dragMoved = false
    startX = lastX = e.clientX; startLeft = track.scrollLeft; lastT = performance.now(); velocity = 0
    track.setPointerCapture(e.pointerId)
  })
  track.addEventListener('pointermove', (e) => {
    if (!dragging) return
    const dx = e.clientX - startX
    if (!dragMoved && Math.abs(dx) > 6) { dragMoved = true; track.classList.add('dragging') }
    if (!dragMoved) return
    track.scrollLeft = startLeft - dx
    const now = performance.now()
    velocity = (-(e.clientX - lastX) / Math.max(1, now - lastT)) * 1000
    lastX = e.clientX; lastT = now
  })
  const endDrag = () => {
    if (!dragging) return
    dragging = false
    track.classList.remove('dragging')
    if (dragMoved) scrollToIndex(nearestIndex(track.scrollLeft + project(velocity)))
    setTimeout(() => { dragMoved = false }, 0)
  }
  track.addEventListener('pointerup', endDrag)
  track.addEventListener('pointercancel', endDrag)

  track.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { scrollToIndex(nearestIndex() + 1); e.preventDefault() }
    if (e.key === 'ArrowLeft') { scrollToIndex(nearestIndex() - 1); e.preventDefault() }
  })

  return {
    el,
    track,
    layout() { scrollToIndex(selected, 'instant'); schedulePaint() },
    select(i) { scrollToIndex(i) },
    get selected() { return list[selected] },
    home,
  }
}
