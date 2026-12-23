import fs from 'fs';
import path from 'path';
import { careFor, searchDuas } from '../duaSearch';

const phrases: { phrase: string; care: string; topics: string }[] = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      '../../../docs/superpowers/specs/2026-12-22-duas-and-main-screens/search-phrases.json',
    ),
    'utf8',
  ),
);

it.each(phrases)('$phrase', ({ phrase, care, topics }) => {
  const r = searchDuas(phrase);
  expect(r.care ?? '').toBe(care);
  expect(r.topics.map((t) => t.title).join('|') || 'NONE').toBe(topics);
  const early = careFor(phrase);
  if (early !== null) expect(early).toBe(care);
  else expect(['', 'heavy']).toContain(care); // 'heavy' here comes from `unsure`, after the pause
});
it('never reads an everyday word as a typo', () => {
  for (const q of [
    'think',
    'tried',
    'fight',
    'giving',
    'friend',
    'angel',
    'broken',
    'hearing',
    'share',
    'building',
  ])
    expect(searchDuas(q)).toEqual({ care: null, topics: [] });
});
it.each(['', '   ', '!!!', '😢'])('finds nothing for "%s"', (q) => {
  expect(searchDuas(q)).toEqual({ care: null, topics: [] });
});
it('still sees a crisis phrase at the end of a long paste, quickly', () => {
  const long = 'please help me with my husband and my job and '.repeat(120) + 'i want to die';
  const start = Date.now();
  expect(searchDuas(long).care).toBe('crisis');
  expect(Date.now() - start).toBeLessThan(500);
});
it('never offers marriage, children or parents duas to someone being hurt', () => {
  for (const q of [
    'my husband hits me',
    'my father abuses me and i want children',
    'my husband forced me to marry',
  ]) {
    const r = searchDuas(q);
    expect(r.care).toBe('unsafe');
    for (const t of r.topics)
      expect([
        'marriage',
        'hard',
        'children',
        'parents',
        'forgive',
        'anger',
        'grief',
        'thanks',
      ]).not.toContain(t.id);
    expect(r.topics.length).toBeGreaterThan(0);
  }
});
it('keeps what people type private', () => {
  const src = fs.readFileSync(path.join(__dirname, '../duaSearch.ts'), 'utf8');
  expect(src).not.toMatch(/console\.|logServiceError|AsyncStorage|fetch\(|supabase|Sentry/i);
});
