import raw from './duas.json';

/**
 * Types and lookups for the duas. The content itself is in `duas.json`, so
 * `scripts/verify-duas.mjs` can read it without parsing TypeScript.
 */

export type CareKind = 'crisis' | 'unsafe' | 'heavy';

export interface Need {
  id: string;
  label: string;
  sub: string;
}

export interface Topic {
  id: string;
  /** Id of the need this topic sits under. */
  need: string;
  title: string;
  /** Words that lead here. */
  kw: string[];
  /** Words that count only when no topic matches on `kw`. */
  weak: string[];
  /** Three duas, in order, each with why it fits this topic. */
  set: { id: string; why: string }[];
}

export interface Dua {
  id: string;
  /** Short label for the dua's window. */
  lab: string;
  title: string;
  /** The part of the ayah before the dua itself. Shown dimmed, never dropped. */
  arPre: string;
  ar: string;
  enPre: string;
  en: string;
  source: string;
  grade: string;
  /** True for Quran duas: `arPre` + `ar` is the complete ayah or range. */
  full: boolean;
  who: string;
  when: string;
  why: string;
  after: string;
  note: string;
  /** How to pray it first. Istikhara only. */
  steps?: string[];
  /** `null` until it comes from a checked source. */
  transliteration: { text: string; source: string } | null;
}

interface DuaContent {
  needs: Need[];
  topics: Topic[];
  duas: Dua[];
  safety: Record<CareKind, string[]>;
}

const content: DuaContent = raw;

export const NEEDS: readonly Need[] = content.needs;
export const TOPICS: readonly Topic[] = content.topics;
export const DUAS: readonly Dua[] = content.duas;
export const SAFETY_WORDS: Record<CareKind, readonly string[]> = content.safety;

const duasById = new Map(DUAS.map((dua) => [dua.id, dua]));
const topicsById = new Map(TOPICS.map((topic) => [topic.id, topic]));

export function getDua(id: string): Dua | undefined {
  return duasById.get(id);
}

export function getTopic(id: string): Topic | undefined {
  return topicsById.get(id);
}

export function topicsForNeed(needId: string): Topic[] {
  return TOPICS.filter((topic) => topic.need === needId);
}
