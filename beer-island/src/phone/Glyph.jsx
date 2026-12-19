import { memo, useId } from 'react'
import { Platform, View } from 'react-native'
import Svg, { Defs, G, Mask, Path, Rect } from 'react-native-svg'
import { GLYPHS } from './glyphPaths'

// SF Symbols on iOS (expo-symbols), the vector copies in glyphPaths.js everywhere else. A glyph
// fits a size×size box like SymbolView's aspect-fit, so `size` is its longer side.
let SymbolView = null
if (Platform.OS === 'ios') {
  try {
    SymbolView = require('expo-symbols').SymbolView
  } catch {
    SymbolView = null
  }
}

// Dev links can force the vector copies on iOS too (?glyphs=svg), to check them.
const prefs = { sf: true }
export function setGlyphSource(src) {
  prefs.sf = src !== 'svg'
}

// Elements marked `cut` are carved out of the others (an SVG mask), for glyphs with grooves in a
// filled shape, like the network globe.
function VectorGlyph({ g, size, color }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const k = size / Math.max(g.w, g.h)
  const cuts = g.els.filter((e) => e.cut)
  const paint = (e, i) => (
    <Path
      key={i}
      d={e.d}
      fill={e.fill ? color : 'none'}
      fillRule={e.evenodd ? 'evenodd' : 'nonzero'}
      stroke={e.sw ? color : 'none'}
      strokeWidth={e.sw || 0}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={e.o ?? 1}
    />
  )
  return (
    <Svg width={g.w * k} height={g.h * k} viewBox={`0 0 ${g.w} ${g.h}`}>
      {cuts.length > 0 && (
        <Defs>
          <Mask id={`m${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width={g.w} height={g.h}>
            <Rect x="0" y="0" width={g.w} height={g.h} fill="#fff" />
            {cuts.map((e, i) => (
              <Path key={i} d={e.d} fill="none" stroke="#000" strokeWidth={e.sw || 1} strokeLinecap="round" strokeLinejoin="round" />
            ))}
          </Mask>
        </Defs>
      )}
      {cuts.length > 0 ? <G mask={`url(#m${id})`}>{g.els.filter((e) => !e.cut).map(paint)}</G> : g.els.map(paint)}
    </Svg>
  )
}

function Glyph({ name, size, color = '#fff', style }) {
  const g = GLYPHS[name]
  if (!g) return null
  const box = [{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]
  const vector = <VectorGlyph g={g} size={size} color={color} />
  if (SymbolView && prefs.sf && g.sf && !g.svgOnly) {
    return (
      <View style={box} pointerEvents="none">
        <SymbolView
          name={g.sf}
          size={size * (g.sfScale ?? 1)}
          type={g.type ?? 'monochrome'}
          weight={g.weight ?? 'regular'}
          tintColor={color}
          fallback={vector}
        />
      </View>
    )
  }
  return (
    <View style={box} pointerEvents="none">
      {vector}
    </View>
  )
}

export default memo(Glyph)
