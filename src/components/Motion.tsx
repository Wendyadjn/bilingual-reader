import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, PanResponder, StyleSheet, View } from 'react-native';
import { startsBackSwipe, completesBackSwipe } from '../reader/gesture';

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => listener.remove();
  }, []);
  return reduced;
}

export function FadeIn({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: 1, duration: reduced ? 0 : 220, easing: Easing.out(Easing.quad), useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [opacity, reduced]);
  return <Animated.View style={{ flex: 1, opacity }}>{children}</Animated.View>;
}

export function LoadingOverlay({ active, color, surface, label }: { active: boolean; color: string; surface: string; label: string }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, { toValue: active ? 1 : 0, duration: reduced ? 0 : 180, delay: active ? 250 : 0, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [active, opacity, reduced]);
  return <Animated.View pointerEvents="none" accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'} style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', opacity }]}>
    <View style={{ backgroundColor: surface, padding: 22, borderRadius: 20 }}><ActivityIndicator accessibilityLabel={label} color={color} /></View>
  </Animated.View>;
}

export function SwipeBack({ children, onBack, disabled = false }: { children: ReactNode; onBack: () => void; disabled?: boolean }) {
  const reduced = useReducedMotion();
  const offset = useRef(new Animated.Value(0)).current;
  const latest = useRef({ onBack, disabled, reduced });
  latest.current = { onBack, disabled, reduced };
  const reset = () => Animated.spring(offset, { toValue: 0, damping: 24, stiffness: 220, mass: 1, useNativeDriver: true }).start();
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, gesture) => !latest.current.disabled && startsBackSwipe(gesture.x0, gesture.dx, gesture.dy),
    onPanResponderMove: (_, gesture) => offset.setValue(latest.current.reduced ? 0 : Math.max(0, Math.min(gesture.dx, 160))),
    onPanResponderRelease: (_, gesture) => {
      reset();
      if (completesBackSwipe(gesture.dx, gesture.dy, gesture.vx)) latest.current.onBack();
    },
    onPanResponderTerminate: reset,
  })).current;
  return <Animated.View {...pan.panHandlers} style={{ flex: 1, transform: [{ translateX: offset }] }}>{children}</Animated.View>;
}
