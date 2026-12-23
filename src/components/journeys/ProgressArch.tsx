import React, { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../../theme/DesignSystem';
import { archPath } from '../../utils/archPath';
import { clampDone } from '../../utils/journeyCorridor';
import { journeyTones } from '../../utils/journeyTones';

export const PROGRESS_ARCH_WIDTH = 46;
const WIDTH = PROGRESS_ARCH_WIDTH;
const HEIGHT = 56;
const SHAPE = archPath(WIDTH, HEIGHT);

interface ProgressArchProps {
  done: number;
  total: number;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  color: string;
}

/** A small arch that fills with its journey's colour. The row says it in words. */
export function ProgressArch({ done, total, icon, color }: ProgressArchProps) {
  // Ids are shared by every Svg on Android, so two arches must not reuse one.
  const id = useId().replace(/\W/g, '');
  const tones = journeyTones(color);
  const finished = clampDone(total, done);
  const height = total > 0 ? (HEIGHT * finished) / total : 0;
  const y = HEIGHT - height;

  return (
    <View
      testID="progress-arch"
      style={styles.frame}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={WIDTH} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Defs>
          <ClipPath id={`progressClip${id}`}>
            <Path d={SHAPE} />
          </ClipPath>
          <LinearGradient id={`progressFill${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={tones.litTop} />
            <Stop offset="1" stopColor={tones.litBottom} />
          </LinearGradient>
        </Defs>
        <Path d={SHAPE} fill={Colors.background.secondary} />
        {finished > 0 && (
          <G clipPath={`url(#progressClip${id})`}>
            <Rect
              testID="progress-light"
              x={0}
              y={y}
              width={WIDTH}
              height={height}
              fill={`url(#progressFill${id})`}
            />
            <Rect x={0} y={y} width={WIDTH} height={1.5} fill={Colors.accent.light} />
          </G>
        )}
        <Path
          d={SHAPE}
          fill="none"
          stroke={finished > 0 ? tones.accent : Colors.text.steel}
          strokeWidth={1.3}
        />
      </Svg>
      <MaterialCommunityIcons name={icon} size={20} color={Colors.text.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: WIDTH,
    height: HEIGHT,
    paddingTop: HEIGHT / 5, // the icon sits below the pointed part
    alignItems: 'center',
    justifyContent: 'center',
  },
});
