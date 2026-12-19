// Web-side texture loading. The native app does the same job through expo-asset — see
// beer-compass-native/src/assets.js. This is the one place the two platforms diverge.
import { useMemo } from 'react'
import * as THREE from 'three'
import cerveza from '@assets/label-cerveza.png'
import lager from '@assets/label-lager.png'
import abbey from '@assets/label-abbey.png'
import stout from '@assets/label-stout.png'
import neck from '@assets/neckband.png'

function load(url) {
  const tex = new THREE.TextureLoader().load(url)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

export function useBottleTextures() {
  return useMemo(
    () => ({
      cerveza: load(cerveza),
      lager: load(lager),
      abbey: load(abbey),
      stout: load(stout),
      neck: load(neck),
    }),
    [],
  )
}
