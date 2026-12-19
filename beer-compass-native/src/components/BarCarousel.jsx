// The cards you swipe through once you're inside the beer.
//
// Built on a snapping ScrollView rather than a hand-rolled pan: momentum, fling velocity,
// rubber-banding and snap-to-nearest all come for free and all of them are things a
// hand-rolled deck gets subtly wrong.
import { useEffect, useRef } from 'react'
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'
import * as Haptics from 'expo-haptics'
import { formatDistance, walkMinutes } from '../lib/geo.js'

const { width: SCREEN_W } = Dimensions.get('window')
const CARD_W = Math.min(286, SCREEN_W * 0.74)
const GAP = 14
const INTERVAL = CARD_W + GAP
const SIDE = (SCREEN_W - CARD_W) / 2

function Card({ bar, index, scrollX, onPick, isTarget }) {
  const style = useAnimatedStyle(() => {
    const d = scrollX.value - index * INTERVAL
    return {
      transform: [
        { scale: interpolate(d, [-INTERVAL, 0, INTERVAL], [0.9, 1, 0.9], 'clamp') },
        { translateY: interpolate(Math.abs(d), [0, INTERVAL], [0, 14], 'clamp') },
      ],
      opacity: interpolate(Math.abs(d), [0, INTERVAL], [1, 0.45], 'clamp'),
    }
  })

  const tags = [bar.kind === 'pub' ? 'Pub' : bar.kind === 'biergarten' ? 'Biergarten' : 'Bar']
  if (bar.patio) tags.push('Patio')
  if (bar.cuisine) tags.push(bar.cuisine.split(';')[0].replace(/_/g, ' '))

  return (
    <Animated.View style={[styles.cardWrap, style]}>
      <Pressable style={styles.card} onPress={() => onPick(bar)}>
        <Text style={styles.distance}>{formatDistance(bar.metres)}</Text>
        <Text style={styles.name} numberOfLines={2}>
          {bar.name}
        </Text>
        <Text style={styles.tags} numberOfLines={1}>
          {tags.join(' · ')}
        </Text>
        <View style={styles.footer}>
          <Text style={styles.walk}>{walkMinutes(bar.metres)} min walk</Text>
          <Text style={[styles.cta, isTarget && styles.ctaActive]}>
            {isTarget ? 'POINTING HERE' : 'POINT ME HERE'}
          </Text>
        </View>
      </Pressable>
    </Animated.View>
  )
}

export default function BarCarousel({ bars, targetId, onPick, bottomInset }) {
  const scrollX = useSharedValue(0)
  const ref = useRef(null)
  const startIndex = Math.max(0, bars.findIndex((b) => b.id === targetId))

  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.value = e.contentOffset.x
  })

  // A selection tick each time a different card centres — the detent you feel on an iOS
  // picker. One per change, never per frame.
  useAnimatedReaction(
    () => Math.round(scrollX.value / INTERVAL),
    (now, before) => {
      if (before !== null && now !== before) runOnJS(Haptics.selectionAsync)()
    },
  )

  // Open on whichever bar the bottle is already pointing at.
  useEffect(() => {
    if (startIndex > 0) {
      ref.current?.scrollTo({ x: startIndex * INTERVAL, animated: false })
      scrollX.value = startIndex * INTERVAL
    }
  }, [startIndex, scrollX])

  return (
    <View style={[styles.wrap, { paddingBottom: bottomInset + 22 }]}>
      <Text style={styles.heading}>{bars.length} places to drink near you</Text>
      <Animated.ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={INTERVAL}
        decelerationRate="fast"
        disableIntervalMomentum
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: SIDE }}
      >
        {bars.map((bar, i) => (
          <Card
            key={bar.id}
            bar={bar}
            index={i}
            scrollX={scrollX}
            onPick={onPick}
            isTarget={bar.id === targetId}
          />
        ))}
      </Animated.ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  heading: {
    color: 'rgba(255,245,225,0.72)',
    fontSize: 12,
    letterSpacing: 1.6,
    fontWeight: '600',
    textTransform: 'uppercase',
    textAlign: 'center',
    marginBottom: 14,
  },
  cardWrap: { width: CARD_W, marginRight: GAP },
  card: {
    backgroundColor: 'rgba(28,14,4,0.62)',
    borderColor: 'rgba(255,214,140,0.28)',
    borderWidth: 1,
    borderRadius: 22,
    padding: 18,
    minHeight: 168,
    justifyContent: 'space-between',
  },
  distance: {
    color: '#f0ce78',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  name: { color: '#fffaf0', fontSize: 21, fontWeight: '600', marginTop: 8, letterSpacing: -0.2 },
  tags: { color: 'rgba(255,250,240,0.55)', fontSize: 13, marginTop: 6 },
  footer: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  walk: { color: 'rgba(255,250,240,0.5)', fontSize: 12 },
  cta: { color: 'rgba(240,206,120,0.7)', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  ctaActive: { color: '#7ee0a8' },
})
