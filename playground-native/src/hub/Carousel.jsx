import { useCallback, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Image } from 'expo-image'
import * as Haptics from 'expo-haptics'
import Animated, {
  cubicBezier,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import { COLORS, FONTS, MENU, TYPE } from './config'
import { coverFor } from './covers'
import { PROTOTYPES } from './registry'

// The home carousel: one card per prototype, the focused one centred and its
// neighbours peeking. Native paging (snapToInterval) does the momentum; the
// neighbour scale and caption fade run on the UI thread from the scroll.
// Tapping a neighbour brings it to the middle; tapping the middle one opens it.
export function Carousel({ layout, initialIndex, reduced, disabled, onOpen, onFocus }) {
  const ref = useAnimatedRef()
  const scrollX = useSharedValue(initialIndex * layout.interval)
  const focus = useRef(initialIndex)

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      scrollX.set(e.contentOffset.x)
    },
  })

  const settle = useCallback(
    (i) => {
      focus.current = i
      Haptics.selectionAsync()
      onFocus(i)
    },
    [onFocus],
  )

  // One selection tick per card change, like a picker detent.
  useAnimatedReaction(
    () => Math.min(PROTOTYPES.length - 1, Math.max(0, Math.round(scrollX.get() / layout.interval))),
    (i, prev) => {
      if (prev !== null && i !== prev) scheduleOnRN(settle, i)
    },
  )

  const press = useCallback(
    (i) => {
      if (disabled) return
      if (i !== focus.current) {
        ref.current?.scrollTo({ x: i * layout.interval, animated: true })
        return
      }
      const x = layout.cardLeft + i * layout.interval - scrollX.get()
      onOpen(i, { x, y: layout.cardTop, w: layout.cardW, h: layout.cardH })
    },
    [disabled, layout, onOpen, ref, scrollX],
  )

  return (
    <Animated.ScrollView
      ref={ref}
      horizontal
      style={[styles.scroller, { top: layout.cardTop }]}
      contentContainerStyle={{ paddingHorizontal: layout.cardLeft }}
      contentOffset={{ x: initialIndex * layout.interval, y: 0 }}
      snapToInterval={layout.interval}
      decelerationRate="fast"
      disableIntervalMomentum
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={onScroll}
      scrollEnabled={!disabled}
    >
      {PROTOTYPES.map((proto, index) => (
        <Card
          key={proto.id}
          proto={proto}
          index={index}
          last={index === PROTOTYPES.length - 1}
          layout={layout}
          scrollX={scrollX}
          reduced={reduced}
          onPress={press}
        />
      ))}
    </Animated.ScrollView>
  )
}

function Card({ proto, index, last, layout, scrollX, reduced, onPress }) {
  const [pressed, setPressed] = useState(false)
  const lift = useAnimatedStyle(() => {
    const d = reduced ? 0 : Math.min(Math.abs(scrollX.get() / layout.interval - index), 1)
    return { transform: [{ scale: 1 - (1 - MENU.neighbourScale) * d }] }
  })
  const caption = useAnimatedStyle(() => {
    const d = Math.min(Math.abs(scrollX.get() / layout.interval - index), 1)
    return { opacity: 1 - (1 - MENU.neighbourCaption) * d }
  })
  const source = coverFor(proto.id)

  return (
    <View style={{ width: layout.cardW, marginRight: last ? 0 : layout.gap }}>
      <Pressable
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onPress={() => onPress(index)}
        pressRetentionOffset={16}
        accessibilityRole="button"
        accessibilityLabel={`${proto.title}. ${proto.tagline}`}
        accessibilityHint="Opens the prototype"
      >
        <Animated.View style={lift}>
          <Animated.View style={[styles.press, pressed && styles.pressed]}>
            <View
              style={[
                styles.shot,
                {
                  width: layout.cardW,
                  height: layout.cardH,
                  borderRadius: layout.cardRadius,
                  backgroundColor: proto.background,
                },
              ]}
            >
              {source ? (
                <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
              ) : null}
            </View>
          </Animated.View>
        </Animated.View>
      </Pressable>
      <Animated.View style={[styles.caption, caption]}>
        <Text style={styles.title} numberOfLines={1}>
          {proto.title}
        </Text>
        <Text style={styles.tagline} numberOfLines={1}>
          {proto.tagline}
        </Text>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  scroller: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'visible' },
  press: {
    transform: [{ scale: 1 }],
    transitionProperty: 'transform',
    transitionDuration: MENU.pressMs,
    transitionTimingFunction: cubicBezier(0.23, 1, 0.32, 1),
  },
  pressed: { transform: [{ scale: MENU.pressScale }] },
  shot: {
    overflow: 'hidden',
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: COLORS.edge,
  },
  caption: { marginTop: MENU.gapBelowCard },
  title: {
    fontFamily: FONTS.text,
    fontSize: TYPE.title.size,
    lineHeight: TYPE.title.line,
    color: COLORS.ink,
  },
  tagline: {
    fontFamily: FONTS.text,
    fontSize: TYPE.tagline.size,
    lineHeight: TYPE.tagline.line,
    color: COLORS.muted,
    marginTop: 2,
  },
})
