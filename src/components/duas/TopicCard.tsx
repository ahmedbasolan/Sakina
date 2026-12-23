import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { getDua, NEEDS, Topic } from '../../data/duaData';
import { BorderRadius, Colors, NeedArch, Spacing, Typography } from '../../theme/DesignSystem';
import { PressScale } from '../PressScale';

interface TopicCardProps {
  topic: Topic;
  /** Names the need above the title. Off inside a need's own list. */
  showNeed?: boolean;
  onPress: () => void;
}

/** One topic and the three duas it opens. */
export function TopicCard({ topic, showNeed = false, onPress }: TopicCardProps) {
  const need = NEEDS.find((n) => n.id === topic.need);
  const duas = topic.set.map((entry) => getDua(entry.id)?.title).filter(Boolean);
  return (
    <PressScale
      onPress={onPress}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`${topic.title}. Three duas: ${duas.join(', ')}`}
    >
      {showNeed && need && <Text style={styles.need}>{need.label.toUpperCase()}</Text>}
      <Text style={styles.title}>{topic.title}</Text>
      <Text style={styles.duas}>{duas.join(' · ')}</Text>
      <Text style={styles.open}>Open its three duas</Text>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: NeedArch.frame,
    backgroundColor: Colors.background.tertiary,
  },
  need: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.detail,
    letterSpacing: 2,
    color: Colors.accent.primary,
  },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  duas: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    color: Colors.text.secondary,
  },
  open: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '700',
    color: Colors.accent.primary,
  },
});
