import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PressScale } from '../PressScale';
import { SakinaLantern } from '../SakinaLantern';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';

const TITLE = 'Ask Allah';
const LINE = 'Find a dua for what you need';
const LANTERN = 92;

/** Home's way into the duas, lit by the lantern. */
export function AskAllahCard({ onPress }: { onPress: () => void }) {
  return (
    <PressScale
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${TITLE}. ${LINE}`}
    >
      <LinearGradient
        colors={[Colors.accent.muted, 'transparent']}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 0.75, y: 0.5 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <SakinaLantern size={LANTERN} animated={false} />
      <View style={styles.words}>
        <Text style={styles.title}>{TITLE}</Text>
        <Text style={styles.line}>{LINE}</Text>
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
  words: { flex: 1, gap: Spacing.xs },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  line: { fontSize: Typography.sizes.small, lineHeight: 21, color: Colors.text.secondary },
});
