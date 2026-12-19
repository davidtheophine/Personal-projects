// The label: baked chrome, plus the bar's name rendered live on top of it.
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { BOTTLE, LABEL } from './config.js'
import { makeLabelGeometry } from './bottleGeometry.js'
import { designForBar, namePlacement } from './labelDesigns.js'
import { layoutName, makeCurvedTextGeometry } from './labelText.js'

export default function BarLabel({ bar, textures }) {
  const design = designForBar(bar)
  const texture = textures?.[design.id] ?? null

  const bandGeo = useMemo(
    () => makeLabelGeometry(LABEL.bottom * BOTTLE.height, LABEL.top * BOTTLE.height, LABEL.lift),
    [],
  )

  const name = bar?.name ?? ''

  const textGeo = useMemo(() => {
    if (!name) return null
    const place = namePlacement(design)
    const { lines, size } = layoutName(name, {
      maxWidth: place.maxWidth,
      maxLines: design.maxLines,
      size: design.size,
      minSize: design.minSize,
    })
    return makeCurvedTextGeometry(lines, {
      size,
      // sit the ink just off the glass so it can't z-fight with the band
      radius: place.radius + 0.005,
      centreY: place.centreY,
    })
  }, [name, design])

  // Geometry is rebuilt on every bar change, so the old one has to go back.
  useEffect(() => () => textGeo?.dispose(), [textGeo])

  // Unlit. Printed ink has no specular of its own, and leaving it to the scene lights means
  // the name dims and brightens as the needle swings — on a label that reads as a bug.
  const inkMaterial = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(design.ink),
        side: THREE.DoubleSide,
      }),
    [design.ink],
  )

  return (
    <group>
      {texture ? (
        <mesh geometry={bandGeo} renderOrder={1}>
          <meshStandardMaterial
            map={texture}
            transparent
            depthWrite={false}
            roughness={0.62}
            metalness={0}
            side={THREE.DoubleSide}
          />
        </mesh>
      ) : null}
      {textGeo ? <mesh geometry={textGeo} material={inkMaterial} renderOrder={2} /> : null}
    </group>
  )
}
