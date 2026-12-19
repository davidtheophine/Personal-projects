// The bottom bar (what you're wearing and what it costs) and the
// "Shop the outfit" sheet, with a link to each product on zara.com.

const money = (n) => `$${n.toFixed(2)}`

export function createShop(bar, sheet) {
  bar.innerHTML = `
    <div class="brand"><span class="wordmark">FORME</span><span class="season">Try-on</span></div>
    <div class="thumbs" aria-label="Your outfit"></div>
    <div class="total"><span class="total-label">Outfit</span><span class="total-value">$0.00</span></div>
    <button type="button" class="shop-btn">Shop the outfit</button>`
  const thumbs = bar.querySelector('.thumbs')
  const totalEl = bar.querySelector('.total-value')
  let current = []
  let shown = 0

  sheet.innerHTML = `
    <div class="sheet-card" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <header><h2 id="sheet-title">Your outfit</h2><button type="button" class="close" aria-label="Close">×</button></header>
      <ul class="lines"></ul>
      <footer><span>Total</span><strong class="sheet-total"></strong></footer>
      <p class="fine">Prices and products from zara.com (US). FORME is an unofficial concept.</p>
    </div>`
  const lines = sheet.querySelector('.lines')
  const open = () => { render(); sheet.classList.add('open') }
  const close = () => sheet.classList.remove('open')
  bar.querySelector('.shop-btn').addEventListener('click', open)
  sheet.querySelector('.close').addEventListener('click', close)
  sheet.addEventListener('click', (e) => { if (e.target === sheet) close() })
  addEventListener('keydown', (e) => { if (e.key === 'Escape') close() })

  function render() {
    lines.innerHTML = current.length
      ? current.map((it) => `
        <li>
          <img src="${it.art ?? it.thumb}" alt="">
          <div><span class="line-kind">${it.kind}</span><span class="line-name">${it.name}</span><span class="line-colour">${it.colour}</span></div>
          <span class="line-price">${money(it.price)}</span>
          <a href="${it.url}" target="_blank" rel="noopener">View</a>
        </li>`).join('')
      : `<li class="empty">Swipe a row to pick something to try on.</li>`
    sheet.querySelector('.sheet-total').textContent = money(current.reduce((s, it) => s + it.price, 0))
  }

  // The total counts up to its new value: change you can see, not a jump.
  function tick(to) {
    const from = shown, t0 = performance.now()
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 380)
      shown = from + (to - from) * (1 - Math.pow(1 - t, 3))
      totalEl.textContent = money(shown)
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }

  return {
    update(items) {
      current = items
      thumbs.innerHTML = items.map((it) => `<img src="${it.art ?? it.thumb}" alt="${it.name}" title="${it.name}">`).join('')
      tick(items.reduce((s, it) => s + it.price, 0))
      if (sheet.classList.contains('open')) render()
    },
  }
}
