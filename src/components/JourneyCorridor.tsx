import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Arch, CORRIDOR, clampDone, corridorArches, corridorBeam, corridorLight } from '../utils/journeyCorridor';
import { journeyTones } from '../utils/journeyTones';

const LIGHT = '#FFF1C4';

function paint({ state, depth }: Arch, tones: ReturnType<typeof journeyTones>) {
  if (state === 'today') return { fill: tones.ahead, stroke: LIGHT, strokeWidth: 2.2 };
  if (state === 'ahead') return { fill: tones.ahead, stroke: tones.border, strokeWidth: 1 };
  return { fill: 'url(#corridorLit)', stroke: tones.accent, strokeWidth: 2.2 - 1.1 * depth };
}

interface JourneyCorridorProps {
  total: number;
  done: number;
  /** The journey's own colour, from `pathVisuals`. */
  color: string;
  /** Dissolves at the floor, for a page the corridor opens into. */
  fade?: boolean;
}

/** One arch per day, finished days lit, a light at the end. */
export function JourneyCorridor({ total, done, color, fade = false }: JourneyCorridorProps) {
  const tones = journeyTones(color);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${clampDone(total, done)} of ${total} days done`}
      style={styles.frame}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${CORRIDOR.width} ${CORRIDOR.height}`}>
        <Defs>
          <LinearGradient id="corridorLit" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tones.litTop} />
            <Stop offset="1" stopColor={tones.litBottom} />
          </LinearGradient>
          <RadialGradient id="corridorGlow" cx="50%" cy="63%" r="32%">
            <Stop offset="0" stopColor={LIGHT} stopOpacity={0.5} />
            <Stop offset="1" stopColor={LIGHT} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id="corridorBeam" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={LIGHT} stopOpacity={0.6} />
            <Stop offset="1" stopColor={LIGHT} stopOpacity={0.12} />
          </LinearGradient>
          {fade && (
            <LinearGradient id="corridorDusk" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0.72" stopColor="#fff" />
              <Stop offset="1" stopColor="#000" />
            </LinearGradient>
          )}
          {fade && (
            <Mask id="corridorFade">
              <Rect width={CORRIDOR.width} height={CORRIDOR.height} fill="url(#corridorDusk)" />
            </Mask>
          )}
        </Defs>
        <G mask={fade ? 'url(#corridorFade)' : undefined}>
          {corridorArches(total, done).map((arch, i) => (
            <Path key={i} d={arch.d} {...paint(arch, tones)} />
          ))}
          <Rect width={CORRIDOR.width} height={CORRIDOR.height} fill="url(#corridorGlow)" />
          <Path d={corridorBeam(total)} fill="url(#corridorBeam)" />
          <Path d={corridorLight(total)} fill={LIGHT} />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: CORRIDOR.width / CORRIDOR.height },
});
