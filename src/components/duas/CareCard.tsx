import React, { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import type { CareKind } from '../../data/duaData';
import { HELPLINE_ADDRESS, useHelpline } from '../../hooks/useHelpline';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { CARE_MESSAGES } from '../../utils/duaSearch';

/** Real help, shown before any dua. It never animates. */
export function CareCard({ kind }: { kind: CareKind }) {
  const { title, body } = CARE_MESSAGES[kind];
  const { open, failed } = useHelpline();

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(title);
  }, [title]);

  return (
    // The link comes before the message, so a small phone's keyboard cannot cover it.
    <View style={styles.card}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Pressable
        onPress={open}
        style={styles.button}
        accessibilityRole="link"
        accessibilityLabel="Find someone to talk to"
      >
        <Text style={styles.buttonText}>Find someone to talk to</Text>
      </Pressable>
      <Text style={styles.body}>{body}</Text>
      {failed && (
        <Text style={styles.body} accessibilityLiveRegion="polite" selectable>
          Your browser didn’t open. Go to {HELPLINE_ADDRESS}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
    padding: Spacing.xl,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    borderColor: Colors.accent.primary,
    backgroundColor: Colors.background.tertiary,
  },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    lineHeight: 28,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  body: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    lineHeight: 24,
    color: Colors.text.primary,
  },
  button: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.xxl,
    backgroundColor: Colors.accent.primary,
  },
  buttonText: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    textAlign: 'center',
    color: Colors.background.primary,
  },
});
