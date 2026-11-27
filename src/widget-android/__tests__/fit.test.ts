/**
 * The Android widget is drawn as a picture and nothing can measure text, so
 * fit is chosen with a pessimistic estimate (spec: "Text fitting without
 * measuring"). These tests pin the estimate's shape against real verses.
 *
 * What this does NOT catch: whether the constants are pessimistic enough for
 * the real fonts on a real Samsung — that is the phone check, which may relax
 * or tighten FIT. A green run here says the estimate is consistent, not that
 * nothing clips.
 */
import { quranContent } from '../../data/quranData';
import { FIT, linesNeeded, textHeight, titleSize, verseTier, type WidgetBox } from '../fit';

type Verse = { arabicText?: string; englishTranslation: string; source: string; type: string };
const verses = (quranContent as Verse[]).filter((v) => v.type === 'Quran' && v.arabicText);
const asState = (v: Verse) => ({
  kicker: 'Your verse today',
  arabic: v.arabicText as string,
  english: v.englishTranslation,
  ref: `— ${v.source}`,
});
const box = (n: number): WidgetBox => ({ width: n, height: n });
const RANK = { fallback: 0, english: 1, both: 2 } as const;

describe('linesNeeded', () => {
  it('is 0 for an empty string', () => {
    expect(linesNeeded('', 12, 100, FIT.latinCharWidth)).toBe(0);
    expect(linesNeeded('   ', 12, 100, FIT.latinCharWidth)).toBe(0);
  });

  it('wraps word by word', () => {
    // 10 characters per line at width 60, size 10, char width 0.6.
    expect(linesNeeded('aaaa bbbb cccc', 10, 60, 0.6)).toBe(2);
    expect(linesNeeded('aaaaaaaaaa', 10, 60, 0.6)).toBe(1);
  });

  it('counts a word longer than a line as several lines', () => {
    expect(linesNeeded('x'.repeat(40), 10, 60, 0.6)).toBe(4);
    expect(linesNeeded(`ab ${'x'.repeat(40)}`, 10, 60, 0.6)).toBe(5);
  });
});

describe('textHeight', () => {
  it('ignores Arabic vowel marks, which take no width', () => {
    const bare = 'قل هو الله احد';
    const marked = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';
    expect(textHeight(marked, 15, 120, 'arabic')).toBe(textHeight(bare, 15, 120, 'arabic'));
  });

  it('uses the line height of each script', () => {
    expect(textHeight('a', 10, 100, 'latin')).toBeCloseTo(10 * FIT.latinLineHeight);
    expect(textHeight('ا', 10, 100, 'arabic')).toBeCloseTo(10 * FIT.arabicLineHeight);
  });
});

describe('verseTier', () => {
  const longest = verses.reduce((a, b) =>
    (a.arabicText as string).length + a.englishTranslation.length >=
    (b.arabicText as string).length + b.englishTranslation.length
      ? a
      : b,
  );
  const duha = verses.find((v) => v.source.includes('93:4'));

  it('the longest verse in the app at the smallest widget is the invitation', () => {
    expect(verseTier(asState(longest), box(110))).toBe('fallback');
  });

  it('the longest verse is never Arabic and English together, even in a large widget', () => {
    expect(verseTier(asState(longest), box(260))).not.toBe('both');
  });

  // A pair straddling the line at 160 x 160 with today's FIT constants: two
  // Arabic lines plus one English line just exceed the budget; one Arabic line
  // fits. If FIT changes after the phone check, recompute this pair.
  it('decides Arabic and English together right at the edge of the budget', () => {
    const at = (arabicWords: number) => ({
      kicker: 'Your verse today',
      arabic: Array(arabicWords).fill('بببب').join(' '),
      english: 'short line',
      ref: '— X 1:1',
    });
    expect(verseTier(at(3), box(160))).toBe('both');
    expect(verseTier(at(6), box(160))).toBe('english');
  });

  it('a short verse is never the invitation at a normal 2x2 size', () => {
    expect(duha).toBeDefined();
    expect(verseTier(asState(duha as Verse), box(160))).not.toBe('fallback');
  });

  it('Arabic and English together are reachable for a short verse', () => {
    expect(verseTier(asState(duha as Verse), box(300))).toBe('both');
  });

  it('a 120-character Arabic and 130-character English verse is not both at 160', () => {
    const v = { kicker: 'Your verse today', arabic: 'ب'.repeat(120), english: 'word '.repeat(26), ref: '— X 1:1' };
    expect(verseTier(v, box(160))).not.toBe('both');
  });

  it('a bigger widget never gets a poorer version, for every verse in the app', () => {
    const sizes = [110, 140, 170, 200, 260];
    for (const v of verses) {
      const ranks = sizes.map((n) => RANK[verseTier(asState(v), box(n))]);
      for (let i = 1; i < ranks.length; i++) {
        expect([v.source, ranks[i] >= ranks[i - 1]]).toEqual([v.source, true]);
      }
    }
  });
});

describe('titleSize', () => {
  it('picks one of the three sizes for the longest real day title', () => {
    expect([19, 17, 15]).toContain(titleSize('The First Takbir That Changes Everything', box(160)));
  });

  it('drops to the smallest size for a very long title in a small widget', () => {
    expect(titleSize('A title that goes on and on for far longer than any real day title ever would', box(110))).toBe(15);
  });

  it('keeps the largest size for a short title', () => {
    expect(titleSize('Name the Fear', box(160))).toBe(19);
  });
});
