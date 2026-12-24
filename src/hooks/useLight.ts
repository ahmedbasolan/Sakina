import { useLayoutEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useReduceMotion } from './useReduceMotion';

/**
 * Opacities that cross over as something lights up or goes dark: `light` for
 * what shows when lit, `dark` for what shows when not. Settled, both are plain
 * numbers. Under Reduce Motion they change at once.
 */
export function useLight(lit: boolean, duration: number) {
  const reduceMotion = useReduceMotion();
  const target = lit ? 1 : 0;
  const value = useRef(new Animated.Value(target)).current;
  const [settled, setSettled] = useState(target);

  useLayoutEffect(() => {
    if (reduceMotion || target === settled) {
      value.setValue(target); // a fade stopped halfway must not be where the next one starts
      setSettled(target);
      return undefined;
    }
    const fade = Animated.timing(value, { toValue: target, duration, useNativeDriver: true });
    fade.start(({ finished }) => {
      if (finished) setSettled(target);
    });
    return () => fade.stop();
    // `settled` only changes when a fade ends, which must not start another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, reduceMotion, duration, value]);

  if (reduceMotion || target === settled) return { light: target, dark: 1 - target };
  return { light: value, dark: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) };
}
