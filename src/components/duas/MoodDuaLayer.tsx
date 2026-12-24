import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { moodLabel } from '../../constants';
import { MOOD_TOPICS } from '../../constants/moodTopics';
import { getDua, getTopic } from '../../data/duaData';
import { Colors, MoodColors, NeedGlass, Spacing, Typography } from '../../theme/DesignSystem';
import type { Mood } from '../../types';
import { CRISIS_ELIGIBLE_MOODS } from '../CrisisResourceLine';
import { HelplineLink } from '../HelplineLink';
import { PressScale } from '../PressScale';
import { SakinaLantern } from '../SakinaLantern';
import { ArchFrame } from './ArchFrame';
import { DuaText } from './DuaText';
import { KeptPanel } from './KeptPanel';

const MIN_TOUCH = 44;
const LANTERN = 72;

interface MoodDuaLayerProps {
  mood: Mood;
  topInset: number;
  onOpenTopic: (topicId: string) => void;
}

/** The last page after a mood check-in: one dua for how they said they feel. */
export function MoodDuaLayer({ mood, topInset, onOpenTopic }: MoodDuaLayerProps) {
  const topic = getTopic(MOOD_TOPICS[mood]);
  const dua = topic && getDua(topic.set[0].id);
  if (!topic || !dua) return null;

  // Nothing here may wrap the page in a touchable: iOS would then hide every
  // button on it from VoiceOver.
  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: topInset }]}
      showsVerticalScrollIndicator={false}
    >
      <SakinaLantern size={LANTERN} animated={false} />
      <Text style={[styles.mood, { color: MoodColors[mood].accent }]}>
        {`You felt ${moodLabel(mood).toLowerCase()} today`}
      </Text>
      <Text style={styles.heading} accessibilityRole="header">
        Words for a heart like yours
      </Text>
      {CRISIS_ELIGIBLE_MOODS.has(mood) && <HelplineLink centred />}
      <ArchFrame glass={NeedGlass[topic.need]} style={styles.arch}>
        <DuaText dua={dua} />
        <Text style={styles.who}>{dua.who}</Text>
      </ArchFrame>
      {dua.note !== '' && <Text style={styles.note}>{dua.note}</Text>}
      <View style={styles.keep}>
        <KeptPanel compact duaId={dua.id} topicId={topic.id} />
      </View>
      <PressScale
        onPress={() => onOpenTopic(topic.id)}
        style={styles.more}
        accessibilityRole="button"
      >
        <Text style={styles.moreText}>Two more duas go with this one</Text>
      </PressScale>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { alignItems: 'center', paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xxl },
  mood: { marginTop: Spacing.sm, fontSize: Typography.sizes.small, textAlign: 'center' },
  heading: {
    marginTop: Spacing.xs,
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h1,
    textAlign: 'center',
    color: Colors.text.primary,
  },
  arch: {
    alignSelf: 'stretch',
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  who: {
    marginTop: Spacing.xs,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    textAlign: 'center',
    color: Colors.text.secondary,
  },
  note: {
    marginTop: Spacing.lg,
    fontSize: Typography.sizes.small,
    lineHeight: 21,
    textAlign: 'center',
    color: Colors.text.secondary,
  },
  keep: { alignSelf: 'stretch', marginTop: Spacing.lg },
  more: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingVertical: Spacing.sm },
  moreText: { fontSize: Typography.sizes.body, textAlign: 'center', color: Colors.accent.light },
});
