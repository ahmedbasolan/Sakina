import React from 'react';
import { moodLabel } from '../../constants';
import { MOOD_TOPICS } from '../../constants/moodTopics';
import { getDua, getTopic } from '../../data/duaData';
import type { MoodForDua } from '../../services/moodHistoryService';
import { LanternCard } from '../duas/LanternCard';

interface MoodDuaCardProps extends MoodForDua {
  onOpenTopic: (topicId: string) => void;
}

/** On Mood history: a dua for the hard feeling that keeps coming back. */
export function MoodDuaCard({ mood, days, onOpenTopic }: MoodDuaCardProps) {
  const topic = getTopic(MOOD_TOPICS[mood]);
  const dua = topic && getDua(topic.set[0].id);
  if (!topic || !dua) return null;
  return (
    <LanternCard
      title={`${moodLabel(mood)} on ${days} of the last 30 days`}
      line={`${dua.title}, ${dua.source}`}
      onPress={() => onOpenTopic(topic.id)}
    />
  );
}
