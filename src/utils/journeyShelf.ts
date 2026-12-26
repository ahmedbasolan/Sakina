import { UserPathProgress } from '../types';

/**
 * Shown on its own card, with no progress count: someone in this journey should
 * not be counted, ranked or hurried.
 */
export const HOPE_PATH_ID = 'path_hope_after_crisis';

/** Words someone in crisis may type. The title alone would never match them. */
const HOPE_SEARCH_TERMS = [
  'suicide', 'suicidal', 'crisis', 'self harm', 'hurt myself', 'kill myself',
  'end my life', 'want to die', 'hopeless',
];

/** Whether a journey answers a search. `query` is what was typed, as typed. */
export function matchesJourney(path: { id: string; title: string }, query: string): boolean {
  const typed = query.trim().toLowerCase().replace(/-/g, ' ');
  if (path.title.toLowerCase().includes(query.trim().toLowerCase())) return true;
  if (path.id !== HOPE_PATH_ID || typed.length < 3) return false;
  return HOPE_SEARCH_TERMS.some((term) => term.includes(typed) || typed.includes(term));
}

interface ShelfOptions {
  /** Only the Active tab features a journey. */
  feature: boolean;
  /** PathsService.getLastOpenedPath(): the pointer Home follows too. */
  lastOpenedId?: string | null;
}

/** Split one tab's journeys into the featured one, the list, and the hope card. */
export function splitShelf<P extends { id: string }>(
  paths: P[],
  progress: UserPathProgress[],
  { feature, lastOpenedId }: ShelfOptions,
): { featured: P | null; rows: P[]; hope: P | null } {
  const hope = paths.find((p) => p.id === HOPE_PATH_ID) ?? null;
  const others = paths.filter((p) => p.id !== HOPE_PATH_ID);
  if (!feature) return { featured: null, rows: others, hope };

  const startedAt = (id: string) => progress.find((p) => p.pathId === id)?.startDate ?? 0;
  const newest = [...others].sort((a, b) => startedAt(b.id) - startedAt(a.id))[0] ?? null;
  const featured = others.find((p) => p.id === lastOpenedId) ?? newest;
  return { featured, rows: others.filter((p) => p !== featured), hope };
}

export function journeyProgressLine(done: number, total: number, isCompleted: boolean): string {
  if (isCompleted) return `All ${total} days done`;
  if (done <= 0) return 'Not begun yet';
  if (done >= total) return `All ${total} days done. Ready to finish`;
  return `${done} of ${total} days done`;
}
