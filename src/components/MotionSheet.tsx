import { SwipeBack } from './Motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { dismissesSheet } from '../reader/motion';

export function MotionSheet({ visible, onClose, onBack = onClose, disabled = false, header, children, style, handleColor }: {
  visible: boolean; onClose: () => void; onBack?: () => void; disabled?: boolean; header: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>; handleColor: string;
}) {
  const { height } = useWindowDimensions();
  const [present, setPresent] = useState(visible);
  const retained = useRef({ header, children });
  if (visible) retained.current = { header, children };
  const offset = useSharedValue(height);
  const sheetHeight = useSharedValue(height * 0.75);
  const entered = useRef(false);
  function exit() { entered.current = false; setPresent(false); }
  function enter() {
    entered.current = true;
    offset.value = withSpring(0, { stiffness: 360, damping: 36, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System });
  }
  useEffect(() => {
    if (visible) { setPresent(true); if (entered.current) enter(); }
    else if (present) offset.value = withTiming(height, { duration: 220, reduceMotion: ReduceMotion.System }, finished => { if (finished) scheduleOnRN(exit); });
  }, [visible]);
  const drag = Gesture.Pan().enabled(!disabled && visible).activeOffsetY([-8, 8]).failOffsetX([-20, 20])
    .onUpdate(event => { offset.value = event.translationY >= 0 ? event.translationY : -Math.min(18, Math.sqrt(-event.translationY) * 2); })
    .onEnd(event => {
      if (dismissesSheet(event.translationY, event.velocityY, sheetHeight.value)) scheduleOnRN(onClose);
      else offset.value = withSpring(0, { stiffness: 360, damping: 36, mass: 1, overshootClamping: true, reduceMotion: ReduceMotion.System });
    }).onFinalize((_, success) => {
      if (!success) offset.value = withSpring(0, { stiffness: 360, damping: 36, reduceMotion: ReduceMotion.System });
    });
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const dim = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, 1 - offset.value / sheetHeight.value)) * 0.32 }));
  return <Modal visible={present} transparent animationType="none" onShow={() => { if (visible) enter(); }} onRequestClose={() => { if (!disabled) onClose(); }}>
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SwipeBack onBack={onBack} disabled={disabled}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, dim]} />
      <Pressable accessibilityRole="button" accessibilityLabel="关闭菜单" disabled={disabled} onPress={onClose} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView behavior="padding" pointerEvents="box-none" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View accessibilityViewIsModal onAccessibilityEscape={() => { if (!disabled) onClose(); }} onLayout={event => { sheetHeight.value = event.nativeEvent.layout.height; }} style={[style, motion]}>
          <GestureDetector gesture={drag}><View collapsable={false}>
            <View style={{ paddingVertical: 12, alignItems: 'center' }}><View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: handleColor }} /></View>
            {retained.current.header}
          </View></GestureDetector>
          {retained.current.children}
        </Animated.View>
      </KeyboardAvoidingView>
      </SwipeBack>
    </GestureHandlerRootView>
  </Modal>;
}
