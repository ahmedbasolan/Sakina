import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/DesignSystem';

interface MainScreenHeaderProps {
  eyebrow: string;
  title: string;
  note?: string;
  /** One control beside the title, e.g. search. */
  right?: React.ReactNode;
}

/** Gold eyebrow over a serif title, shared by the main screens. */
export function MainScreenHeader({ eyebrow, title, note, right }: MainScreenHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  text: { flex: 1, gap: Spacing.xs },
  eyebrow: {
    fontSize: Typography.sizes.detail,
    fontWeight: '700',
    letterSpacing: Typography.letterSpacing.wide,
    color: Colors.accent.primary,
  },
  title: {
    fontSize: Typography.sizes.hero,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  note: {
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.secondary,
  },
});
