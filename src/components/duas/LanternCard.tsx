import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PressScale } from '../PressScale';
import { SakinaLantern } from '../SakinaLantern';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';

const LANTERN = 92;
const LARGE_TEXT = 1.3;

interface LanternCardProps {
  title: string;
  line: string;
  onPress: () => void;
}

/** A way into the duas, lit by the lantern. */
export function LanternCard({ title, line, onPress }: LanternCardProps) {
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;
  return (
    <PressScale
      onPress={onPress}
      style={[styles.card, stacked && styles.cardStacked]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${line}`}
    >
      <LinearGradient
        colors={[Colors.accent.muted, 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 0.75, y: 0.5 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <SakinaLantern size={LANTERN} animated={false} />
      <View style={stacked ? styles.wordsStacked : styles.words}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.line}>{line}</Text>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.background.tertiary,
  },
  cardStacked: { flexDirection: 'column', alignItems: 'flex-start' },
  wordsStacked: { alignSelf: 'stretch', gap: Spacing.xs },
  words: { flex: 1, gap: Spacing.xs },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  line: { fontSize: Typography.sizes.small, lineHeight: 21, color: Colors.text.secondary },
});
