import React from 'react';
import { Colors } from '../theme/DesignSystem';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { TwinklingStar } from './TwinklingStar';

const STARS = [
  { x: '4%', y: '3%', size: 2.5, delay: 0 },
  { x: '93%', y: '5%', size: 2, delay: 500 },
  { x: '52%', y: '2%', size: 1.5, delay: 100 },
  { x: '80%', y: '9%', size: 2, delay: 750 },
  { x: '96%', y: '14%', size: 1.5, delay: 300 },
];

/** The night sky behind a main screen's header. Not for Mood history, where a star means a day. */
export function HeaderStars() {
  const reduceMotion = useReduceMotion();
  return (
    <>
      {STARS.map((star) => (
        <TwinklingStar key={star.x} {...star} color={Colors.accent.primary} reduceMotionOverride={reduceMotion} />
      ))}
    </>
  );
}
