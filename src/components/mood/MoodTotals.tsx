import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, MoodColors, Spacing, Typography } from '../../theme/DesignSystem';
import { orderedMoodTotals } from '../../utils/moodSummary';

const BAR_HEIGHT = 16;
const accent = (mood: string) => (MoodColors[mood] ?? MoodColors.Calm).accent;

/** Every mood logged: one bar, then the days behind it. */
export function MoodTotals({ counts }: { counts: Record<string, number> }) {
  const totals = orderedMoodTotals(counts);
  return (
    <View style={styles.wrap}>
      <View
        style={styles.bar}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {totals.map(({ mood, days }) => (
          <View key={mood} style={{ flex: days, backgroundColor: accent(mood) }} />
        ))}
      </View>
      <View style={styles.list}>
        {totals.map(({ mood, label, days }) => (
          <View key={mood} testID="mood-total" accessible style={styles.item}>
            <View style={[styles.dot, { backgroundColor: accent(mood) }]} />
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.days}>
              {days} {days === 1 ? 'day' : 'days'}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.lg },
  bar: {
    flexDirection: 'row',
    gap: 2,
    height: BAR_HEIGHT,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
  },
  list: { gap: Spacing.md },
  // One mood to a line: in two columns "Overwhelmed" split mid-word on a phone.
  item: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  dot: { width: Spacing.sm, height: Spacing.sm, borderRadius: Spacing.xs },
  label: { flex: 1, fontSize: Typography.sizes.small, color: Colors.text.primary },
  days: { fontSize: Typography.sizes.small, color: Colors.text.secondary },
});
