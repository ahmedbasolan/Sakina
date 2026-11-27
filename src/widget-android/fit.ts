/**
 * How the Android widget lays out each state, chosen without measuring (spec:
 * docs/superpowers/specs/2026-11-27-android-widget-design.md, "Text fitting
 * without measuring").
 *
 * The widget library renders the layout to a picture, and JavaScript cannot
 * measure text. Text past the edge would be cut silently by the picture. So
 * every state is planned the same way: a list of candidate layouts, richest
 * first, and the first whose ESTIMATED height (plus a safety margin) fits the
 * widget is drawn. Later candidates use smaller text, then drop the small
 * label and reference lines — never the verse, the question's invitation or
 * a title, and never shortening any text (CLAUDE.md, "Quoting Quran Text").
 * The last candidate of every state is small enough for the smallest box the
 * tests check (110 dp).
 *
 * The constants err wide. Latin: Noto Serif's measured average advance over
 * all 286 English verse texts is 0.479 em per character (widest verse 0.532);
 * 0.56 is used. Arabic: Amiri Quran's own line metrics come to ~2.45 em plus
 * font padding, so 2.5 is used, and vowel marks are not counted as width. They
 * are re-checked on a Samsung and may only be relaxed after seeing the widget.
 */
import type { WidgetState } from '../services/widget/widgetState';

export interface WidgetBox {
  /** dp, from the library's widgetInfo. */
  width: number;
  height: number;
}

export const FIT = {
  /** Content inset on every side, dp. */
  inset: 14,
  /** Average advance per character, as a fraction of the font size. */
  latinCharWidth: 0.56,
  /** Per Arabic base letter (vowel marks are not counted). */
  arabicCharWidth: 0.6,
  latinLineHeight: 1.4,
  /** Amiri Quran's ascent + descent (~2.45 em) and font padding. */
  arabicLineHeight: 2.5,
  /** Extra room kept free under every layout, dp. */
  safety: 4,
} as const;

/** Arabic combining marks (harakat, Quranic annotation signs): no advance of their own. */
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-ۭ࣓-ࣿ]/g;

/** Lines `text` needs at `fontSize` in `widthDp`, wrapping word by word. */
export function linesNeeded(text: string, fontSize: number, widthDp: number, charWidth: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const perLine = Math.max(1, Math.floor(widthDp / (fontSize * charWidth)));
  let lines = 1;
  let used = 0;
  for (const word of words) {
    const w = word.length;
    if (w > perLine) {
      // A word longer than a line breaks across lines on its own.
      if (used > 0) lines += 1;
      lines += Math.ceil(w / perLine) - 1;
      used = w % perLine || perLine;
      continue;
    }
    const need = used === 0 ? w : used + 1 + w;
    if (need <= perLine) {
      used = need;
    } else {
      lines += 1;
      used = w;
    }
  }
  return lines;
}

/** Estimated height of `text` in dp. */
export function textHeight(text: string, fontSize: number, widthDp: number, kind: 'latin' | 'arabic'): number {
  if (kind === 'arabic') {
    const bare = text.replace(ARABIC_MARKS, '');
    return linesNeeded(bare, fontSize, widthDp, FIT.arabicCharWidth) * fontSize * FIT.arabicLineHeight;
  }
  return linesNeeded(text, fontSize, widthDp, FIT.latinCharWidth) * fontSize * FIT.latinLineHeight;
}

/** Sizes the layout uses (spec, "What each state looks like"). */
export const SIZES = {
  kicker: 11.5,
  ref: 11,
  arabic: 15,
  englishWithArabic: 12,
  englishAlone: 13,
  dayLabel: 12,
} as const;

export type TextRole = 'kicker' | 'kickerGold' | 'headline' | 'body' | 'arabic' | 'ref' | 'dayLabel';

/** One row of a planned layout, top to bottom. */
export type Row =
  | { type: 'text'; key: string; role: TextRole; text: string; size: number }
  | { type: 'gap'; key: string; h: number }
  /** Takes the free space; `min` is the least it ever is. */
  | { type: 'spacer'; key: string; min: number }
  /** The Journey's day marks: 3 dp high, 8 dp above. */
  | { type: 'marks'; key: string; day: number; of: number };

const MARKS_HEIGHT = 11;

/** Estimated height of `rows` at `widthDp` (content width). Spacers count at their minimum. */
export function rowsHeight(rows: Row[], widthDp: number): number {
  let h = 0;
  for (const row of rows) {
    if (row.type === 'text') h += textHeight(row.text, row.size, widthDp, row.role === 'arabic' ? 'arabic' : 'latin');
    else if (row.type === 'gap') h += row.h;
    else if (row.type === 'spacer') h += row.min;
    else h += MARKS_HEIGHT;
  }
  return h;
}

const text = (key: string, role: TextRole, value: string, size: number): Row => ({
  type: 'text',
  key,
  role,
  text: value,
  size,
});
const gap = (key: string, h: number): Row => ({ type: 'gap', key, h });
const spacer = (key: string, min = 0): Row => ({ type: 'spacer', key, min });
const HEADLINE_STEPS = [17, 15, 13] as const;
/** The last resort: the main line alone, at 12, centred. Fits 110 dp for every real text. */
const LAST_RESORT = 12;

