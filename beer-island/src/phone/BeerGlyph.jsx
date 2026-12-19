import { memo, useId } from 'react'
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg'

// The beer control's glyph, drawn in SF Symbols' language: a filled longneck with a crown cap,
// tilted 45° so it points up and to the right like the location arrow (a compass needle). The
// thin cut across it is the beer's surface, and it stays level however the bottle leans, the way
// a real one does. Same optical weight as the flashlight glyph next to it.
//
// The bottle is drawn upright around its centre (y down, 30 long), then turned by `tilt`.
const NECK = 1.9 // half-widths
const BODY = 5.1
const BOTTLE =
  `M${-NECK} -10.9Q${-NECK} -11.4 ${-NECK + 0.5} -11.4L${NECK - 0.5} -11.4Q${NECK} -11.4 ${NECK} -10.9` +
  `L${NECK} -5.6C${NECK} -3 ${BODY} -2.9 ${BODY} -0.4L${BODY} 12.6Q${BODY} 15 2.6 15L-2.6 15` +
  `Q${-BODY} 15 ${-BODY} 12.6L${-BODY} -0.4C${-BODY} -2.9 ${-NECK} -3 ${-NECK} -5.6Z`
// the crown cap: a touch wider than the neck, flared at the skirt, with a hairline gap above it
const CAP = 'M-2.3 -15L2.3 -15Q2.75 -15 2.8 -14.55L3 -12.6Q3.05 -12.2 2.65 -12.2L-2.65 -12.2Q-3.05 -12.2 -3 -12.6L-2.8 -14.55Q-2.75 -15 -2.3 -15Z'
const SURFACE_AT = 4 // the beer's surface passes this point of the bottle's axis
const SURFACE_GAP = 1.1

// The ink box at the designed 45° tilt: the cap's top corner and the heel's two rounded corners,
// turned (x' = (x - y)·cos45, y' = (x + y)·cos45), padded to a square around their centre.
const INK_45 = { x: -13.45, y: -12.65, size: 26.1 }

function BeerGlyph({ size = 28, color = '#fff', tilt = 45 }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const a = (tilt * Math.PI) / 180
  const surface = SURFACE_AT * Math.cos(a) // where the level cut crosses, in the turned frame
  const view = tilt === 45 ? `${INK_45.x} ${INK_45.y} ${INK_45.size} ${INK_45.size}` : '-15 -15 30 30'
  const shape = (
    <G transform={`rotate(${tilt})`}>
      <Path d={BOTTLE} fill={color} />
      <Path d={CAP} fill={color} />
    </G>
  )
  return (
    <Svg width={size} height={size} viewBox={view}>
      <Defs>
        <ClipPath id={`${id}a`}>
          <Rect x={-20} y={-20} width={40} height={20 + surface - SURFACE_GAP / 2} />
        </ClipPath>
        <ClipPath id={`${id}b`}>
          <Rect x={-20} y={surface + SURFACE_GAP / 2} width={40} height={40} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id}a)`}>{shape}</G>
      <G clipPath={`url(#${id}b)`}>{shape}</G>
    </Svg>
  )
}

export default memo(BeerGlyph)
