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
import { FIT, linesNeeded, planRows, rowsHeight, textHeight, titleSize, verseTier, type WidgetBox } from '../fit';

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

const longest = verses.reduce((a, b) =>
  (a.arabicText as string).length + a.englishTranslation.length >=
  (b.arabicText as string).length + b.englishTranslation.length
    ? a
    : b,
);

describe('verseTier', () => {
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

describe('every state fits every size (review 2026-11-27: only the verse was checked)', () => {
  const { STATIC_SPIRITUAL_PATHS } = jest.requireActual('../../data/staticPaths');
  const { widgetStateFor, LOCKED_STATE } = jest.requireActual('../../services/widget/widgetState');
  const longestRef = verses.reduce((a, b) => (a.source.length >= b.source.length ? a : b)).source;
  const titles = (STATIC_SPIRITUAL_PATHS as { title: string; dailySteps: { title: string }[] }[]).flatMap((p) =>
    p.dailySteps.map((s) => ({ path: p.title, day: s.title })),
  );
  const longestTitle = titles.reduce((a, b) => (a.day.length >= b.day.length ? a : b));
  const longestPath = titles.reduce((a, b) => (a.path.length >= b.path.length ? a : b));
  const TODAY = '2026-11-12';
  const base = {
    pro: true,
    cardOn: false,
    checkIn: { dateKey: TODAY, question: 'Q?', source: longestRef },
    mood: null,
    daily: [{ arabic: longest.arabicText, english: longest.englishTranslation, ref: longestRef, dateKey: TODAY }],
    journey: { title: longestPath.path, day: 3, of: 7, dayTitle: longestTitle.day, doneOn: null },
  };
  const states = [
    LOCKED_STATE,
    widgetStateFor({ ...base, checkIn: null }, TODAY, 'morning'),
    widgetStateFor({ ...base, checkIn: null, journey: null }, TODAY, 'afternoon'),
    widgetStateFor({ ...base, checkIn: null, journey: null }, TODAY, 'evening'),
    widgetStateFor(base, TODAY, 'afternoon'),
    widgetStateFor({ ...base, journey: { ...base.journey, title: null, dayTitle: null } }, TODAY, 'afternoon'),
    widgetStateFor({ ...base, journey: null }, TODAY, 'morning'),
    widgetStateFor({ ...base, cardOn: true, journey: null }, TODAY, 'evening'),
    ...verses.slice(0, 40).map((v) =>
      widgetStateFor(
        { ...base, journey: null, daily: [{ arabic: v.arabicText as string, english: v.englishTranslation, ref: v.source, dateKey: TODAY }] },
        TODAY,
        'morning',
      ),
    ),
  ];

  it.each([110, 120, 140, 160, 180, 220, 320])('at %i dp, with the longest real references and titles', (n) => {
    const b = box(n);
    const inner = n - FIT.inset * 2;
    for (const state of states) {
      const rows = planRows(state, b);
      expect([state.kind, rowsHeight(rows, inner) + FIT.safety <= inner]).toEqual([state.kind, true]);
    }
  });

  it('never drops or shortens the main text of a state', () => {
    for (const state of states) {
      for (const n of [110, 160, 320]) {
        const shown = planRows(state, box(n))
          .filter((r) => r.type === 'text')
          .map((r) => (r as { text: string }).text);
        const main =
          state.kind === 'verse'
            ? [state.english, state.fallback]
            : state.kind === 'journey'
              ? [state.title]
              : state.kind === 'locked' || state.kind === 'gentle' || state.kind === 'checkin' || state.kind === 'reflection'
                ? [state.text]
                : [];
        expect([state.kind, main.some((t) => shown.includes(t))]).toEqual([state.kind, true]);
      }
    }
  });
});

// titleSize reads the plan, which counts a two-line Journey name above the
// title (the old estimate measured the title alone and was replaced in review).
describe('titleSize', () => {
  it('steps the longest real day title down rather than cutting it', () => {
    expect([17, 15, 13]).toContain(titleSize('The First Takbir That Changes Everything', box(160)));
  });

  it('drops to the last-resort size for a very long title in a small widget', () => {
    expect(titleSize('A title that goes on and on for far longer than any real day title ever would', box(110))).toBe(12);
  });

  it('keeps the largest size for a short title', () => {
    expect(titleSize('Name the Fear', box(160))).toBe(19);
  });
});
