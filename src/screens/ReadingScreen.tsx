/**
 * Where a spiritual reminder or a lock-screen verse lands. It finds the reading,
 * then replaces itself with it, so Back never returns here.
 */
import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import type { StackScreenProps } from '@react-navigation/stack';
import type { RootStackParamList } from '../navigation/types';
import { useAppContext } from '../context/AppContext';
import { buildTimedReading, buildVerseReading } from '../services/timedReading';
import { Colors, Spacing, Typography } from '../theme/DesignSystem';

const OPENING = 'Opening your reading…';

export default function ReadingScreen({
  navigation,
  route,
}: Pick<StackScreenProps<RootStackParamList, 'Reading'>, 'navigation' | 'route'>) {
  const { rotationEngine } = useAppContext();
  const verseRef = route.params?.verseRef;

  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(OPENING);
  }, []);

  // Runs again when another verse is tapped while this one opens: the screen is reused.
  useEffect(() => {
    let active = true;
    (async () => {
      const verse = verseRef ? await buildVerseReading(verseRef) : null;
      const params = verse ?? (active ? await buildTimedReading(rotationEngine) : null);
      if (!active) return;
      if (params) navigation.replace('Guidance', params);
      else navigation.replace('PrayerTimes', { readingFailed: true });
    })();
    return () => {
      active = false;
    };
  }, [verseRef, rotationEngine, navigation]);

  return (
    <LinearGradient colors={Colors.celestialWash} style={styles.page}>
      <Text style={styles.text}>{OPENING}</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  text: { fontSize: Typography.sizes.body, color: Colors.text.secondary, textAlign: 'center' },
});
