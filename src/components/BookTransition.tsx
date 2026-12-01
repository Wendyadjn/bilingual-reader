import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ReduceMotion, type SharedValue, useAnimatedStyle, useReducedMotion, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { BookCover } from './BookCover';
import type { BookSummary } from '../types/book';

export type CoverRect = { x: number; y: number; width: number; height: number; small: boolean };
export type CoverAnchor = () => Promise<CoverRect | null>;
export type BookFlight = { book: BookSummary; rect: CoverRect; closing: boolean; width: number; height: number };

export function BookTransition({ flight, progress, onComplete }: { flight: BookFlight; progress: SharedValue<number>; onComplete: () => void }) {
  const reduced = useReducedMotion();
  const { rect, width, height } = flight;
  const scale = Math.max(width / rect.width, height / rect.height);
  useEffect(() => {
    const finish = (finished?: boolean) => { 'worklet'; if (finished) scheduleOnRN(onComplete); };
    progress.value = reduced ? withTiming(flight.closing ? 0 : 1, { duration: 100, reduceMotion: ReduceMotion.Never }, finish)
      : withSpring(flight.closing ? 0 : 1, { stiffness: 280, damping: 32, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System }, finish);
  }, []);
  const motion = useAnimatedStyle(() => ({
    opacity: reduced ? 1 - progress.value : Math.min(1, (1 - progress.value) / 0.22),
    transform: reduced ? [] : [
      { translateX: (width / 2 - rect.x - rect.width / 2) * progress.value },
      { translateY: (height / 2 - rect.y - rect.height / 2) * progress.value },
      { scale: 1 + (scale - 1) * progress.value },
    ],
  }));
  const dim = useAnimatedStyle(() => ({ opacity: Math.sin(progress.value * Math.PI) * 0.14 }));
  return <View pointerEvents="auto" accessibilityElementsHidden style={[StyleSheet.absoluteFill, { overflow: 'hidden', zIndex: 2 }]}>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, dim]} />
    <Animated.View style={[{ position: 'absolute', left: rect.x, top: rect.y, width: rect.width, height: rect.height }, motion]}><BookCover book={flight.book} small={rect.small} /></Animated.View>
  </View>;
}
