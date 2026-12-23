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

/**
 * Splits off the narrator's asides, which are shown dimmed. For Istikhara only:
 * other duas have round brackets that belong to the translation. Joining the
 * parts gives the text back exactly.
 */
export function splitRemarks(text: string, lang: 'ar' | 'en'): { text: string; dim: boolean }[] {
  const aside = lang === 'ar' ? /(ـ [^ـ]+ ـ)/ : /(\([^)]+\))/;
  return text
    .split(aside)
    .map((part, i) => ({ text: part, dim: i % 2 === 1 }))
    .filter((part) => part.text !== '');
}
