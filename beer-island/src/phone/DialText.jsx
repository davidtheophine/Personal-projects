import { memo } from 'react'
import { Platform, StyleSheet } from 'react-native'
import Svg, { Text as SvgText } from 'react-native-svg'
import { CIRCLE, DIAL } from './islandGeometry'
import { fitSize, lineBaseline } from './dialFit'

// The distance on the circle island's dial: one level line centred at its foot (David,
// 2026-12-10: "straight and not curved to the dial"), in the band between the bottle's sweep and
// the tick ring, so the bottle never covers it. It doesn't turn with the compass: it's the bar's,
// not the earth's. SVG, so the baseline lands exactly where DIAL puts it. Stage coordinates: it
// sits at the circle's place.

// iOS draws SVG text in the system font by default (SF); a browser's default is a serif
const FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif' : undefined

const D = CIRCLE.d
const C = D / 2

function DialText({ text }) {
  if (!text) return null
  const st = DIAL.distance
  const size = fitSize(text, st)
  return (
    <Svg width={D} height={D} style={styles.dial} pointerEvents="none">
      <SvgText x={C} y={C + lineBaseline(size)} fill={st.ink} fontFamily={FONT} fontSize={size} fontWeight={st.weight} textAnchor="middle">
        {text}
      </SvgText>
    </Svg>
  )
}

export default memo(DialText)

const styles = StyleSheet.create({
  dial: { position: 'absolute', left: CIRCLE.cx - C, top: CIRCLE.top },
})
