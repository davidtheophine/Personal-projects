// The bar's name and how far it is. Nothing else.
//
// Deliberately bare: the bottle is the interface, and a tap hint or an eyebrow label just
// competes with it. The only other thing that ever appears is a warning, and only when the
// compass genuinely can't do its job.
import { StyleSheet, Text, View } from 'react-native'
import { formatDistance, walkMinutes } from '../lib/geo.js'

export default function CompassHUD({ target, headingStatus, accuracy, topInset }) {
  const noHeading = headingStatus === 'unavailable'
  // expo-location grades calibration 0-3; below 2 the needle is worth a caveat
  const poorCompass = typeof accuracy === 'number' && accuracy < 2

  return (
    <View style={[styles.wrap, { paddingTop: topInset + 14 }]} pointerEvents="none">
      <View style={styles.top}>
        <Text style={styles.name} numberOfLines={1}>
          {target ? target.name : 'Looking around…'}
        </Text>
        {target ? (
          <Text style={styles.meta}>
            {formatDistance(target.metres)} · {walkMinutes(target.metres)} min walk
          </Text>
        ) : null}
      </View>

      <View style={styles.bottom}>
        {noHeading ? (
          <Text style={styles.warn}>No compass on this device — the bottle can't point.</Text>
        ) : poorCompass ? (
          <Text style={styles.warn}>Compass needs calibrating — wave the phone in a figure of eight.</Text>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  top: { alignItems: 'center', paddingHorizontal: 28 },
  name: { color: '#fdf7ea', fontSize: 27, fontWeight: '600', letterSpacing: -0.3 },
  meta: { color: 'rgba(253,247,234,0.55)', fontSize: 14, marginTop: 5 },
  bottom: { alignItems: 'center', paddingBottom: 34, paddingHorizontal: 32 },
  warn: { color: 'rgba(255,196,140,0.85)', fontSize: 13, textAlign: 'center' },
})
