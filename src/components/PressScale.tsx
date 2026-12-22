import React, { useRef } from 'react';
import { Animated, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';
import { useReduceMotion } from '../hooks/useReduceMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESSED_SCALE = 0.97;
const PRESS_MS = 120;

interface PressScaleProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** The main screens' one press response: a slight press-in, still under Reduce Motion. */
export function PressScale({ style, children, ...rest }: PressScaleProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const reduceMotion = useReduceMotion();
  const to = (toValue: number) => {
    if (reduceMotion) return;
    Animated.timing(scale, { toValue, duration: PRESS_MS, useNativeDriver: true }).start();
  };
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={() => to(PRESSED_SCALE)}
      onPressOut={() => to(1)}
      style={[style, !reduceMotion && { transform: [{ scale }] }]}
    >
      {children}
    </AnimatedPressable>
  );
}
