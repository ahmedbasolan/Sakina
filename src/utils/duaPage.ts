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

const MAX_STARS = 10;
const COLUMNS = 5;
export const SKY_HEIGHT = 190;
/** Cells of a five by two sky, ordered so that a few stars still spread out. */
const CELLS = [7, 1, 3, 5, 9, 2, 6, 8, 0, 4];
/** Nudges off the grid. Small enough to keep any two stars 44 apart on a 320-wide phone. */
const NUDGE_X = [3, -4, 2, -2, 4, -3, 0, 4, -1, -4];
const NUDGE_Y = [-14, 10, -8, 16, -4, 14, 4, -12, -16, 8];

/** Centres of the newest ten stars. The same input always gives the same sky. */
export function starSpots(count: number, width: number): { x: number; y: number }[] {
  return CELLS.slice(0, Math.min(count, MAX_STARS)).map((cell, i) => ({
    x: ((cell % COLUMNS) + 0.5) * (width / COLUMNS) + NUDGE_X[i],
    y: (Math.floor(cell / COLUMNS) + 0.5) * (SKY_HEIGHT / 2) + NUDGE_Y[i],
  }));
}
