import React, { useState } from 'react';
import { Animated, LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';
import { Colors, NeedArch, Spacing } from '../../theme/DesignSystem';
import { ARCH_INSET, archPath, archTip, mihrabPath, mihrabTop } from '../../utils/archPath';

/** Android draws each Svg into a bitmap its own size and crashes on a huge one. */
const MAX_DRAWN = 640;
const SKY_LINE = 1.4;

interface ArchFrameProps {
  /** Stained-glass colour. Without one, the arch is night blue. */
  glass?: string;
  /** How lit from behind it is, 0 to 1. */
  light?: number | Animated.AnimatedInterpolation<number>;
  /** Almost clear, with gold light at the tip: for a verse on the night sky. */
  sky?: boolean;
  /** The taller, curved outline of Home's verse. Goes with `sky`. */
  mihrab?: boolean;
  /** Lantern light falling down a page, for the Journal. */
  page?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** A pointed arch that grows with whatever is inside it. */
export function ArchFrame({
  glass,
  light,
  sky = false,
  mihrab = false,
  page = false,
  style,
  children,
}: ArchFrameProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout;
    setSize((was) => (was.width === width && was.height === height ? was : { width, height }));
  };
  const outline = mihrab ? mihrabPath : archPath;
  const d = outline(size.width, size.height);

  return (
    <View
      testID="arch-frame"
      onLayout={onLayout}
      style={[style, { paddingTop: (mihrab ? mihrabTop : archTip)(size.width) }]}
    >
      {d !== '' && (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {sky ? (
            <OpenSky d={d} shape={outline} {...size} />
          ) : page ? (
            <LitPage d={d} {...size} />
          ) : (
            <Svg width={size.width} height={size.height}>
              <Defs>
                <LinearGradient id="nightfall" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0.15" stopColor={Colors.background.secondary} stopOpacity="0" />
                  <Stop offset="1" stopColor={Colors.background.secondary} stopOpacity="0.72" />
                </LinearGradient>
              </Defs>
              <Path d={d} fill={glass ?? Colors.background.secondary} />
              <Path d={d} fill="url(#nightfall)" stroke={NeedArch.frame} strokeWidth={1.5} />
            </Svg>
          )}
          {light !== undefined && (
            <Animated.View testID="arch-light" style={[StyleSheet.absoluteFill, { opacity: light }]}>
              <Svg width={size.width} height={size.height}>
                <Path d={d} fill={Colors.accent.light} />
              </Svg>
            </Animated.View>
          )}
        </View>
      )}
      {children}
    </View>
  );
}

interface ArchLightProps {
  d: string;
  width: number;
  height: number;
}

function OpenSky({ d, shape, width, height }: ArchLightProps & { shape: typeof archPath }) {
  const drawn = Math.min(height, MAX_DRAWN);
  const tall = height > drawn;
  // Past the cut, so a tall arch's base line falls outside the drawing.
  const outline = tall ? shape(width, drawn + Spacing.sm) : d;

  return (
    <>
      <Svg width={width} height={drawn}>
        <Defs>
          <RadialGradient id="archSky" cx="50%" cy="6%" r="75%">
            <Stop offset="0" stopColor={Colors.accent.light} stopOpacity={0.4} />
            <Stop offset="0.5" stopColor={Colors.accent.primary} stopOpacity={0.09} />
            <Stop offset="1" stopColor={Colors.accent.primary} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Path d={outline} fill="url(#archSky)" stroke={NeedArch.frame} strokeWidth={SKY_LINE} />
      </Svg>
      {tall && <View testID="arch-sides" style={[styles.sides, { top: drawn }]} />}
    </>
  );
}

function LitPage({ d, width, height }: ArchLightProps) {
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="archPage" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={Colors.accent.light} stopOpacity={0.42} />
          <Stop offset="0.6" stopColor={Colors.accent.light} stopOpacity={0.12} />
          <Stop offset="1" stopColor={Colors.background.secondary} stopOpacity={0.6} />
        </LinearGradient>
      </Defs>
      <Path d={d} fill="url(#archPage)" stroke={NeedArch.frame} strokeWidth={1.4} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  // The open sky's straight sides and base, below what is drawn.
  sides: {
    position: 'absolute',
    left: ARCH_INSET - SKY_LINE / 2,
    right: ARCH_INSET - SKY_LINE / 2,
    bottom: 0,
    borderWidth: SKY_LINE,
    borderTopWidth: 0,
    borderColor: NeedArch.frame,
  },
});