/** Candidate layouts for a state, richest first; the last always fits 110 dp. */
function candidates(state: WidgetState): Row[][] {
  const main = state.kind === 'verse' ? state.fallback : state.kind === 'journey' ? state.title : state.text;
  return [...richer(state), [spacer('s1'), text('t', 'headline', main, LAST_RESORT), spacer('s2')]];
}

function richer(state: WidgetState): Row[][] {
  switch (state.kind) {
    case 'locked': {
      const full = (s: number) => [text('k', 'kickerGold', state.kicker, SIZES.kicker), spacer('s1', 6), text('t', 'headline', state.text, s), spacer('s2', 6)];
      return [...HEADLINE_STEPS.map(full), [spacer('s1'), text('t', 'headline', state.text, 13), spacer('s2')]];
    }
    case 'checkin': {
      const full = (s: number) => [spacer('s'), text('t', 'headline', state.text, s), gap('g', 6), text('sub', 'kicker', state.sub, SIZES.kicker)];
      return [...[19, 17, 15, 13].map(full), [spacer('s'), text('t', 'headline', state.text, 13)]];
    }
    case 'gentle':
      return HEADLINE_STEPS.map((s) => [spacer('s'), text('t', 'headline', state.text, s)]);
    case 'journey': {
      const marks: Row[] = state.day >= 1 && state.of >= 1 && state.of <= 14 ? [{ type: 'marks', key: 'm', day: state.day, of: state.of }] : [];
      const full = (s: number, withMarks: boolean) => [
        text('k', 'kicker', state.kicker, SIZES.kicker),
        spacer('s', 6),
        text('d', 'dayLabel', state.dayLabel, SIZES.dayLabel),
        gap('g', 3),
        text('t', 'headline', state.title, s),
        ...(withMarks ? marks : []),
      ];
      return [
        ...[19, 17, 15, 13].map((s) => full(s, true)),
        full(13, false),
        [text('d', 'dayLabel', state.dayLabel, SIZES.dayLabel), gap('g', 3), text('t', 'headline', state.title, 13)],
        [text('t', 'headline', state.title, 13)],
      ];
    }
    case 'verse': {
      const framed = (body: Row[]) => [text('k', 'kicker', state.kicker, SIZES.kicker), spacer('s1', 6), ...body, gap('g1', 5), text('r', 'ref', state.ref, SIZES.ref), spacer('s2')];
      return [
        framed([text('ar', 'arabic', state.arabic, SIZES.arabic), gap('g0', 4), text('en', 'body', state.english, SIZES.englishWithArabic)]),
        framed([text('en', 'body', state.english, SIZES.englishAlone)]),
        ...HEADLINE_STEPS.map((s) => framed([text('fb', 'headline', state.fallback, s)])),
        [spacer('s1'), text('fb', 'headline', state.fallback, 13), gap('g1', 5), text('r', 'ref', state.ref, SIZES.ref), spacer('s2')],
        [spacer('s1'), text('fb', 'headline', state.fallback, 13), spacer('s2')],
      ];
    }
    case 'reflection': {
      const full = (s: number) => [text('k', 'kicker', state.kicker, SIZES.kicker), spacer('s1', 6), text('t', 'headline', state.text, s), spacer('s2', 6), text('r', 'ref', state.ref, SIZES.ref)];
      return [
        ...HEADLINE_STEPS.map(full),
        [spacer('s1'), text('t', 'headline', state.text, 13), spacer('s2', 6), text('r', 'ref', state.ref, SIZES.ref)],
        [spacer('s1'), text('t', 'headline', state.text, 13), spacer('s2')],
      ];
    }
  }
}

const inner = (box: WidgetBox) => ({
  width: Math.max(0, box.width - FIT.inset * 2),
  height: Math.max(0, box.height - FIT.inset * 2),
});

/** The richest candidate whose estimated height, plus the safety margin, fits. */
export function planRows(state: WidgetState, box: WidgetBox): Row[] {
  const { width, height } = inner(box);
  const all = candidates(state);
  return all.find((rows) => rowsHeight(rows, width) + FIT.safety <= height) ?? all[all.length - 1];
}

/** Which version of a verse the plan draws. */
export function verseTier(
  state: { kicker: string; arabic: string; english: string; ref: string; fallback?: string },
  box: WidgetBox,
): 'both' | 'english' | 'fallback' {
  const rows = planRows(
    { kind: 'verse', url: '', fallback: state.fallback ?? '', ...state } as WidgetState,
    box,
  );
  if (rows.some((r) => r.type === 'text' && r.role === 'arabic')) return 'both';
  if (rows.some((r) => r.type === 'text' && r.key === 'en')) return 'english';
  return 'fallback';
}

/** The Journey day title's size in the plan for this box. */
export function titleSize(title: string, box: WidgetBox): number {
  const rows = planRows(
    { kind: 'journey', kicker: 'A Journey name that wraps onto two lines', dayLabel: 'Day 3 of 7', title, day: 3, of: 7, url: '' },
    box,
  );
  const row = rows.find((r) => r.type === 'text' && r.key === 't');
  return row && row.type === 'text' ? row.size : 13;
}
