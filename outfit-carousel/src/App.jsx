import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { A11Y, CAMERA, MOTION, RAILS, springFor } from './config.js'
import { CATALOG, money } from './catalog.js'
import { createRailController } from './rails/railController.js'
import { createSpring, stepSpring, setTarget, setTimeScale } from './motion/spring.js'
import Rail from './rails/Rail.jsx'
import Figure from './stage/Figure.jsx'
import StudioEnv from './stage/StudioEnv.jsx'
import BottomBar from './ui/BottomBar.jsx'
import { useOutfit } from './state/useOutfit.js'

const query = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')
const BARE = query.has('bare')
const SLOW = query.has('slow')

setTimeScale(SLOW ? MOTION.slowScale : 1)

function FitCamera() {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / size.height
    const fov = (camera.fov * Math.PI) / 180
    const fitH = (CAMERA.frameHeight * CAMERA.margin * 0.5) / Math.tan(fov / 2)
    const fitW = (CAMERA.frameWidth * CAMERA.margin * 0.5) / Math.tan(fov / 2) / aspect
    const z = Math.max(fitH, fitW)
    camera.position.set(0, 0, z)
    camera.updateProjectionMatrix()
    // Calibrate world<->pixel so drag hysteresis is resolution-independent.
    const visibleH = 2 * Math.tan(fov / 2) * z
    MOTION.worldPerPx = visibleH / size.height
  }, [camera, size])
  return null
}

// Pointer position moves the CAMERA, not the figure: the 3D rails parallax
// against the flat figure, and that parallax is what sells the depth.
function CameraRig({ pointer }) {
  const ox = useRef(createSpring({ value: 0, ...springFor('camera') }))
  const oy = useRef(createSpring({ value: 0, ...springFor('camera') }))
  useFrame((state, dt) => {
    if (A11Y.reduced) return
    setTarget(ox.current, pointer.current.x * MOTION.parallax)
    setTarget(oy.current, pointer.current.y * MOTION.parallax)
    stepSpring(ox.current, dt)
    stepSpring(oy.current, dt)
    state.camera.position.x = ox.current.value
    state.camera.position.y = oy.current.value
    state.camera.lookAt(0, 0, 0)
  })
  return null
}

// One invisible surface carries every gesture. Hover targeting folds the
// pointer angle into [0,PI) and picks the nearest axis, so there are no
// overlapping per-rail hitboxes colliding at the centre.
function InteractionSurface({ controller, pointer, onActive }) {
  const active = useRef(-1)
  useFrame((_, dt) => {
    controller.step(dt, performance.now())
    if (controller.active !== active.current) {
      active.current = controller.active
      onActive(controller.active)
    }
  })

  useEffect(() => {
    const onWheel = (e) => {
      if (controller.active < 0) return
      e.preventDefault()
      const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      controller.wheel(d, performance.now())
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [controller])

  return (
    <mesh
      position={[0, 0, 0.3]}
      onPointerMove={(e) => {
        pointer.current.x = (e.point.x / (CAMERA.frameWidth * 0.5)) * (A11Y.reduced ? 0 : 1)
        pointer.current.y = (e.point.y / (CAMERA.frameHeight * 0.5)) * (A11Y.reduced ? 0 : 1)
        controller.hoverAt(e.point.x, e.point.y)
        controller.dragMove(e.point.x, e.point.y, performance.now())
      }}
      onPointerDown={(e) => {
        e.target?.setPointerCapture?.(e.pointerId)
        controller.dragStart(e.point.x, e.point.y, performance.now())
      }}
      onPointerUp={() => controller.dragEnd()}
      onPointerLeave={() => {
        controller.dragEnd()
        controller.clearHover()
        pointer.current.x = 0
        pointer.current.y = 0
      }}
    >
      <planeGeometry args={[60, 40]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  )
}

function Backdrop() {
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(256, 200, 20, 256, 300, 420)
    g.addColorStop(0, '#f7f4ed')
    g.addColorStop(0.6, '#efeae2')
    g.addColorStop(1, '#e2dbd0')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 512)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <mesh position={[0, 0, -8]} scale={[52, 34, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={tex} toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

export default function App() {
  const { worn, total, indices, select } = useOutfit()
  const [activeRail, setActiveRail] = useState(-1)
  const [bought, setBought] = useState(false)
  const pointer = useRef({ x: 0, y: 0 })

  const counts = useMemo(
    () => Object.fromEntries(RAILS.map((r) => [r.id, CATALOG[r.id].length])),
    [],
  )
  const controller = useMemo(() => createRailController(counts, select), [counts, select])

  const readout = useMemo(() => {
    if (activeRail < 0) return ''
    const rail = RAILS[activeRail]
    const item = worn[rail.id]
    if (!item) return ''
    const n = String(indices[rail.id] + 1).padStart(2, '0')
    const of = String(counts[rail.id]).padStart(2, '0')
    return `${rail.label.toUpperCase()}  ${n}/${of}   ${item.name}   ${money(item.price)}`
  }, [activeRail, worn, indices, counts])

  useEffect(() => { setBought(false) }, [total])

  return (
    <>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 14], fov: CAMERA.fov }}
        gl={{ alpha: true, antialias: true }}
        style={{ position: 'fixed', inset: 0, display: 'block' }}
      >
        <FitCamera />
        <CameraRig pointer={pointer} />
        <Backdrop />
        <StudioEnv />
        <Figure worn={worn} />
        {RAILS.map((rail, i) => (
          <Rail
            key={rail.id}
            rail={rail}
            index={i}
            items={CATALOG[rail.id]}
            controller={controller}
          />
        ))}
        <InteractionSurface
          controller={controller}
          pointer={pointer}
          onActive={setActiveRail}
        />
      </Canvas>
      {!BARE && (
        <BottomBar
          total={total}
          readout={readout}
          bought={bought}
          onBuy={() => setBought(true)}
        />
      )}
    </>
  )
}
