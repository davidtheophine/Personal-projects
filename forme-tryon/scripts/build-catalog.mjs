// Build public/catalog.json from Zara's public product search (men's section).
//
//   node scripts/build-catalog.mjs
//
// Each row mixes several *kinds* of garment (hoodie, knit, blazer, overshirt...),
// a few picks per kind, so scrolling a row means trying different things, not
// recolours of one thing. Only metadata and image URLs are stored; images are
// loaded from Zara's CDN at runtime (it sends Access-Control-Allow-Origin: *).

import { writeFileSync } from 'node:fs'

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36'
const search = (q, limit = 24) =>
  `https://www.zara.com/itxrest/1/search/store/11719/query?query=${encodeURIComponent(q)}&locale=en_US&deviceType=desktop&deviceOS=Mac&catalogue=40259&warehouse=10551&section=MAN&offset=0&limit=${limit}&scope=default&origin=default`

// kind: shown on the card. take: how many distinct products of that kind.
// skip: names that would muddy the row (licensed graphics, technical outerwear...).
const ROWS = {
  hats: [
    { q: 'cap', kind: 'Cap', take: 3, want: /cap/i, skip: /patch|©|technical|beanie/i },
    { q: 'beanie', kind: 'Beanie', take: 2 },
    { q: 'bucket hat', kind: 'Bucket hat', take: 1 },
  ],
  tops: [
    { q: 'hoodie', kind: 'Hoodie', take: 2, want: /hoodie/i, skip: /jacket|print|©|senna/i },
    { q: 'knit sweater', kind: 'Knit', take: 2, skip: /cashmere|limited|sheer/i },
    { q: 'quarter-zip', kind: 'Quarter-zip', take: 1, want: /zip/i },
    { q: 'blazer', kind: 'Blazer', take: 2, want: /blazer|jacket/i, skip: /tuxedo/i },
    { q: 'overshirt', kind: 'Overshirt', take: 1, want: /overshirt/i },
    { q: 'oxford shirt', kind: 'Shirt', take: 1, want: /shirt/i, skip: /over/i },
  ],
  bottoms: [
    { q: 'straight jeans', kind: 'Straight jeans', take: 2, want: /jeans/i },
    { q: 'baggy jeans', kind: 'Baggy jeans', take: 2, want: /jeans/i },
    { q: 'pleated trousers', kind: 'Trousers', take: 1, want: /trousers|pants/i },
    { q: 'chinos', kind: 'Chinos', take: 1, want: /chino/i, skip: /bermuda|shorts/i },
    { q: 'cargo trousers', kind: 'Cargo', take: 1, want: /cargo/i },
  ],
  shoes: [
    { q: 'sneakers', kind: 'Sneakers', take: 3, want: /sneaker/i },
    { q: 'boots', kind: 'Boots', take: 2, want: /boot/i },
    { q: 'loafers', kind: 'Loafers', take: 1, want: /loafer/i },
    { q: 'derby shoes', kind: 'Derbies', take: 1, want: /derby|shoe/i, skip: /limited/i },
  ],
}

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s/-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/®|™/g, '')

const catalog = { fetchedAt: new Date().toISOString(), source: 'zara.com (US, men)', rows: {} }
for (const [row, queries] of Object.entries(ROWS)) {
  const seen = new Set()
  const items = []
  for (const { q, kind, take, want, skip } of queries) {
    const res = await fetch(search(q), { headers: { 'User-Agent': UA, Accept: 'application/json' } })
    if (!res.ok) { console.warn(`${q}: HTTP ${res.status}`); continue }
    const results = (await res.json()).results ?? []
    let got = 0
    for (const { content: c } of results) {
      if (got >= take) break
      if (!c?.xmedia?.length || !c.seo) continue
      if (want && !want.test(c.name)) continue
      if (skip && skip.test(c.name)) continue
      const key = c.name.replace(/[^a-z]/gi, '').toLowerCase() // one colourway per product: variety first
      if (seen.has(key)) continue
      seen.add(key)
      const m = c.xmedia[0]
      items.push({
        id: String(c.id),
        kind,
        name: titleCase(c.name),
        colour: c.detail?.colors?.[0]?.name ?? '',
        price: c.price / 100,
        image: `https://static.zara.net${m.path}/${m.name}.jpg?w=1024`,
        thumb: `https://static.zara.net${m.path}/${m.name}.jpg?w=400`,
        url: `https://www.zara.com/us/en/${c.seo.keyword}-p${c.seo.seoProductId}.html?v1=${c.seo.discernProductId}`,
      })
      got++
    }
    if (got < take) console.warn(`${row}/${kind}: only ${got} of ${take}`)
  }
  catalog.rows[row] = items
  console.log(`${row.padEnd(8)} ${items.length} items: ${items.map((i) => i.kind).join(', ')}`)
}
writeFileSync(new URL('../public/catalog.json', import.meta.url), JSON.stringify(catalog, null, 1))
console.log('wrote public/catalog.json')
