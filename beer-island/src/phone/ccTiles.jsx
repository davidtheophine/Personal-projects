import { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Glyph from './Glyph'
import BeerGlyph from './BeerGlyph'
import { CIRCLE_GLYPH, CONNECTIVITY, FOCUS, MESSAGES_LAYOUT as MS, ON_COLOR, SLIDER, SIDE, TIMER_PILL, TOP } from './ccLayout'
import { MESSAGES } from './config'

// The Control Center's tile contents and its top strip, as plain views: no animation here
// (ControlCenter.jsx moves and materializes them).

export const WHITE = '#fff'
export const SECONDARY = 'rgba(255,255,255,0.5)'
export const DIM = 'rgba(255,255,255,0.36)'
export const BLUE = '#1C95FF'
export const GREEN = '#4CD06D'
export const ON_GLYPH = '#111113' // a glyph on a control's white "on" fill

// Text boxes: SF's cap centre sits at the middle of the line box, so a box of line height LH
// whose cap centre should land at y has top = y - LH / 2.
const lh = (size) => Math.round(size * 1.24)

// ---------------------------------------------------------------------------------------------
// 1×1 controls
// ---------------------------------------------------------------------------------------------
export const CircleContent = memo(function CircleContent({ id, on }) {
  const color = on ? ON_COLOR[id] ?? ON_GLYPH : WHITE
  if (id === 'beer') return <BeerGlyph size={CIRCLE_GLYPH.beer} color={color} />
  return <Glyph name={id} size={CIRCLE_GLYPH[id]} color={color} />
})

// ---------------------------------------------------------------------------------------------
// Connectivity: airplane, AirDrop, Wi-Fi, and a 2×2 of cellular / Bluetooth / hotspot / VPN
// ---------------------------------------------------------------------------------------------
function Disc({ left, top, size, color, children }) {
  return (
    <View style={[styles.center, { position: 'absolute', left, top, width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      {children}
    </View>
  )
}

export const ConnectivityContent = memo(function ConnectivityContent() {
  const C = CONNECTIVITY
  const mini = C.mini
  const mx = [C.x[1], C.x[1] + mini + C.miniGap]
  const my = [C.y[1], C.y[1] + mini + C.miniGap]
  return (
    <>
      <Disc left={C.x[0]} top={C.y[0]} size={C.big} color="rgba(255,255,255,0.2)">
        <Glyph name="airplane" size={C.glyph.airplane} />
      </Disc>
      <Disc left={C.x[1]} top={C.y[0]} size={C.big} color={BLUE}>
        <Glyph name="airdrop" size={C.glyph.airdrop} />
      </Disc>
      <Disc left={C.x[0]} top={C.y[1]} size={C.big} color={BLUE}>
        <Glyph name="wifi" size={C.glyph.wifi} />
      </Disc>
      <Disc left={mx[0]} top={my[0]} size={mini} color={GREEN}>
        <Glyph name="cellular" size={C.glyph.mini * 0.86} />
      </Disc>
      <Disc left={mx[1]} top={my[0]} size={mini} color={BLUE}>
        <Glyph name="bluetooth" size={C.glyph.mini} />
      </Disc>
      <Disc left={mx[0]} top={my[1]} size={mini} color="rgba(255,255,255,0.2)">
        <Glyph name="hotspotOff" size={C.glyph.mini * 1.04} />
      </Disc>
      <Disc left={mx[1]} top={my[1]} size={mini} color="rgba(255,255,255,0.2)">
        <Glyph name="network" size={C.glyph.mini * 1.12} />
      </Disc>
    </>
  )
})

// ---------------------------------------------------------------------------------------------
// Messages' audio player (as on his phone): no artwork, the speaker button, the title, and
// back 5 s / play / forward 5 s
// ---------------------------------------------------------------------------------------------
export const MessagesContent = memo(function MessagesContent({ width }) {
  const F = MS.textSize
  const L = lh(F)
  const capC = (baseline) => baseline - 0.3525 * F
  const a = MS.speaker
  return (
    <>
      <View style={[styles.artBox, { left: MS.art.left, top: MS.art.top, width: MS.art.size, height: MS.art.size, borderRadius: MS.art.radius }]} />
      <Disc left={a.cx - a.size / 2} top={a.cy - a.size / 2} size={a.size} color="rgba(255,255,255,0.13)">
        <Glyph name="speaker" size={a.glyph} />
      </Disc>
      <Text
        numberOfLines={1}
        ellipsizeMode="clip"
        style={[styles.npTitle, { left: MS.textLeft, top: capC(MS.titleBaseline) - L / 2, width: width - MS.textLeft - MS.textRight, fontSize: F, lineHeight: L }]}
      >
        {MESSAGES.title}
      </Text>
      {['goBack5', 'play', 'goForward5'].map((name, i) => {
        const g = name === 'play' ? MS.glyph.play : MS.glyph.skip
        return (
          <View key={name} style={[styles.center, { position: 'absolute', left: MS.controlsX[i] - g / 2, top: MS.controlsY - g / 2, width: g, height: g }]}>
            <Glyph name={name} size={g} />
          </View>
        )
      })}
    </>
  )
})

// ---------------------------------------------------------------------------------------------
// Volume and brightness: tall sliders, the fill rising from the bottom
// ---------------------------------------------------------------------------------------------
export const SliderContent = memo(function SliderContent({ id, width, height, radius }) {
  const level = SLIDER.level[id]
  const g = SLIDER.glyph[id]
  return (
    <>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: height * level, backgroundColor: SLIDER.fill[id] }} />
      </View>
      <View style={[styles.center, { position: 'absolute', left: width / 2 - g / 2, top: SLIDER.glyphCy - g / 2, width: g, height: g }]}>
        <Glyph name={id === 'volume' ? 'hifispeaker' : 'brightness'} size={g} color={SLIDER.color[id]} />
      </View>
    </>
  )
})

// ---------------------------------------------------------------------------------------------
// The wide pills: Focus (a moon in its own disc, the label, the up/down chevron) and Timer
// ---------------------------------------------------------------------------------------------
export const PillContent = memo(function PillContent({ id, height }) {
  const F = FOCUS.textSize
  const L = lh(F)
  if (id === 'timerPill') {
    const t = TIMER_PILL.glyph
    return (
      <>
        <View style={[styles.center, { position: 'absolute', left: t.cx - t.size / 2, top: height / 2 - t.size / 2, width: t.size, height: t.size }]}>
          <Glyph name="timer" size={t.size} />
        </View>
        <Text style={[styles.focus, { left: TIMER_PILL.textLeft, top: height / 2 - L / 2, fontSize: F, lineHeight: L }]}>Timer</Text>
      </>
    )
  }
  const m = FOCUS.moon
  return (
    <>
      <Disc left={m.cx - m.size / 2} top={height / 2 - m.size / 2} size={m.size} color="rgba(255,255,255,0.16)">
        <Glyph name="moon" size={m.glyph} />
      </Disc>
      <Text style={[styles.focus, { left: FOCUS.textLeft, top: height / 2 - L / 2, fontSize: F, lineHeight: L }]}>Focus</Text>
      <View style={[styles.center, { position: 'absolute', left: FOCUS.chevron.cx - FOCUS.chevron.size / 2, top: height / 2 - FOCUS.chevron.size / 2, width: FOCUS.chevron.size, height: FOCUS.chevron.size }]}>
        <Glyph name="chevronUpDown" size={FOCUS.chevron.size} color={SECONDARY} />
      </View>
    </>
  )
})

// ---------------------------------------------------------------------------------------------
// The top strip: +, power, the location-in-use crumb, and two rows of status
// ---------------------------------------------------------------------------------------------
function Bars({ left, cy }) {
  const b = TOP.bars
  const bottom = cy + b.below
  return b.heights.map((h, i) => (
    <View
      key={i}
      style={{
        position: 'absolute',
        left: left + i * (b.width + b.gap),
        top: bottom - h,
        width: b.width,
        height: h,
        borderRadius: b.width / 2.6,
        backgroundColor: i < b.lit ? WHITE : 'rgba(255,255,255,0.22)',
      }}
    />
  ))
}

function Battery({ right, cy }) {
  const b = TOP.battery
  const left = right - b.nub - 1 - b.width
  const inset = 2.1
  return (
    <>
      <View style={[styles.battery, { left, top: cy - b.height / 2, width: b.width, height: b.height, borderRadius: b.radius }]}>
        <View
          style={{
            position: 'absolute',
            left: inset - 1.2,
            top: inset - 1.2,
            height: b.height - inset * 2,
            width: (b.width - inset * 2) * b.level,
            borderRadius: b.radius - inset + 0.6,
            backgroundColor: WHITE,
          }}
        />
      </View>
      <View style={{ position: 'absolute', left: right - b.nub, top: cy - 2.1, width: b.nub, height: 4.2, borderTopRightRadius: 1.4, borderBottomRightRadius: 1.4, backgroundColor: 'rgba(255,255,255,0.42)' }} />
    </>
  )
}

export const TopStripContent = memo(function TopStripContent({ crumb, stageWidth }) {
  const F = TOP.textSize
  const L = lh(F)
  const r = TOP.row
  const c = TOP.crumb
  const CF = c.textSize
  const CL = lh(CF)
  const batteryLeft = TOP.right - TOP.battery.nub - 1 - TOP.battery.width
  const button = (b, name) => (
    <View style={[styles.center, styles.abs, styles.topDisc, { left: b.cx - b.disc / 2, top: b.cy - b.disc / 2, width: b.disc, height: b.disc, borderRadius: b.disc / 2 }]}>
      <Glyph name={name} size={b.size} />
    </View>
  )
  return (
    <>
      {button(TOP.plus, 'plus')}
      {button(TOP.power, 'power')}

      {/* the location-in-use crumb, centred as a group */}
      <View style={[styles.crumb, { top: c.cy - CL / 2, width: stageWidth, height: CL }]}>
        <View style={[styles.center, { width: c.circle, height: c.circle, borderRadius: c.circle / 2, backgroundColor: BLUE }]}>
          <Glyph name="location" size={c.glyph} />
        </View>
        <Text style={[styles.crumbText, { marginLeft: c.gap, fontSize: CF, lineHeight: CL }]}>{crumb}</Text>
        <View style={{ marginLeft: c.chevronGap, width: c.chevron * 0.6, height: c.chevron, justifyContent: 'center' }}>
          <Glyph name="chevronRight" size={c.chevron} color="rgba(255,255,255,0.32)" />
        </View>
      </View>

      {/* status: signal and Wi-Fi on the left; the alarm, the charge and the battery on the right */}
      <Bars left={TOP.left} cy={r} />
      <View style={[styles.center, styles.abs, { left: TOP.wifi.cx - TOP.wifi.size / 2, top: r - TOP.wifi.size / 2, width: TOP.wifi.size, height: TOP.wifi.size }]}>
        <Glyph name="wifi" size={TOP.wifi.size} />
      </View>
      <View style={[styles.center, styles.abs, { left: TOP.alarm.cx - TOP.alarm.size / 2, top: r - TOP.alarm.size / 2, width: TOP.alarm.size, height: TOP.alarm.size }]}>
        <Glyph name="alarm" size={TOP.alarm.size} />
      </View>
      <Text style={[styles.status, styles.right, { right: stageWidth - batteryLeft + TOP.battery.gap, width: 72, top: r - L / 2, fontSize: F, lineHeight: L }]} numberOfLines={1}>
        100%
      </Text>
      <Battery right={TOP.right} cy={r} />
    </>
  )
})

// The column of page glyphs down the right edge (the Favourites page is the current one).
export function SideItem({ item }) {
  return (
    <View style={[styles.center, { width: item.size + 6, height: item.size + 6 }]}>
      <Glyph name={item.id} size={item.size} color={item.on ? WHITE : DIM} />
    </View>
  )
}
export { SIDE }

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  artBox: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.1)' },
  npTitle: { position: 'absolute', color: WHITE, fontWeight: '600', letterSpacing: -0.15 },
  npSub: { position: 'absolute', color: SECONDARY, fontWeight: '400', letterSpacing: -0.15 },
  focus: { position: 'absolute', color: WHITE, fontWeight: '400', letterSpacing: -0.1 },
  crumb: { position: 'absolute', left: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  crumbText: { color: WHITE, fontWeight: '400', letterSpacing: -0.1 },
  status: { position: 'absolute', color: WHITE, fontWeight: '400', letterSpacing: -0.1 },
  right: { textAlign: 'right' },
  topDisc: { backgroundColor: 'rgba(255,255,255,0.13)' },
  battery: { position: 'absolute', borderWidth: 1.2, borderColor: 'rgba(255,255,255,0.42)' },
})
