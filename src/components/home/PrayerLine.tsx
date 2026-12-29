import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { PressScale } from '../PressScale';
import { formatPrayerTime, TimeFormat } from '../../services/prayerTimesService';
import { Colors, Typography } from '../../theme/DesignSystem';

const MIN_TOUCH = 44;

interface PrayerLineProps {
  /** Null without timings, or without a place they chose: never another city's times. */
  next: { name: string; time: string; minutesRemaining: number } | null;
  city: string;
  timeFormat: TimeFormat;
  onPress: () => void;
}

const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

function untilPrayer(name: string, minutes: number): string {
  if (minutes <= 0) return `${name} now`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const parts = [hours > 0 && count(hours, 'hour'), rest > 0 && count(rest, 'minute')];
  return `${name} in ${parts.filter(Boolean).join(' ')}`;
}

/** The next prayer, under Home's greeting. */
export function PrayerLine({ next, city, timeFormat, onPress }: PrayerLineProps) {
  const until = next ? untilPrayer(next.name, next.minutesRemaining) : 'See prayer times';
  const where = next ? ` · ${formatPrayerTime(next.time, timeFormat)}, ${city}` : '';
  return (
    <PressScale
      onPress={onPress}
      style={styles.line}
      accessibilityRole="button"
      accessibilityLabel={until + where}
    >
      <Text style={styles.until}>
        {until}
        <Text style={styles.where}>{where}</Text>
      </Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  line: { minHeight: MIN_TOUCH, justifyContent: 'center', alignSelf: 'flex-start' },
  until: { fontSize: Typography.sizes.body, color: Colors.text.primary },
  where: { color: Colors.text.muted },
});
