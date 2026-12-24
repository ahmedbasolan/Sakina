import React from 'react';
import { LanternCard } from '../duas/LanternCard';

/** Home's way into the duas. */
export function AskAllahCard({ onPress }: { onPress: () => void }) {
  return <LanternCard title="Ask Allah" line="Find a dua for what you need" onPress={onPress} />;
}
