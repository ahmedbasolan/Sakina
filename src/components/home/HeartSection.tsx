import React from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PressScale } from '../PressScale';
import { moodLabel } from '../../constants';
import type { LastCheckin } from '../../hooks/useHomeData';
import { BorderRadius, Colors, MoodColors, Spacing, Typography } from '../../theme/DesignSystem';
import type { Mood } from '../../types';
import { formatDateYMD } from '../../utils/date';

const MIN_TOUCH = 44;
const DOT = 9;
const MOODS: Mood[] = [
  'Grateful', 'Hopeful', 'Calm', 'Overwhelmed', 'Lonely', 'Sad', 'Tired', 'Guilty', 'Angry',
];

interface HeartSectionProps {
  selected: Mood | null;
  loading: Mood | null;
  lastCheckin: LastCheckin | null;
  now: number;
  onPick: (mood: Mood) => void;
  banner?: React.ReactNode;
  /** The last tap could not open anything. */
  failed?: boolean;
}

export const MOOD_FAILED = 'This could not open. Please try again.';

function heartLine(last: LastCheckin | null, now: number): string {
  const when = last && new Date(last.timestamp);
  if (!when || formatDateYMD(when) !== formatDateYMD(new Date(now))) {
    return 'Tap your mood — and let the Quran meet you there';
  }
  const hour = when.getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return `You said ${moodLabel(last.moodId).toLowerCase()} this ${part}. Has it changed?`;
}

/** Home's mood check-in: nine moods, always in the same place. */
export function HeartSection({ selected, loading, lastCheckin, now, onPick, banner, failed = false }: HeartSectionProps) {
  const large = useWindowDimensions().fontScale > LARGE_TEXT;
  return (
    <View>
      <Text style={styles.heading} accessibilityRole="header">
        How is your heart?
      </Text>
      <Text style={styles.line}>{heartLine(lastCheckin, now)}</Text>
      {failed && <Text style={styles.failed}>{MOOD_FAILED}</Text>}
      {banner}
      <View style={styles.moods}>
        {MOODS.map((mood) => {
          const { accent } = MoodColors[mood];
          const isSelected = selected === mood;
          const isLoading = loading === mood;
          return (
            <PressScale
              key={mood}
              onPress={() => onPick(mood)}
              disabled={loading !== null}
              style={[styles.pill, large && styles.pillLarge, isSelected && { borderColor: accent, backgroundColor: `${accent}29` }]}
              accessibilityRole="button"
              accessibilityLabel={moodLabel(mood)}
              accessibilityState={{ selected: isSelected, busy: isLoading, disabled: loading !== null }}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color={accent} />
              ) : (
                <View style={[styles.dot, { backgroundColor: accent }]} />
              )}
              <Text style={styles.label}>{moodLabel(mood)}</Text>
            </PressScale>
          );
        })}
      </View>
    </View>
  );
}

const LARGE_TEXT = 1.3;

const styles = StyleSheet.create({
  heading: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  line: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.muted,
  },
  moods: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: MIN_TOUCH,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.glass.heavy,
    backgroundColor: Colors.background.tertiary,
  },
  pillLarge: { paddingHorizontal: Spacing.md },
  failed: { marginTop: Spacing.sm, fontSize: Typography.sizes.small, lineHeight: 21, color: Colors.text.primary },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  label: { flexShrink: 1, fontSize: Typography.sizes.body, color: Colors.text.primary },
});
