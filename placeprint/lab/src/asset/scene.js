// A design's scene: the ground under it and the weather fields from its moment, ready to draw.
// A design normally carries its moment (snap); one that doesn't (written by hand into the inbox,
// say) gets the place's weather now.
import { momentsFor, placeKey, snapAt, terrainFor } from '../place/snapshot.js'
import { buildFields } from '../fields/build.js'

const live = new Map()
export function snapOf(design) {
  if (design.snap) return Promise.resolve(design.snap)
  const key = placeKey(design.place, design.reach)
  if (!live.has(key)) {
    const p = momentsFor(design.place, design.reach).then((m) => snapAt(m, 0))
    live.set(key, p)
    p.catch(() => live.delete(key))
  }
  return live.get(key)
}

export const sceneKey = (design, n) => `${placeKey(design.place, design.reach)}|${n}|${design.snap ? `${design.snap.at}|${design.snap.g}|${design.snap.base}` : 'now'}`

const scenes = new Map()
/** → Promise<{ key, terrain, fields, snap }> (n: cells across the ground) */
export function sceneFor(design, n = 768) {
  const key = sceneKey(design, n)
  if (!scenes.has(key)) {
    const p = Promise.all([terrainFor(design.place, design.reach, n), snapOf(design)]).then(([terrain, snap]) => ({ key, terrain, snap, fields: buildFields(terrain, snap, design.place, design.reach) }))
    scenes.set(key, p)
    p.catch(() => scenes.delete(key))
    if (scenes.size > 24) scenes.delete(scenes.keys().next().value)
  }
  return scenes.get(key)
}

/** the design as it's drawn (with its moment filled in) */
export const withSnap = (design, scene) => (design.snap ? design : { ...design, snap: scene.snap })
