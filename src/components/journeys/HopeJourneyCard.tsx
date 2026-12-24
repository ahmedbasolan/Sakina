import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { HelplineLink } from '../HelplineLink';
import { PressScale } from '../PressScale';

const MIN_TOUCH = 44;

interface HopeJourneyCardProps {
  title: string;
  onOpen: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Still, uncounted, and one tap from a person. */
export function HopeJourneyCard({ title, onOpen, style }: HopeJourneyCardProps) {
  return (
    <View style={[styles.card, style]}>
      <PressScale onPress={onOpen} style={styles.open} accessibilityRole="button">
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>For when life feels too heavy. Go at any pace.</Text>
      </PressScale>
      <HelplineLink />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Spacing.xxl,
    padding: Spacing.xl,
    borderRadius: BorderRadius.xl,
    backgroundColor: Colors.glass.medium,
  },
  open: { gap: Spacing.sm, minHeight: MIN_TOUCH },
  title: {
    fontSize: Typography.sizes.h1,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  body: { fontSize: Typography.sizes.body, lineHeight: 24, color: Colors.text.secondary },
});
