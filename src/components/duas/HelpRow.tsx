import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { HELPLINE_ADDRESS, useHelpline } from '../../hooks/useHelpline';
import { BorderRadius, Colors, NeedArch, Spacing, Typography } from '../../theme/DesignSystem';

/** Above every set of results without a care card: no word list catches everyone. */
export function HelpRow() {
  const { open, failed } = useHelpline();
  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={open}
        style={styles.row}
        accessibilityRole="link"
        accessibilityLabel="Carrying something heavy? Talk to someone, free and in confidence."
      >
        <Text style={[styles.text, styles.grow]}>
          Carrying something heavy? <Text style={styles.strong}>Talk to someone</Text>, free and in
          confidence.
        </Text>
        <Ionicons name="chevron-forward" size={18} color={Colors.accent.light} />
      </Pressable>
      {failed && (
        <Text style={styles.text} accessibilityLiveRegion="polite" selectable>
          Your browser didn’t open. Go to {HELPLINE_ADDRESS}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: NeedArch.frame,
    backgroundColor: Colors.background.secondary,
  },
  grow: { flex: 1 },
  text: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    lineHeight: 20,
    color: Colors.text.primary,
  },
  strong: { fontWeight: '700', color: Colors.accent.light },
});
