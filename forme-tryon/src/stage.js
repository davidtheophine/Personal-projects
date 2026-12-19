// The person in the middle: the current look, a shimmer over the body part
// being tried on, and the wipe that sweeps the new look in from the side the
// product arrived from.

import { CONFIG } from './config.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

export function createStage(root) {
  root.innerHTML = `
    <img class="layer base" alt="" draggable="false">
    <img class="layer next" alt="" draggable="false">
    <div class="seam"></div>
    <div class="shimmer"></div>`
  const base = root.querySelector('.base')
  const next = root.querySelector('.next')
  const shimmer = root.querySelector('.shimmer')
  let current = null
  let animating = null

  const loaded = (img, url) => new Promise((resolve) => { img.onload = resolve; img.src = url })

  // The body-only mask for the shimmer and seam follows whatever is showing.
  const setMask = (url) => root.style.setProperty('--person-mask', `url("${url}")`)

  async function show(url, { direction = 1 } = {}) {
    if (!current) {
      await loaded(base, url)
      current = url
      setMask(url)
      return
    }
    if (url === current) return
    animating?.cancel()
    await loaded(next, url)
    root.style.setProperty('--next-mask', `url("${url}")`)
    if (reduced) {
      await fade(next)
    } else {
      await wipe(direction)
    }
    base.src = url
    await new Promise((r) => requestAnimationFrame(r))
    next.classList.remove('on')
    next.style.removeProperty('--p')
    root.classList.remove('wiping')
    current = url
    setMask(url)
  }

  // Reveal the new look across the body. Ease out: quick start, soft landing.
  // direction > 0: you moved to the next product, which came in from the right,
  // so the new look sweeps in from the right. Same path in and out.
  function wipe(direction) {
    const fromRight = direction > 0
    root.classList.add('wiping')
    next.classList.add('on')
    root.style.setProperty('--dir', fromRight ? 'to left' : 'to right')
    return new Promise((resolve) => {
      const t0 = performance.now()
      let raf = 0
      animating = { cancel() { cancelAnimationFrame(raf); resolve() } }
      const tick = (now) => {
        const t = Math.min(1, (now - t0) / CONFIG.motion.wipeMs)
        const e = 1 - Math.pow(1 - t, 3)
        const p = -CONFIG.motion.wipeSoftness + e * (100 + 2 * CONFIG.motion.wipeSoftness)
        root.style.setProperty('--p', `${p}%`)
        root.style.setProperty('--seam', fromRight ? `${100 - p}%` : `${p}%`)
        if (t < 1) raf = requestAnimationFrame(tick)
        else { animating = null; resolve() }
      }
      raf = requestAnimationFrame(tick)
    })
  }

  function fade(img) {
    img.classList.add('on', 'fade')
    return new Promise((r) => setTimeout(() => { img.classList.remove('fade'); r() }, 220))
  }

  // Soft light running over the body part being dressed while we wait.
  function working(zone) {
    if (!zone) { shimmer.classList.remove('on'); return }
    root.style.setProperty('--z0', zone[0])
    root.style.setProperty('--z1', zone[1])
    shimmer.classList.add('on')
  }

  return { show, working, get current() { return current } }
}
