import { useEffect, useRef } from 'react'
import { Skia, loadData, TileMode, FilterMode, MipmapMode } from '@shopify/react-native-skia'
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { COVERS } from '../data/covers.generated.js'
import { glassBallEffect } from '../shader/glassBall.js'
import { glassBallUniforms } from '../shader/glassBall.sksl.js'
import { paintCorners } from '../lib/coverShape.js'

// The explore grid draws every cover in one Skia canvas, so it needs them as Skia images. This
// loads each cover once — the bundled ones from the app, the rest at Spotify's 300px size, the
// same as the bundled ones, so all 288 stay light on the GPU — and keeps one ready-to-draw
// set of glass paints per album (null until its cover arrives): one, a ball or a square tile,
// or with Shape 'By zoom' one for each step between them (lib/coverShape.js), rebuilt when the
// Shape choice or the control panel's Glass sliders change. `first` (the covers on screen at launch) load before the rest, and
// `onFirst` fires once they have.
const LOADERS = 6 // covers downloading at once
const PUBLISH_MS = 100 // new paints reach the grid at most this often while loading
const LOOK = ['ior', 'aberration', 'fresnel', 'glint', 'depth', 'shape'] // the settings a paint is built from

// Every cover's Skia image once loaded, shared with the player: its cover is the grid's centre
// ball grown, drawn from the same image through the same glass.
const loaded = []
export function coverImage(album) {
  return loaded[album] ?? null
}

function sourceOf(album) {
  const c = COVERS[album]
  if (typeof c === 'number') return c // bundled with the app
  return c ? c.uri.replace('ab67616d0000b273', 'ab67616d00001e02') : null // 640px → 300px
}

// The cover's paints: the glass (a ball, or a tile's rounded square, at each corner the Shape
// choice needs) with the cover mapped onto its [-1, 1] square (cropped to fill it if the art
// isn't square). The grid draws them in those units.
function paintFor(image, t) {
  const k = 2 / Math.min(image.width(), image.height())
  const toBall = Skia.Matrix([k, 0, (-image.width() * k) / 2, 0, k, (-image.height() * k) / 2, 0, 0, 1])
  const cover = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.Linear, toBall)
  return paintCorners(t.shape).map((corner) => {
    const paint = Skia.Paint()
    paint.setAntiAlias(true)
    paint.setShader(glassBallEffect ? glassBallEffect.makeShaderWithChildren(glassBallUniforms(t, 1, corner), [cover]) : cover)
    return paint
  })
}

export default function useCoverPaints(tuning, first, onFirst) {
  const paints = useSharedValue({ shape: 'circle', list: [] }) // and the Shape they were built for
  const images = useRef([])
  const built = useRef([])
  const glass = useRef(tuning.get()) // the settings the paints were built with
  const timer = useRef(null)

  const publish = () => {
    clearTimeout(timer.current)
    timer.current = null
    paints.set({ shape: glass.current.shape, list: Array.from({ length: COVERS.length }, (_, album) => built.current[album] ?? null) })
  }

  useEffect(() => {
    let stopped = false
    const waiting = new Set(first)
    const order = [...first, ...COVERS.map((_, album) => album).filter((album) => !waiting.has(album))]
    let next = 0
    const done = (album) => {
      if (waiting.delete(album) && waiting.size === 0) {
        publish()
        onFirst()
      } else if (!timer.current) timer.current = setTimeout(publish, PUBLISH_MS)
    }
    const worker = async () => {
      while (!stopped && next < order.length) {
        const album = order[next++]
        const source = sourceOf(album)
        const image = source == null ? null : await loadData(source, (data) => Skia.Image.MakeImageFromEncoded(data), () => {})
        if (stopped) return
        if (image) {
          images.current[album] = image
          loaded[album] = image
          built.current[album] = paintFor(image, glass.current)
        }
        done(album)
      }
    }
    for (let i = 0; i < LOADERS; i++) worker()
    return () => {
      stopped = true
      clearTimeout(timer.current)
    }
  }, [])

  // a Glass slider moved, or the Shape choice: rebuild every paint with the new settings. Checked
  // against what the paints were built with, so a change made before the first reading (a dev
  // link at launch) still counts.
  const rebuild = (t) => {
    if (LOOK.every((key) => glass.current[key] === t[key])) return
    glass.current = t
    built.current = images.current.map((image) => (image ? paintFor(image, t) : null))
    publish()
  }
  useAnimatedReaction(
    () => {
      const t = tuning.get()
      return [t.ior, t.aberration, t.fresnel, t.glint, t.depth, t.shape]
    },
    (v, prev) => {
      if (prev === null || v.some((x, i) => x !== prev[i])) scheduleOnRN(rebuild, tuning.get())
    },
  )

  return paints
}
