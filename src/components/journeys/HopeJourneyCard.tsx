import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { HELPLINE_URL } from '../../constants/support';
import { PressScale } from '../PressScale';

const MIN_TOUCH = 44;

interface HopeJourneyCardProps {
  title: string;
  onOpen: () => void;
}

/** Still, uncounted, and one tap from a person. */
export function HopeJourneyCard({ title, onOpen }: HopeJourneyCardProps) {
  const [failed, setFailed] = useState(false);
  const callForHelp = () => {
    setFailed(false);
    Linking.openURL(HELPLINE_URL).catch(() => setFailed(true));
  };

  return (
    <View style={styles.card}>
      <PressScale onPress={onOpen} style={styles.open} accessibilityRole="button">
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.body}>For when life feels too heavy. Go at any pace.</Text>
      </PressScale>
      <PressScale
        onPress={callForHelp}
        style={styles.link}
        accessibilityRole="link"
        accessibilityLabel="Talk to someone now"
        accessibilityHint="Opens findahelpline.com, free and confidential"
      >
        <Text style={styles.linkText}>Talk to someone now</Text>
      </PressScale>
      {failed && (
        <Text style={styles.body} accessibilityRole="alert" selectable>
          This could not open. In any browser, go to {HELPLINE_URL.replace('https://', '')}
        </Text>
      )}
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
  link: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontSize: Typography.sizes.body, fontWeight: '600', color: Colors.accent.primary },
});
