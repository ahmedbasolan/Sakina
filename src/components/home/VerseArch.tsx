import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { ArchFrame } from '../duas/ArchFrame';
import type { DailyVerse } from '../../services/dailyVerseService';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';

const ARABIC_LINE = 2.05;
const TRANSLATION_LINE = 1.55;

/** Smaller for longer verses, but never too small to read: the arch grows instead. */
export function verseSizes(arabicLength: number): { arabic: number; translation: number } {
  if (arabicLength <= 75) return { arabic: 29, translation: 18 };
  if (arabicLength <= 180) return { arabic: 26, translation: 17 };
  return { arabic: 22, translation: 16 };
}

/** The verse of the day on open sky, always whole. */
export function VerseArch({ verse }: { verse: DailyVerse }) {
  const size = verseSizes(verse.arabic.length);
  return (
    <ArchFrame sky style={styles.arch}>
      <Text
        style={[styles.arabic, { fontSize: size.arabic, lineHeight: size.arabic * ARABIC_LINE }]}
        accessibilityLanguage="ar"
      >
        {verse.arabic}
      </Text>
      <Text
        style={[
          styles.translation,
          { fontSize: size.translation, lineHeight: size.translation * TRANSLATION_LINE },
        ]}
      >
        {verse.translation}
      </Text>
      <Text style={styles.source}>{`Verse of the day · ${verse.ref}`}</Text>
    </ArchFrame>
  );
}

const styles = StyleSheet.create({
  arch: { paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xxl },
  arabic: {
    marginTop: Spacing.xxl,
    fontFamily: Typography.fonts.arabic,
    writingDirection: 'rtl',
    textAlign: 'center',
    color: Colors.text.primary,
  },
  translation: {
    marginTop: Spacing.md,
    fontFamily: Typography.fonts.serif,
    textAlign: 'center',
    color: Colors.text.primary,
  },
  source: {
    marginTop: Spacing.md,
    fontSize: Typography.sizes.small,
    textAlign: 'center',
    color: Colors.accent.light,
  },
});
