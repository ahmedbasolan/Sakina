import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { ArchFrame } from '../duas/ArchFrame';
import { PressScale } from '../PressScale';
import { SurahArabic } from './SurahArabic';

interface ReadingArchProps {
  surah: { arabic: string; english: string; meaning: string; verses: number };
  /** The verse reading stopped at, counted from 1. Null before any reading. */
  verse: number | null;
  onPress: () => void;
}

/** The lit way back into the Quran, or into it for the first time. */
export function ReadingArch({ surah, verse, onPress }: ReadingArchProps) {
  const action = verse === null ? 'Start reading' : 'Continue reading';

  return (
    <ArchFrame sky style={styles.arch}>
      <SurahArabic name={surah.arabic} style={styles.arabic} />
      <Text style={styles.name}>{surah.english}</Text>
      <Text style={styles.line}>
        {verse === null ? surah.meaning : `You stopped at verse ${verse} of ${surah.verses}`}
      </Text>
      <PressScale
        onPress={onPress}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={`${action} ${surah.english}${verse === null ? '' : `, from verse ${verse}`}`}
      >
        <Text style={styles.buttonText}>{action}</Text>
      </PressScale>
    </ArchFrame>
  );
}

const styles = StyleSheet.create({
  arch: {
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
    marginBottom: Spacing.xl,
  },
  arabic: {
    fontFamily: Typography.fonts.arabic,
    fontSize: 36,
    lineHeight: 68,
    color: Colors.accent.light,
  },
  name: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  line: { fontSize: Typography.sizes.small, color: Colors.text.secondary, textAlign: 'center' },
  button: {
    minHeight: 48,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.accent.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    textAlign: 'center',
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    color: Colors.background.primary,
  },
});
