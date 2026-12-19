// The page's segmented controls, as Mint draws them: a sunken track with one raised pill that
// travels to the option you pick. Its two edges move at different speeds, the leading one first,
// so it stretches toward where it's going and gathers up behind (Mint's two edge springs, as CSS
// transitions). It follows the `.on` class, whoever sets it: the figures' seg() or the kit's panes.
const LEAD = 'cubic-bezier(0.2, 0.9, 0.25, 1)'

function pillFor(seg) {
  const pill = document.createElement('span')
  pill.className = 'seg-pill'
  pill.setAttribute('aria-hidden', 'true')
  seg.prepend(pill)
  let last = null
  const place = (animate) => {
    const on = seg.querySelector('button.on') || seg.querySelector('button')
    if (!on || !on.offsetWidth) return
    const box = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight }
    const forward = !last || box.x >= last.x
    const fast = 220
    const slow = 340
    pill.style.transition = animate && last
      ? [`left ${forward ? slow : fast}ms ${LEAD}`, `width ${slow}ms ${LEAD}`, `top ${fast}ms ${LEAD}`, `height ${fast}ms ${LEAD}`].join(', ')
      : 'none'
    pill.style.left = `${box.x}px`
    pill.style.top = `${box.y}px`
    pill.style.width = `${box.w}px`
    pill.style.height = `${box.h}px`
    last = box
  }
  new MutationObserver(() => place(true)).observe(seg, { subtree: true, attributes: true, attributeFilter: ['class'] })
  new ResizeObserver(() => place(false)).observe(seg)
  document.fonts?.ready.then(() => place(false))
  place(false)
}

export function initControls() {
  for (const seg of document.querySelectorAll('.seg')) if (!seg.querySelector('.seg-pill')) pillFor(seg)
  // the switches say what they are to a screen reader
  for (const t of document.querySelectorAll('.tog')) {
    t.setAttribute('role', 'switch')
    // (the knob's squish plays only when it changes, never as the page loads)
    let was = t.classList.contains('on')
    let timer = 0
    const sync = () => {
      const on = t.classList.contains('on')
      t.setAttribute('aria-checked', on ? 'true' : 'false')
      if (on === was) return
      was = on
      t.classList.remove('moving')
      void t.offsetWidth
      t.classList.add('moving')
      clearTimeout(timer)
      timer = setTimeout(() => t.classList.remove('moving'), 400)
    }
    new MutationObserver(sync).observe(t, { attributes: true, attributeFilter: ['class'] })
    t.setAttribute('aria-checked', was ? 'true' : 'false')
  }
}
