import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { getPathVisual } from '../../constants/pathVisuals';
import { SpiritualPath, UserPathProgress } from '../../types';
import { journeyProgressLine } from '../../utils/journeyShelf';
import { PressScale } from '../PressScale';

interface JourneyRowProps {
  path: Pick<SpiritualPath, 'id' | 'title' | 'theme' | 'target' | 'duration'>;
  isLocked: boolean;
  /** Locked: why (e.g. "Free from Nov 12"). Unlocked: only "Pro early access".
   *  From src/utils/journeyAccess.ts. */
  statusLabel?: string;
  /** Locked behind Pro (journeyAccess routeToPaywall), as opposed to a
   *  contentless stub that is locked for everyone. Only this earns PREMIUM. */
  proLocked?: boolean;
  userProgress?: UserPathProgress;
  onPress: () => void;
}

export function JourneyRow({ path, isLocked, statusLabel, proLocked, userProgress, onPress }: JourneyRowProps) {
  const visual = getPathVisual(path.id);
  const line = isLocked
    ? statusLabel ?? 'Coming soon'
    : userProgress
      ? journeyProgressLine(userProgress.completedDays.length, path.duration, userProgress.isCompleted)
      : path.target || path.theme;
  const status = isLocked ? `locked, ${line.toLowerCase()}` : [line, statusLabel].filter(Boolean).join(', ');

  return (
    <PressScale
      onPress={onPress}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={`${path.title}, ${status}`}
      accessibilityState={{ disabled: isLocked && !proLocked }}
    >
      <MaterialCommunityIcons
        name={isLocked ? 'lock-outline' : visual.icon}
        size={26}
        color={isLocked ? Colors.text.steel : visual.color}
      />
      <View style={styles.text}>
        <Text style={[styles.title, isLocked && styles.titleLocked]}>{path.title}</Text>
        <Text style={styles.line}>{line}</Text>
        {!isLocked && statusLabel ? <Text style={styles.early}>{statusLabel}</Text> : null}
      </View>
      {proLocked ? <Text style={styles.premium}>PREMIUM</Text> : null}
      {!isLocked ? (
        <MaterialCommunityIcons
          name={userProgress?.isCompleted ? 'check' : 'chevron-right'}
          size={22}
          color={Colors.text.steel}
        />
      ) : null}
    </PressScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing.lg,
  },
  text: { flex: 1, gap: Spacing.xs },
  title: {
    fontSize: Typography.sizes.h2,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  titleLocked: { color: Colors.text.secondary },
  line: { fontSize: Typography.sizes.small, color: Colors.text.secondary },
  early: { fontSize: Typography.sizes.small, color: Colors.accent.primary },
  premium: {
    fontSize: Typography.sizes.label,
    fontWeight: '700',
    letterSpacing: Typography.letterSpacing.normal,
    color: Colors.accent.primary,
  },
});
