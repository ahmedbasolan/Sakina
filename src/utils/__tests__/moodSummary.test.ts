import { moodHeadline, orderedMoodTotals } from '../moodSummary';

it.each([
  [{ Hopeful: 16, Calm: 14, Sad: 5 }, 'Mostly hopeful, then peaceful'],
  [{ Hopeful: 4 }, 'Mostly hopeful'],
  [{ Sad: 5, Hopeful: 5 }, 'Mostly hopeful and sad'], // a tie is not ranked; A to Z
  [{ Sad: 2, Hopeful: 2, Calm: 2 }, 'A mix of feelings'],
  [{ Sad: 5, Calm: 2, Tired: 2 }, 'Mostly sad'], // tied second place is left out
  [{}, null],
])('sums up %j', (counts, line) => {
  expect(moodHeadline(counts as Record<string, number>)).toBe(line);
});

it('orders totals by days, with display names', () => {
  expect(orderedMoodTotals({ Calm: 1, Hopeful: 3 })).toEqual([
    { mood: 'Hopeful', label: 'Hopeful', days: 3 },
    { mood: 'Calm', label: 'Peaceful', days: 1 },
  ]);
});
