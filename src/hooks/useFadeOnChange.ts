import { useLayoutEffect, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useReduceMotion } from './useReduceMotion';

/**
 * Opacity for content that fades in whenever `key` changes, though not on first
 * show unless `from` names what was there before. Once settled it is the plain
 * number 1. Give the faded view a React `key` too: a native fade stopped halfway
 * can leave its view faint, and only a fresh view is sure to clear that.
 */
export function useFadeOnChange(
  key: string,
  duration: number,
  from = key,
): number | Animated.Value {
  const reduceMotion = useReduceMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [settled, setSettled] = useState(from);

  // Before paint, or the new content would flash at full strength first.
  useLayoutEffect(() => {
    if (reduceMotion) {
      setSettled(key);
      return undefined;
    }
    if (key === settled) return undefined;
    opacity.setValue(0);
    const fade = Animated.timing(opacity, { toValue: 1, duration, useNativeDriver: true });
    fade.start(({ finished }) => {
      if (finished) setSettled(key);
    });
    return () => fade.stop();
    // `settled` only changes when a fade ends, which must not start another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reduceMotion, duration, opacity]);

  return reduceMotion || key === settled ? 1 : opacity;
}
