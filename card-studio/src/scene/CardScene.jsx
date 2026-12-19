import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette, SMAA } from '@react-three/postprocessing'
import { easing } from 'maath'
import * as THREE from 'three'
import MetalCard from '../card/MetalCard.jsx'
import { CARD, MOTION, POST } from '../card/cardConfig'
import { useDeviceTilt } from '../tilt/useDeviceTilt.js'
import { PermissionButton } from '../ui/PermissionButton.jsx'

function TiltDamper({ tilt, target, smooth }) {
  useFrame((_, dt) => {
    easing.damp(tilt.current, 'x', target.current.x, smooth, dt)
    easing.damp(tilt.current, 'y', target.current.y, smooth, dt)
  })
  return null
}

// Sweep the image-based lighting from tilt so reflections move across the card,
// with a slow idle drift so it stays alive with no input.
function EnvRotator({ tilt, amount, idle, idleSpeed }) {
  useFrame((state) => {
    const t = state.clock.elapsedTime
    state.scene.environmentRotation.set(
      -tilt.current.y * amount + Math.sin(t * idleSpeed) * idle,
      tilt.current.x * amount + Math.cos(t * idleSpeed * 0.8) * idle * 1.2,
      0,
    )
  })
  return null
}

function FitCamera({ w, h, margin = 1.3 }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const aspect = size.width / size.height
    const fov = (camera.fov * Math.PI) / 180
    const fitH = (h * margin * 0.5) / Math.tan(fov / 2)
    const fitW = (w * margin * 0.5) / Math.tan(fov / 2) / aspect
    camera.position.set(0, 0, Math.max(fitH, fitW))
    camera.updateProjectionMatrix()
  }, [camera, size, w, h, margin])
  return null
}

function GradientBackdrop() {
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const ctx = c.getContext('2d')
    const g = ctx.createRadialGradient(256, 180, 30, 256, 300, 420)
    g.addColorStop(0, '#fdfdff')
    g.addColorStop(0.55, '#eef0f6')
    g.addColorStop(1, '#dfe3ec')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 512)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  return (
    <mesh position={[0, 0, -10]} scale={[46, 30, 1]}>
      <planeGeometry />
      <meshBasicMaterial map={texture} toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

// Studio softbox rig (no external HDRI): a warm key + soft fill + streak bars
// that give glossy/holo finishes something to reflect.
function StudioEnv() {
  return (
    <Environment resolution={512}>
      <Lightformer form="rect" intensity={2.2} color="#fff4e6" scale={[12, 6, 1]} position={[0, 5.5, 3]} rotation={[-Math.PI / 2.5, 0, 0]} />
      <Lightformer form="rect" intensity={1.5} color="#eef1f7" scale={[16, 11, 1]} position={[0, 1, 7]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2.4} color="#eaf1ff" scale={[0.5, 13, 1]} position={[-4.5, 1, 3.5]} rotation={[0, Math.PI / 7, 0]} />
      <Lightformer form="rect" intensity={2} color="#ffd7a0" scale={[0.4, 13, 1]} position={[4, 2, 3.5]} rotation={[0, -Math.PI / 7, 0]} />
      <Lightformer form="ring" intensity={1.6} color="#ff9d4d" scale={[3, 3, 1]} position={[5.5, 3.5, -1]} />
    </Environment>
  )
}

/**
 * A self-contained interactive 3D card. Pass the composited `frontTexture` /
 * `backTexture` (THREE.Texture) and a `finish`. Tilts toward the cursor and
 * flips to the back on click. `flipped` / `onFlipChange` are optional — omit
 * them to let the scene manage flip internally.
 */
export default function CardScene({
  frontTexture = null,
  backTexture = null,
  finish = 'matte',
  interactive = true,
  flipped: flippedProp,
  onFlipChange,
  className,
  style,
}) {
  const [flippedState, setFlippedState] = useState(false)
  const flipped = flippedProp ?? flippedState
  const toggleFlip = () => {
    if (onFlipChange) onFlipChange(!flipped)
    if (flippedProp === undefined) setFlippedState((f) => !f)
  }

  const { tilt, target } = useDeviceTilt({ strength: MOTION.tiltStrength })

  return (
    <div className={className} style={{ position: 'relative', width: '100%', height: '100%', ...style }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 7], fov: 30 }}
        gl={{
          alpha: true,
          antialias: true,
          toneMapping: THREE.NeutralToneMapping,
          toneMappingExposure: 1.05,
        }}
        style={{ position: 'absolute', inset: 0, display: 'block' }}
      >
        <FitCamera w={CARD.width} h={CARD.height} />
        <TiltDamper tilt={tilt} target={target} smooth={MOTION.smooth} />
        <EnvRotator tilt={tilt} amount={MOTION.sweep} idle={MOTION.idle} idleSpeed={MOTION.idleSpeed} />
        <GradientBackdrop />
        <StudioEnv />
        <MetalCard
          tilt={tilt}
          flipped={flipped}
          frontTexture={frontTexture}
          backTexture={backTexture}
          finish={finish}
          parallax={MOTION.parallax}
          flipDamp={MOTION.flip}
        />
        {interactive && (
          <mesh
            onPointerMove={(e) => {
              if (!e.uv) return
              target.current.x = (e.uv.x * 2 - 1) * MOTION.tiltStrength
              target.current.y = (1 - e.uv.y * 2) * MOTION.tiltStrength
            }}
            onPointerOut={() => {
              target.current.x = 0
              target.current.y = 0
            }}
            onClick={toggleFlip}
          >
            <planeGeometry args={[CARD.width * 1.08, CARD.height * 1.08]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
        )}
        {POST.postFX && (
          <EffectComposer>
            <Bloom intensity={POST.bloom} luminanceThreshold={0.9} luminanceSmoothing={0.2} mipmapBlur />
            <Vignette eskil={false} offset={0.3} darkness={POST.vignette} />
            <SMAA />
          </EffectComposer>
        )}
      </Canvas>
      {interactive && <PermissionButton />}
    </div>
  )
}
