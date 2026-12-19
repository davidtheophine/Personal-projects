import { Canvas } from '@react-three/fiber'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import PaperSheet from './pamphlet/PaperSheet.jsx'
import Hint from './ui/Hint.jsx'
import { PANEL_H, SHEET } from './guideConfig.js'

const query = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')
const BARE = query.has('bare') // hide the hint for clean captures

const midX = (SHEET.panels * SHEET.panelW) / 2

export default function App() {
  return (
    <>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [midX, 1.6, 12], fov: 34, near: 0.1, far: 160 }}
        gl={{ antialias: true, alpha: true }}
        style={{ position: 'fixed', inset: 0, display: 'block' }}
      >
        <ambientLight intensity={0.34} />
        {/* key light: upper-left-front — draws the soft crease self-shadows */}
        <directionalLight
          position={[-4, 9, 8]}
          intensity={1.7}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
          shadow-camera-near={1}
          shadow-camera-far={50}
          shadow-camera-left={-16}
          shadow-camera-right={16}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
        />
        {/* soft studio fill for the paper's diffuse + a faint sheen (no HDRI) */}
        <Environment resolution={256}>
          <Lightformer form="rect" intensity={1.3} color="#fff6e8" scale={[14, 12, 1]} position={[0, 7, 6]} rotation={[-Math.PI / 2.3, 0, 0]} />
          <Lightformer form="rect" intensity={0.7} color="#eef3ff" scale={[14, 12, 1]} position={[-8, 2, 6]} />
          <Lightformer form="rect" intensity={0.5} color="#ffffff" scale={[14, 12, 1]} position={[8, 1, 5]} />
        </Environment>

        <PaperSheet />

        <ContactShadows
          position={[midX, -PANEL_H / 2 - 0.03, 0]}
          scale={[28, 16]}
          blur={2.6}
          far={6}
          opacity={0.4}
          color="#3a3020"
          resolution={1024}
        />
      </Canvas>
      {!BARE && <Hint />}
    </>
  )
}
