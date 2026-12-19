import { Environment, Lightformer } from '@react-three/drei'

// Softbox rig, no HDRI file. Kept gentle: the art is flat and unlit, so this
// exists for any future material that needs an environment (the 3D-figure upgrade).
export default function StudioEnv() {
  return (
    <Environment resolution={256}>
      <Lightformer form="rect" intensity={3.2} color="#fff6e8" scale={[14, 7, 1]} position={[0, 6, 4]} rotation={[-Math.PI / 2.6, 0, 0]} />
      <Lightformer form="rect" intensity={1.6} color="#e6e0d4" scale={[18, 12, 1]} position={[0, 0, 8]} />
      <Lightformer form="rect" intensity={1.1} color="#cfc6b6" scale={[16, 16, 1]} position={[0, 0, -8]} />
    </Environment>
  )
}
