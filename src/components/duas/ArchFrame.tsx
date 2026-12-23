import React, { useState } from 'react';
import { Animated, LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useFadeOnChange } from '../../hooks/useFadeOnChange';
import { Colors, NeedArch } from '../../theme/DesignSystem';
import { archPath, archTip } from '../../utils/archPath';

const LIGHT_MS = 300;

interface ArchFrameProps {
  /** Stained-glass colour. Without one, the arch is night blue. */
  glass?: string;
  /** Lit from behind by the lantern. */
  lit?: boolean;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/** A pointed arch that grows with whatever is inside it. */
export function ArchFrame({ glass, lit = false, style, children }: ArchFrameProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = ({ nativeEvent }: LayoutChangeEvent) => {
    const { width, height } = nativeEvent.layout;
    setSize((was) => (was.width === width && was.height === height ? was : { width, height }));
  };
  const d = archPath(size.width, size.height);
  const light = useFadeOnChange(lit ? 'lit' : 'dark', LIGHT_MS);

  return (
    <View
      testID="arch-frame"
      onLayout={onLayout}
      style={[style, { paddingTop: archTip(size.width) }]}
    >
      {d !== '' && (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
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
          {lit && (
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: light }]}>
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
