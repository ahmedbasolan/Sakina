import { Dua, getDua, getTopic, Topic, TOPICS } from '../data/duaData';
import type { KeptDua } from '../services/keptDuasRepository';

export interface ResolvedDua {
  kept: KeptDua;
  dua: Dua;
  topic: Topic;
}

const holds = (topic: Topic, duaId: string) => topic.set.some((entry) => entry.id === duaId);

/**
 * Matches saved rows with today's content, which an app update may have moved.
 * A dua opens under the topic it was kept from, or else the first that holds
 * it. One that no topic holds any more is left out, not deleted.
 */
export function resolveKept(rows: KeptDua[]): ResolvedDua[] {
  return rows.flatMap((kept) => {
    const dua = getDua(kept.duaId);
    const saved = getTopic(kept.topicId);
    const topic =
      saved && holds(saved, kept.duaId) ? saved : TOPICS.find((t) => holds(t, kept.duaId));
    return dua && topic ? [{ kept, dua, topic }] : [];
  });
}
