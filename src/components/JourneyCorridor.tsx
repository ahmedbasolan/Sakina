import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Arch, CORRIDOR, clampDone, corridorArches, corridorBeam, corridorLight } from '../utils/journeyCorridor';

const DONE_STROKE = '#8FF0CB';
const TODAY_FILL = '#0D2C30';
const LIGHT = '#FFF1C4';
const AHEAD_FILL = '#0A2229';
const AHEAD_STROKE = '#3B6A68';

/** Finished arches grow brighter towards the light. */
function paint({ state, depth }: Arch) {
  if (state === 'today') return { fill: TODAY_FILL, stroke: LIGHT, strokeWidth: 2.2 };
  if (state === 'ahead') return { fill: AHEAD_FILL, stroke: AHEAD_STROKE, strokeWidth: 1 };
  const c = (from: number, by: number) => Math.round(from + by * depth);
  return {
    fill: `rgb(${c(14, 26)},${c(70, 70)},${c(60, 48)})`,
    stroke: DONE_STROKE,
    strokeWidth: 2.2 - 1.1 * depth,
  };
}

interface JourneyCorridorProps {
  total: number;
  done: number;
}

/** One arch per day, finished days lit, a light at the end. */
export function JourneyCorridor({ total, done }: JourneyCorridorProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${clampDone(total, done)} of ${total} days done`}
      style={styles.frame}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${CORRIDOR.width} ${CORRIDOR.height}`}>
        <Defs>
          <RadialGradient id="corridorGlow" cx="50%" cy="63%" r="32%">
            <Stop offset="0" stopColor={LIGHT} stopOpacity={0.5} />
            <Stop offset="1" stopColor={LIGHT} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="corridorBeam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={LIGHT} stopOpacity={0.6} />
            <Stop offset="1" stopColor={LIGHT} stopOpacity={0.12} />
          </LinearGradient>
        </Defs>
        {corridorArches(total, done).map((arch, i) => (
          <Path key={i} d={arch.d} {...paint(arch)} />
        ))}
        <Rect width={CORRIDOR.width} height={CORRIDOR.height} fill="url(#corridorGlow)" />
        <Path d={corridorBeam(total)} fill="url(#corridorBeam)" />
        <Path d={corridorLight(total)} fill={LIGHT} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: CORRIDOR.width / CORRIDOR.height },
});
