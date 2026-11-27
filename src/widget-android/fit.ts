/**
 * Which version of each text the Android widget draws, chosen without
 * measuring (spec: docs/superpowers/specs/2026-11-27-android-widget-design.md,
 * "Text fitting without measuring").
 *
 * The widget library renders the layout to a picture, and JavaScript cannot
 * measure text. Text that does not fit would be cut silently by the
 * picture's edge. So every choice here is an ESTIMATE meant to err towards the
 * smaller version: a short verse sometimes shows English only when it would
 * have fitted with its Arabic. That is the price of never cutting an ayah
 * (CLAUDE.md, "Quoting Quran Text").
 *
 * The constants are deliberately on the wide side for Noto Serif (Latin) and
 * Amiri Quran (Arabic). They are re-checked on a Samsung (spec, "Phone
 * checks") and may only be relaxed after seeing the real widget.
 */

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
  /** Amiri Quran's tall ascenders and marks need a very tall line. */
  arabicLineHeight: 2.4,
} as const;

/** Arabic combining marks (harakat, Quranic annotation signs): no advance of their own. */
const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭ࣓-ࣿ]/g;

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
  fallback: 17,
} as const;

const inner = (box: WidgetBox) => ({
  width: Math.max(0, box.width - FIT.inset * 2),
  height: Math.max(0, box.height - FIT.inset * 2),
});

/**
 * The richest complete version of a verse that the estimate says fits:
 * Arabic + English, English alone, or the invitation line.
 */
export function verseTier(
  state: { kicker: string; arabic: string; english: string; ref: string },
  box: WidgetBox,
): 'both' | 'english' | 'fallback' {
  const { width, height } = inner(box);
  const fixed =
    textHeight(state.kicker, SIZES.kicker, width, 'latin') + 6 + textHeight(state.ref, SIZES.ref, width, 'latin') + 5;
  const budget = height - fixed;
  const both =
    textHeight(state.arabic, SIZES.arabic, width, 'arabic') +
    4 +
    textHeight(state.english, SIZES.englishWithArabic, width, 'latin');
  if (both <= budget) return 'both';
  if (textHeight(state.english, SIZES.englishAlone, width, 'latin') <= budget) return 'english';
  return 'fallback';
}

/**
 * The Journey day title's size. Reserves two kicker lines (a Journey name can
 * wrap), the day label and the marks row.
 */
export function titleSize(title: string, box: WidgetBox): 19 | 17 | 15 {
  const { width, height } = inner(box);
  const fixed = 2 * SIZES.kicker * FIT.latinLineHeight + 6 + SIZES.dayLabel * FIT.latinLineHeight + 3 + 3 + 8;
  const budget = height - fixed;
  for (const size of [19, 17] as const) {
    if (textHeight(title, size, width, 'latin') <= budget) return size;
  }
  return 15;
}
