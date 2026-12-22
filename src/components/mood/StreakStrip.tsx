import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';

const BOX_BORDER = '#1F5A50';
const BOX_GRADIENT = ['#0C2C30', '#0A2128'] as const;
const LIT = '#5FE3B0';
const UNLIT = '#2A5553';
const DAY_LETTERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface StreakStripProps {
  streak: number;
  /** Sunday to Saturday of this week. */
  loggedThisWeek: boolean[];
}

/** The streak as one slim line, with this week's check-ins as dots. */
export function StreakStrip({ streak, loggedThisWeek }: StreakStripProps) {
  const line = streak > 0 ? `${streak}-day streak` : 'Check in today to begin';
  const days = loggedThisWeek.filter(Boolean).length;
  return (
    <View
      accessible
      accessibilityLabel={`${line}, checked in ${days} ${days === 1 ? 'day' : 'days'} this week`}
      style={styles.box}
    >
      <LinearGradient colors={BOX_GRADIENT} style={StyleSheet.absoluteFill} />
      <MaterialCommunityIcons name="moon-waning-crescent" size={22} color={LIT} />
      <Text style={styles.line}>{line}</Text>
      <View style={styles.week}>
        {DAY_LETTERS.map((letter, i) => (
          <View key={i} style={styles.day}>
            <View style={[styles.dot, loggedThisWeek[i] && styles.dotLit]} />
            <Text style={styles.letter}>{letter}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: BOX_BORDER,
    overflow: 'hidden',
  },
  line: {
    flexGrow: 1,
    flexShrink: 1,
    fontSize: Typography.sizes.body,
    fontWeight: '600',
    color: Colors.text.primary,
  },
  week: { flexDirection: 'row', gap: Spacing.sm },
  day: { alignItems: 'center', gap: Spacing.xs },
  dot: { width: Spacing.sm, height: Spacing.sm, borderRadius: Spacing.xs, backgroundColor: UNLIT },
  dotLit: { backgroundColor: LIT },
  letter: { fontSize: Typography.sizes.detail, color: Colors.text.secondary },
});
