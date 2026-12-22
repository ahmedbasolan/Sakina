import { moodLabel } from '../constants';

/** Days per mood, most first; equal counts run A to Z by the name shown. */
export function orderedMoodTotals(
  counts: Record<string, number>,
): { mood: string; label: string; days: number }[] {
  return Object.entries(counts)
    .map(([mood, days]) => ({ mood, label: moodLabel(mood), days }))
    .sort((a, b) => b.days - a.days || a.label.localeCompare(b.label));
}

/** One plain line about the moods logged. Never ranks a tie. */
export function moodHeadline(counts: Record<string, number>): string | null {
  const totals = orderedMoodTotals(counts);
  if (totals.length === 0) return null;
  const name = (i: number) => totals[i].label.toLowerCase();
  const top = totals.filter((t) => t.days === totals[0].days).length;
  if (top > 2) return 'A mix of feelings';
  if (top === 2) return `Mostly ${name(0)} and ${name(1)}`;
  const clearSecond = totals.length > 1 && totals[1].days !== totals[2]?.days;
  return clearSecond ? `Mostly ${name(0)}, then ${name(1)}` : `Mostly ${name(0)}`;
}
