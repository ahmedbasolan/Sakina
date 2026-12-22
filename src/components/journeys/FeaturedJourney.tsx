import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { getPathVisual } from '../../constants/pathVisuals';
import { SpiritualPath, UserPathProgress } from '../../types';
import { journeyProgressLine } from '../../utils/journeyShelf';
import { JourneyCorridor } from '../JourneyCorridor';
import { PressScale } from '../PressScale';

const BOX_BORDER = '#1F5A50';
const BOX_GRADIENT = ['#0C2C30', '#0A2128'] as const;
const BUTTON = '#5FE3B0';
const MIN_TOUCH = 44;

interface FeaturedJourneyProps {
  path: SpiritualPath;
  progress: UserPathProgress;
  onOpen: () => void;
}

/** The journey under way: a corridor with one arch for each day. */
export function FeaturedJourney({ path, progress, onOpen }: FeaturedJourneyProps) {
  const visual = getPathVisual(path.id);
  const done = progress.completedDays.length;
  const nextStep = path.dailySteps.find((step) => !progress.completedDays.includes(step.day));

  return (
    // The box is a second, silent way in: screen readers use Continue.
    <PressScale accessible={false} onPress={onOpen} style={styles.box}>
      <LinearGradient colors={BOX_GRADIENT} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <JourneyCorridor total={path.duration} done={done} />
      <View style={styles.body}>
        <View style={styles.titleRow}>
          <MaterialCommunityIcons name={visual.icon} size={24} color={BUTTON} />
          <Text style={styles.title}>{path.title}</Text>
        </View>
        {nextStep ? <Text style={styles.next}>Next: {nextStep.title}</Text> : null}
        <View style={styles.footer}>
          {/* Hidden from screen readers: the corridor already says it. */}
          <Text style={styles.count} accessibilityElementsHidden importantForAccessibility="no">
            {journeyProgressLine(done, path.duration, progress.isCompleted)}
          </Text>
          <PressScale
            onPress={onOpen}
            style={styles.button}
            accessibilityRole="button"
            accessibilityLabel={`Continue ${path.title}`}
          >
            <Text style={styles.buttonText}>Continue</Text>
          </PressScale>
        </View>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: BOX_BORDER,
    overflow: 'hidden',
    paddingTop: Spacing.md,
  },
  body: { padding: Spacing.lg, gap: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  title: {
    flex: 1,
    fontSize: Typography.sizes.h1,
    fontFamily: Typography.fonts.serif,
    color: Colors.text.primary,
  },
  next: { fontSize: Typography.sizes.small, color: Colors.text.secondary },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    marginTop: Spacing.sm,
  },
  count: { flexShrink: 1, fontSize: Typography.sizes.body, color: Colors.text.primary },
  button: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.full,
    backgroundColor: BUTTON,
  },
  buttonText: {
    fontSize: Typography.sizes.body,
    fontWeight: '700',
    color: Colors.background.primary,
  },
});
