// The typefaces the studio offers (all SIL OFL or Apache, in assets/fonts, fetched by
// scripts/fetch-fonts.mjs). A variable face is one file whose weight comes from its wght
// axis; a static family is one file per weight. Hands write at very different sizes for the
// same point size: `handScale` evens them out (a wide, looping hand smaller, a fine one larger).

export const FONTS = {
  inter: { label: 'Inter', kind: 'sans', files: { variable: 'inter-variable.ttf' }, axes: ['wght', 'opsz'] },
  instrumentsans: { label: 'Instrument Sans', kind: 'sans', files: { variable: 'instrumentsans-variable.ttf' }, axes: ['wght'] },
  spacegrotesk: { label: 'Space Grotesk', kind: 'sans', files: { variable: 'spacegrotesk-variable.ttf' }, axes: ['wght'] },
  oswald: { label: 'Oswald', kind: 'sans', files: { variable: 'oswald-variable.ttf' }, axes: ['wght'] },
  fraunces: { label: 'Fraunces', kind: 'serif', files: { variable: 'fraunces-variable.ttf' }, axes: ['wght', 'opsz'] },
  ebgaramond: { label: 'EB Garamond', kind: 'serif', files: { variable: 'ebgaramond-variable.ttf' }, axes: ['wght'] },
  librecaslontext: { label: 'Libre Caslon', kind: 'serif', files: { variable: 'librecaslontext-variable.ttf' }, axes: ['wght'] },
  instrumentserif: { label: 'Instrument Serif', kind: 'serif', files: { regular: 'instrumentserif-regular.ttf', italic: 'instrumentserif-italic.ttf' } },
  dmserifdisplay: { label: 'DM Serif Display', kind: 'serif', files: { regular: 'dmserifdisplay-regular.ttf' } },
  ibmplexmono: { label: 'IBM Plex Mono', kind: 'mono', files: { regular: 'ibmplexmono-regular.ttf', medium: 'ibmplexmono-medium.ttf', semibold: 'ibmplexmono-semibold.ttf' } },
  courierprime: { label: 'Courier Prime', kind: 'mono', files: { regular: 'courierprime-regular.ttf', bold: 'courierprime-bold.ttf' } },
  specialelite: { label: 'Special Elite', kind: 'typewriter', files: { regular: 'specialelite-regular.ttf' } },
  caveat: { label: 'Caveat', kind: 'hand', files: { variable: 'caveat-variable.ttf' }, axes: ['wght'], handScale: 1 },
  homemadeapple: { label: 'Homemade Apple', kind: 'hand', files: { regular: 'homemadeapple-regular.ttf' }, handScale: 0.74 },
  reeniebeanie: { label: 'Reenie Beanie', kind: 'hand', files: { regular: 'reeniebeanie-regular.ttf' }, handScale: 1.08 },
  mrssaintdelafield: { label: 'Mrs Saint Delafield', kind: 'hand', files: { regular: 'mrssaintdelafield-regular.ttf' }, handScale: 1.25 },
}

const STYLE_WEIGHT = { regular: 400, italic: 400, medium: 500, semibold: 600, bold: 700, variable: 400 }

/** Every font file, as [id, style, file]. */
export function fontFiles() {
  const out = []
  for (const [id, f] of Object.entries(FONTS)) for (const [style, file] of Object.entries(f.files)) out.push([id, style, file])
  return out
}

/**
 * Register loaded typefaces with one provider. `loaded` is [[id, style, SkTypeface], …].
 * Returns { provider, typeface(id, weight) } — the provider for Paragraphs, typeface() for
 * the odd run of text set by hand (postmarks round a circle).
 */
export function fontKit(Skia, loaded) {
  const provider = Skia.TypefaceFontProvider.Make()
  const byId = {}
  const add = (id, style, tf) => {
    if (!tf) return
    provider.registerFont(tf, family(id))
    ;(byId[id] = byId[id] || {})[style] = tf
  }
  for (const [id, style, tf] of loaded) add(id, style, tf)
  return {
    provider,
    // a face that arrives later (the studio fetches them one family at a time)
    add,
    has: (id) => !!byId[id],
    typeface(id, weight = 400) {
      const set = byId[id] || byId.inter || {}
      if (set.variable) return set.variable
      let best = null
      let bestD = Infinity
      for (const [style, tf] of Object.entries(set)) {
        if (style === 'italic') continue
        const d = Math.abs((STYLE_WEIGHT[style] ?? 400) - weight)
        if (d < bestD) {
          bestD = d
          best = tf
        }
      }
      return best || Object.values(set)[0] || null
    },
  }
}

/** The family name a font is registered under. */
export function family(id) {
  return `ls-${id}`
}

/** A text style for Skia Paragraphs: the family, and for variable faces the axes too. */
export function textStyle(Skia, id, o) {
  const f = FONTS[id] || FONTS.inter
  const weight = o.weight ?? 400
  const variations = []
  if (f.axes?.includes('wght')) variations.push({ axis: 'wght', value: weight })
  if (f.axes?.includes('opsz')) variations.push({ axis: 'opsz', value: Math.max(9, Math.min(72, o.size)) })
  return {
    fontFamilies: [family(id)],
    fontSize: o.size,
    fontStyle: { weight, slant: o.italic ? 1 : 0 },
    fontVariations: variations.length ? variations : undefined,
    color: Skia.Color(o.color),
    heightMultiplier: o.lineHeight ? o.lineHeight / o.size : undefined,
    letterSpacing: o.tracking ? o.tracking * o.size : undefined,
  }
}
