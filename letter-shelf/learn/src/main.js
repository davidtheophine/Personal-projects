// The page: each figure mounts on its own <figure> (the CanvasKit ones start when they near the
// screen), plus the media: the hero's open, clips that play only while they're on screen, the
// segmented views, the code blocks and the artworks' credits.
/* global Kit */
import ex from 'virtual:excerpts'
import credits from '@app/assets/art/CREDITS.md?raw'
import { mountDial } from './figures/dial.js'
import { mountPaper } from './figures/paper.js'
import { mountPrint } from './figures/print.js'
import { mountFlap, mountFold, mountStack } from './figures/geometry.js'
import { mountTimeline } from './figures/timeline.js'
import { initControls } from './controls.js'

const on = (sel, fn) => {
  const el = document.querySelector(sel)
  if (!el) return
  try {
    fn(el)
  } catch (err) {
    console.error(sel, err)
  }
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

initControls()
on('#lab-fold', mountFold)
on('#lab-paper', mountPaper)
on('#lab-flap', mountFlap)
on('#lab-print', mountPrint)
on('#lab-timeline', mountTimeline)
on('#lab-stack', mountStack)
on('#lab-dial', mountDial)

// the hero: the shelf, annotated; Watch it open plays the real open in the same frame
on('#hero', (hero) => {
  const video = hero.querySelector('video[data-hero]')
  const button = hero.querySelector('[data-play]')
  button.addEventListener('click', () => {
    const playing = hero.classList.toggle('playing')
    if (playing) {
      video.currentTime = 0
      video.play()
    } else video.pause()
    button.textContent = playing ? 'Show the parts' : 'Watch it open'
  })
})

// the loops play only while they're on screen (and not at all with Reduce Motion: tap to play)
const clips = [...document.querySelectorAll('video[data-auto]')]
if (still) for (const v of clips) v.controls = true
else {
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (e.isIntersecting) e.target.play().catch(() => {})
      else e.target.pause()
    }
  }, { threshold: 0.35 })
  for (const v of clips) io.observe(v)
}

// segmented views (the kit switches the panes): lay the annotations out again for the new pane
for (const s of document.querySelectorAll('.seg[data-seg]')) {
  s.addEventListener('click', () => requestAnimationFrame(() => Kit.layoutAnnotations?.()))
}
// pictures that load late move their annotations: lay them out again as each arrives
for (const img of document.querySelectorAll('.frame img')) {
  if (!img.complete) img.addEventListener('load', () => Kit.layoutAnnotations?.(), { once: true })
}

// code blocks outside the labs: a real excerpt, cut from the real file at build time. (After the
// kit's own start, which renders every static <pre> from its text and would undo these.)
const excerpts = () => {
  for (const pre of document.querySelectorAll('pre[data-excerpt]')) {
    const e = ex[pre.dataset.excerpt]
    if (e) Kit.renderCode(pre, e.code)
  }
}
// (module scripts run before DOMContentLoaded, when the kit starts: go just after it)
if (document.readyState === 'complete') excerpts()
else document.addEventListener('DOMContentLoaded', () => setTimeout(excerpts))

// the artworks on the stamps, from the app's own CREDITS.md
on('[data-credits]', (list) => {
  for (const line of credits.split('\n')) {
    const m = line.match(/^- \*\*(.+?)\*\*, \*(.+?)\*, (.+)\. (The Met|Art Institute of Chicago|Cleveland Museum of Art|Rijksmuseum|SMK)[^.]*\.\s*(.+?)\.\s*(https?:\S+)\s*$/)
    if (!m) continue
    const [, who, title, date, museum, licence, url] = m
    const row = document.createElement('div')
    row.append(`${who}, `)
    const i = document.createElement('i')
    i.textContent = title
    row.append(i, `, ${date}. `)
    const a = document.createElement('a')
    a.textContent = museum
    a.href = url
    a.target = '_blank'
    a.rel = 'noopener'
    row.append(a, ` · ${licence}`)
    list.appendChild(row)
  }
})
