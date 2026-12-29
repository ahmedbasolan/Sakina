import React from 'react';
import { StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing } from '../../theme/DesignSystem';

/** The colour the reader's background ends in, so the base has no edge. */
const GROUND = Colors.celestialWash[2];
const FADE = Spacing.xl;

interface ReaderControlsProps {
  bottomInset: number;
  /** The whole height, fade included: the page leaves this much room below its text. */
  onHeight: (height: number) => void;
  children: React.ReactNode;
}

/** The verse page's fixed controls, on ground that the text cannot show through. */
export function ReaderControls({ bottomInset, onHeight, children }: ReaderControlsProps) {
  return (
    <View
      testID="reader-controls"
      style={[styles.controls, { paddingBottom: bottomInset + Spacing.md }]}
      pointerEvents="box-none"
      onLayout={({ nativeEvent }) => onHeight(nativeEvent.layout.height)}
    >
      <LinearGradient colors={[`${GROUND}00`, GROUND]} style={styles.fade} pointerEvents="none" />
      <View testID="reader-controls-base" style={styles.base} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: FADE,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.sm,
  },
  fade: { position: 'absolute', top: 0, left: 0, right: 0, height: FADE },
  base: { position: 'absolute', top: FADE, left: 0, right: 0, bottom: 0, backgroundColor: GROUND },
});
