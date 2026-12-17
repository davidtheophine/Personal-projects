// What every lab needs to vary an asset by its aspects. A design is a plain object; an aspect is a
// named list of its fields ({ key, label, fields: [...] }), one section on the right each.

export const newId = (p = 'v') => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// a design's identity, the same whatever order its keys were written in
const canon = (v) => (Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon(v[k])])) : v)
export const keyOf = (design) => JSON.stringify(canon(design || {}))

// one aspect of a design, and a design with one aspect taken from somewhere else
export const aspectOf = (design, aspect) => Object.fromEntries(aspect.fields.filter((f) => design && design[f] !== undefined).map((f) => [f, design[f]]))
export function withAspect(design, aspect, from) {
  const out = { ...design }
  for (const f of aspect.fields) {
    if (from[f] === undefined) delete out[f]
    else out[f] = from[f]
  }
  return out
}

// "Cream · Condensed", then "Cream · Condensed 2", …
export function uniqueName(base, saved) {
  const names = new Set(saved.map((s) => s.name))
  if (!names.has(base)) return base
  let n = 2
  while (names.has(`${base} ${n}`)) n++
  return `${base} ${n}`
}

// a small seeded random, so a row of suggestions can be made again
export function rng(seed) {
  let a = seed >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const shuffled = (list, r) => {
  const a = [...list]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Suggestions around a design: the same template (its identity never changes), with its unlocked
 * aspects taken from curated looks — combinations that already look good, never random jitter of
 * the dials — and a couple borrowing one aspect from a saved variant.
 *   looks: [{ name?, ...fields }], each covering any of the aspects' fields
 *   aspects with vary: false (the words, say) are left alone
 */
export function suggestFromLooks(design, { aspects, looks = [], locks = {}, saved = [], n = 8, seed = Date.now() }) {
  const r = rng(seed)
  const open = aspects.filter((a) => !locks[a.key] && a.vary !== false)
  if (!open.length) return []
  const out = []
  const seen = new Set([keyOf(design)])
  const push = (d) => {
    const k = keyOf(d)
    if (seen.has(k)) return
    seen.add(k)
    out.push(d)
  }
  // a couple from what's saved: one open aspect of a saved variant each
  const others = saved.filter((s) => keyOf(s.design) !== keyOf(design))
  for (const s of shuffled(others, r).slice(0, 2)) {
    const a = open[Math.floor(r() * open.length)]
    push(withAspect(design, a, s.design))
  }
  // the rest: whole looks, on the open aspects only
  for (const look of shuffled(looks, r)) {
    if (out.length >= n) break
    let d = design
    for (const a of open) {
      const part = Object.fromEntries(a.fields.filter((f) => look[f] !== undefined).map((f) => [f, look[f]]))
      if (Object.keys(part).length) d = withAspect(d, a, { ...aspectOf(d, a), ...part })
    }
    push(d)
  }
  return out.slice(0, n)
}

/**
 * Suggestions further away: other templates (and whole saved variants), each with a curated look
 * or two over its open aspects, so the strip leaves the template you're in. What's locked comes
 * along, as when picking a template.
 *   templates: [{ key, design }]   kindOf(design): its template's key
 */
export function suggestFar(design, { templates, kindOf, aspects, looks = [], locks = {}, saved = [], n = 8, seed = Date.now() }) {
  const r = rng(seed)
  const open = aspects.filter((a) => !locks[a.key] && a.vary !== false)
  const out = []
  const seen = new Set([keyOf(design)])
  const push = (d) => {
    const k = keyOf(d)
    if (seen.has(k)) return
    seen.add(k)
    out.push(d)
  }
  const keep = (d) => {
    let x = d
    for (const a of aspects) if (locks[a.key]) x = withAspect(x, a, aspectOf(design, a))
    return x
  }
  const wear = (d, look) => {
    let x = d
    for (const a of open) {
      const part = Object.fromEntries(a.fields.filter((f) => look && look[f] !== undefined).map((f) => [f, look[f]]))
      if (Object.keys(part).length) x = withAspect(x, a, { ...aspectOf(x, a), ...part })
    }
    return x
  }
  const others = shuffled(
    templates.filter((t) => kindOf(t.design) !== kindOf(design)),
    r,
  )
  const ls = shuffled(looks, r)
  let li = 0
  const nextLook = () => ls[li++ % Math.max(1, ls.length)]
  for (const t of others) {
    if (out.length >= Math.ceil(n * 0.6)) break
    push(wear(keep(t.design), nextLook()))
  }
  for (const s of shuffled(saved, r)) {
    if (out.length >= Math.ceil(n * 0.8)) break
    push(wear(keep(s.design), nextLook()))
  }
  for (let tries = 0; out.length < n && tries < n * 6; tries++) {
    const t = others.length ? others[Math.floor(r() * others.length)] : { design }
    push(wear(wear(keep(t.design), nextLook()), nextLook()))
  }
  return out.slice(0, n)
}

/**
 * The strip of suggestions: it runs from near to further, so there's no mode to pick. First the
 * near ones (suggestFromLooks: the same template, a part or two changed), then three in eight from
 * further away (suggestFar: other templates and saved variants, each wearing a look), and near ones
 * again if further away runs short. Empty only when nothing's left to change.
 */
export function suggestStrip(design, { templates = [], kindOf, n = 8, seed = Date.now(), ...opts }) {
  const near = suggestFromLooks(design, { ...opts, n, seed })
  const far = kindOf ? suggestFar(design, { ...opts, templates, kindOf, n, seed: seed + 1 }) : []
  const want = far.length ? Math.round(n * 0.375) : 0
  const out = []
  const seen = new Set([keyOf(design)])
  const add = (d) => {
    const k = keyOf(d)
    if (out.length >= n || seen.has(k)) return
    seen.add(k)
    out.push(d)
  }
  near.slice(0, n - want).forEach(add)
  far.forEach(add)
  near.slice(n - want).forEach(add)
  return out
}
