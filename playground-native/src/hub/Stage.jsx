import { StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import Animated, { LayoutAnimationConfig, useAnimatedStyle } from 'react-native-reanimated'

import { coverFor } from './covers'
import { ErrorBoundary, Failed } from './ErrorBoundary'

// The full-window layer a prototype lives in while it's open. Only its
// transform animates (translate + scale between its card and the screen), so
// the prototype itself always lays out at full size: Sand Drawing sizes its
// GL buffer at the first layout and Letter Shelf memoises its hit areas.
//
// The prototype is never reparented or re-ordered once mounted: expo-gl
// destroys its context when its view leaves its superview. So the children
// are always [prototype, cover], and the cover only changes opacity.
//
// The clip is on only while the stage is scaled (a rounded mask over live
// GL/Skia content costs a compositing pass every frame), and its radius is
// constant in the stage's own coordinates, so the scaled corner always
// equals the card's.
export function Stage({ proto, Component, mounted, clip, interactive, layout, pose, cover, alpha }) {
  const stageStyle = useAnimatedStyle(() => ({
    opacity: alpha.get(),
    transform: [{ translateX: pose.x.get() }, { translateY: pose.y.get() }, { scale: pose.s.get() }],
  }))
  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.get() }))
  const source = coverFor(proto.id)

  return (
    <Animated.View
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: proto.background },
        clip && {
          borderRadius: layout.screenRadius,
          borderCurve: 'continuous',
          overflow: 'hidden',
        },
        stageStyle,
      ]}
    >
      {mounted ? (
        <LayoutAnimationConfig skipExiting>
          <ErrorBoundary name={proto.title} background={proto.background}>
            {Component && !Component.missing ? (
              <Component />
            ) : (
              <Failed
                name={proto.title}
                background={proto.background}
                error={Component?.error ?? new Error('Not imported yet. Run npm run import.')}
              />
            )}
          </ErrorBoundary>
        </LayoutAnimationConfig>
      ) : null}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, coverStyle]}>
        {source ? (
          <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: proto.background }]} />
        )}
      </Animated.View>
    </Animated.View>
  )
}
