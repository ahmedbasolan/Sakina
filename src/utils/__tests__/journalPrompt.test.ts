import { JOURNAL_STARTS, journalQuestion } from '../journalPrompt';

it('asks about the mood of today, by its display name', () => {
  expect(journalQuestion('Lonely')).toBe('You felt lonely today. What would you like to tell Allah about it?');
  expect(journalQuestion('Calm')).toBe('You felt peaceful today. What would you like to tell Allah about it?');
  expect(journalQuestion(null)).toBe('What would you like to tell Allah today?');
});

it('offers three ways to begin', () => {
  expect(JOURNAL_STARTS.map((s) => [s.label, s.title])).toEqual([
    ['Something I am grateful for', 'Something I am grateful for'],
    ['Something I am asking for', 'Something I am asking for'],
    ['A blank page', ''],
  ]);
});
