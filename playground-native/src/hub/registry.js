// The prototypes, in carousel order. Titles and taglines come from each
// prototype's own share.json.
//
// `scheme` mirrors each prototype's app.json userInterfaceStyle; the hub
// applies it with Appearance.setColorScheme before mounting, because Letter
// Shelf reads useColorScheme() and Pointillist's GlassView follows the
// system. `crumb` is the "◀ Playground" link in the status bar: its tone
// matches that prototype's status bar, and Island DJ's fake Dynamic Island
// starts at x 88, so its label is shorter. `revealMs` is how long after
// mounting the cover waits before it fades (the prototype's first frame);
// `readyMaxMs` instead waits for the prototype to say it's ready, at most that long.
//
// `load` is an inline require inside a try block, so Metro bundles every
// prototype but only evaluates one (shader compiles, font providers...)
// when it's first opened, and with Expo's allowOptionalDependencies a
// prototype that hasn't been imported (npm run import) is a card that says
// so, not a broken bundle.

export const PROTOTYPES = [
  {
    id: 'letter-shelf',
    title: 'Letter Shelf',
    tagline: 'Your inbox as real paper mail',
    scheme: 'dark',
    background: '#0B0B0C',
    crumb: { tone: 'light' },
    revealMs: 350,
    load() {
      try {
        return require('../../prototypes/letter-shelf/App').default
      } catch (error) {
        return missing(error)
      }
    },
  },
  {
    id: 'sand-drawing',
    title: 'Sand Drawing',
    tagline: 'Draw in sand, wash it away',
    scheme: 'dark',
    background: '#1a120b',
    crumb: { tone: 'light' },
    revealMs: 700,
    load() {
      try {
        return require('../../prototypes/sand-drawing/App').default
      } catch (error) {
        return missing(error)
      }
    },
  },
  {
    id: 'pointillist',
    title: 'Pointillist',
    tagline: 'Your camera, painted in dots',
    scheme: 'dark',
    background: '#0A0A0B',
    crumb: { tone: 'light' },
    revealMs: 600,
    load() {
      try {
        return require('../../prototypes/pointillist/App').default
      } catch (error) {
        return missing(error)
      }
    },
  },
  {
    id: 'genre-explorer',
    title: 'Genre Explorer',
    tagline: 'Albums in glass, mapped by genre',
    scheme: 'dark',
    background: '#000000',
    crumb: { tone: 'light' },
    revealMs: 650,
    // It plays a radial intro (up to 1.5 s waiting for covers, then 0.7 s) and
    // says when it's done (patches/genre-explorer.patch); the cover waits.
    readyMaxMs: 3200,
    load() {
      try {
        return require('../../prototypes/genre-explorer/App').default
      } catch (error) {
        return missing(error)
      }
    },
  },
  {
    id: 'island-dj',
    title: 'Island DJ',
    tagline: 'Steer the DJ from Dynamic Island',
    scheme: 'light',
    background: '#000000',
    crumb: { tone: 'light', label: 'Back' },
    revealMs: 250,
    load() {
      try {
        return require('../../prototypes/island-dj/App').default
      } catch (error) {
        return missing(error)
      }
    },
  },
]

export const CRUMB_LABEL = 'Playground'

function missing(error) {
  return { missing: true, error }
}

const loaded = new Map()

// Evaluate a prototype's modules once and keep the component. Returns the
// component, or { missing, error } when it can't be loaded.
export function loadPrototype(proto) {
  if (!loaded.has(proto.id)) loaded.set(proto.id, proto.load())
  return loaded.get(proto.id)
}

export function prototypeById(id) {
  return PROTOTYPES.find((p) => p.id === id) ?? null
}
