// Bundled assets. Loading an image into a three texture is the one thing that genuinely
// differs between this app and the web lab: Metro hands us an asset module which has to go
// through expo-asset to get a file:// URI, and expo-gl's patched texImage2D then accepts
// `{ localUri }` where a browser would want an HTMLImageElement.
//
// The lab's equivalent is beer-compass/src/useBottleTextures.js.
import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { Asset } from 'expo-asset'

const SOURCES = {
  cerveza: require('../assets/label-cerveza.png'),
  lager: require('../assets/label-lager.png'),
  abbey: require('../assets/label-abbey.png'),
  stout: require('../assets/label-stout.png'),
  neck: require('../assets/neckband.png'),
}

async function load(module) {
  const asset = Asset.fromModule(module)
  await asset.downloadAsync()
  const uri = asset.localUri || asset.uri
  if (!uri) throw new Error('no uri for asset')

  const tex = new THREE.Texture()
  // Not a DOM image: expo-gl unwraps this shape inside texImage2D.
  tex.image = { localUri: uri, width: asset.width ?? 1024, height: asset.height ?? 512 }
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.minFilter = THREE.LinearFilter
  tex.magFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  tex.needsUpdate = true
  return tex
}

/**
 * Every label design, loaded once. Each stays null until it's ready and stays null on
 * failure — BarLabel simply draws no band, so a texture problem never leaves a hole in the
 * bottle, and the bar's name still appears because that's geometry, not a texture.
 */
export function useBottleTextures() {
  const [textures, setTextures] = useState({})

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      for (const [key, module] of Object.entries(SOURCES)) {
        try {
          const tex = await load(module)
          if (cancelled) return
          setTextures((prev) => ({ ...prev, [key]: tex }))
        } catch (err) {
          console.warn(`[assets] ${key} texture failed:`, err?.message)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return textures
}
