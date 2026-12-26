import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BorderRadius, Colors, MoodColors, Spacing, Typography } from '../../theme/DesignSystem';
import { moodLabel } from '../../constants';
import type { MoodDayEntry } from '../../services/moodHistoryService';
import { isDayVisible } from '../../utils/historyWindow';

const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const STAR = 'M24 10L26.24 21.76L38 24L26.24 26.24L24 38L21.76 26.24L10 24L21.76 21.76Z';
const STAR_SIZE = 44;

const pad = (n: number) => String(n).padStart(2, '0');

interface MoodSkyProps {
  year: number;
  /** 0-based. */
  month: number;
  entries: Record<string, MoodDayEntry>;
  today: string;
  windowDays: number;
  selected: string | null;
  onSelect: (date: string) => void;
}

/** The month as a night sky: one star for each day checked in, in its mood's colour. */
export function MoodSky({
  year,
  month,
  entries,
  today,
  windowDays,
  selected,
  onSelect,
}: MoodSkyProps) {
  const blanks = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return (
    <View style={styles.grid}>
      {DAY_LETTERS.map((letter, i) => (
        <View
          key={`w${i}`}
          style={styles.cell}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Text style={styles.weekday}>{letter}</Text>
        </View>
      ))}
      {Array.from({ length: blanks }, (_, i) => (
        <View key={`b${i}`} style={styles.cell} />
      ))}
      {Array.from({ length: daysInMonth }, (_, i) => {
        const day = i + 1;
        const date = `${year}-${pad(month + 1)}-${pad(day)}`;
        const isToday = date === today;
        // Outside the tier window is LOCKED, not empty: the check-in is still
        // there. A day still to come is neither.
        const locked = date <= today && !isDayVisible(date, windowDays);
        const entry = locked ? undefined : entries[date];
        const name = `${MONTH_NAMES[month]} ${day}`;
        const color = entry && (MoodColors[entry.mood] ?? MoodColors.Calm).accent;
        return (
          <Pressable
            key={date}
            style={styles.cell}
            disabled={!entry}
            onPress={() => onSelect(date)}
            accessibilityRole="button"
            accessibilityLabel={
              locked
                ? `${name}, locked — needs Sakina Pro`
                : `${name}${entry ? `, ${moodLabel(entry.mood)}` : ''}${isToday ? ', today' : ''}`
            }
            accessibilityState={{ disabled: !entry, selected: selected === date }}
          >
            <View style={[styles.sky, selected === date && styles.skySelected]}>
              {color ? (
                <Svg width={STAR_SIZE} height={STAR_SIZE} viewBox="0 0 48 48">
                  <Circle cx={24} cy={24} r={23} fill={color} opacity={0.07} />
                  <Circle cx={24} cy={24} r={14.7} fill={color} opacity={0.13} />
                  <Path d={STAR} fill={color} />
                </Svg>
              ) : locked ? (
                <MaterialCommunityIcons name="lock-outline" size={12} color={Colors.text.steel} />
              ) : (
                <View style={[styles.empty, date > today && styles.ahead]} />
              )}
            </View>
            <Text style={[styles.date, entry && styles.dateLogged, isToday && styles.dateToday]}>
              {day}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: Spacing.xs },
  cell: { width: `${100 / 7}%`, alignItems: 'center' },
  weekday: { fontSize: Typography.sizes.detail, color: Colors.text.secondary },
  sky: {
    width: STAR_SIZE,
    height: STAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  skySelected: { borderColor: Colors.text.primary },
  empty: {
    width: Spacing.xs,
    height: Spacing.xs,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.text.steel,
  },
  ahead: { opacity: 0.4 },
  date: { fontSize: Typography.sizes.detail, color: Colors.text.muted },
  dateLogged: { color: Colors.text.primary },
  dateToday: { color: Colors.accent.primary, fontWeight: '700' },
});
