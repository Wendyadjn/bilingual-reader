import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, type PressableProps } from 'react-native';
import Animated, { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export const controlSpring = { stiffness: 600, damping: 42, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System };

export function TactilePressable({ style, onPressIn, onPressOut, ...props }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <AnimatedPressable {...props} onPressIn={event => {
    scale.value = withTiming(0.98, { duration: 80, reduceMotion: ReduceMotion.System }); onPressIn?.(event);
  }} onPressOut={event => { scale.value = withSpring(1, controlSpring); onPressOut?.(event); }}
    style={[style, motion]} />;
}

export function SegmentedControl<T extends string>({ options, value, onChange, surface, highlight, text, accent }: {
  options: readonly { value: T; label: string }[]; value: T; onChange: (value: T) => void;
  surface: string; highlight: string; text: string; accent: string;
}) {
  const [width, setWidth] = useState(0);
  const offset = useSharedValue(0);
  const itemWidth = Math.max(0, (width - 8) / options.length);
  useEffect(() => { offset.value = withSpring(Math.max(0, options.findIndex(option => option.value === value)) * itemWidth,
    { stiffness: 420, damping: 36, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System }); }, [value, itemWidth, options]);
  const indicator = useAnimatedStyle(() => ({ transform: [{ translateX: offset.value }] }));
  return <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ flexDirection: 'row', padding: 4, borderRadius: 14, backgroundColor: surface }}>
    {width > 0 ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 4, top: 4, bottom: 4, width: itemWidth, backgroundColor: highlight, borderRadius: 10 }, indicator]} /> : null}
    {options.map(option => <TactilePressable key={option.value} accessibilityRole="radio" accessibilityLabel={option.label} accessibilityState={{ checked: value === option.value }} onPress={() => onChange(option.value)} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: value === option.value ? accent : text, fontSize: 15 }}>{option.label}</Text>
    </TactilePressable>)}
  </View>;
}

export function ReadingChrome({ shown, edge, children }: { shown: boolean; edge: 'top' | 'bottom'; children: ReactNode }) {
  const progress = useSharedValue(shown ? 1 : 0);
  useEffect(() => { progress.value = withTiming(shown ? 1 : 0, { duration: 180, easing: Easing.bezier(0.22, 1, 0.36, 1), reduceMotion: ReduceMotion.System }); }, [shown]);
  const style = useAnimatedStyle(() => ({ opacity: progress.value, transform: [{ translateY: (1 - progress.value) * (edge === 'top' ? -12 : 12) }] }));
  return <Animated.View pointerEvents={shown ? 'auto' : 'none'} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'} style={[edge === 'top' ? styles.top : styles.bottom, style]}>{children}</Animated.View>;
}
const styles = StyleSheet.create({ top: { position: 'absolute', top: 0, left: 0, right: 0 }, bottom: { position: 'absolute', bottom: 0, left: 0, right: 0 } });

export function SheetBackground({ active, children }: { active: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  useEffect(() => { scale.value = withSpring(active ? 0.985 : 1, { stiffness: 360, damping: 36, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System }); }, [active]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>;
}

export function BookmarkFill({ active, color }: { active: boolean; color: string }) {
  const fill = useSharedValue(active ? 1 : 0);
  useEffect(() => { fill.value = withTiming(active ? 1 : 0, { duration: 160, reduceMotion: ReduceMotion.System }); }, [active]);
  const style = useAnimatedStyle(() => ({ opacity: fill.value, transform: [{ translateY: (1 - fill.value) * -3 }] }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: 22 }, style]} />;
}
