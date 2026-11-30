/**
 * Where the prayer widget's words go and at what size (spec: docs/superpowers/
 * specs/2026-11-27-android-prayer-widget-design.md, "Fit").
 *
 * The library draws the widget as a picture, so text past the edge would be
 * cut silently. These rules use `fit.ts`'s pessimistic estimate (0.56 em a
 * character) and are pinned for every prayer, every time and every message at
 * every Samsung size by __tests__/SakinaPrayerWidget.test.tsx.
 */
import type { PrayerWidgetState } from '../services/widget/prayerTimeline';
import { FIT, linesNeeded, type WidgetBox } from './fit';

/** Below this width the words shrink and the minaret moves right (or, for a message, is left out). */
export const SMALL_WIDTH = 140;
/** Space between name and time on one line, dp. */
const NAME_TIME_GAP = 8;
/** Line heights of the stacked name and time, as a fraction of their size. */
export const NAME_LINE = 1.15;
export const TIME_LINE = 1.25;
/**
 * The line under the next prayer's time (2026-11-30): a still copy of the
 * iPhone card's bar, filled from the previous prayer to this one.
 */
export const LINE = { width: 30, height: 3, gap: 2 } as const;
/** The message kicker ("Sakina Pro"): its size, line height and the gap under it. */
export const KICKER = { size: 11, lineHeight: 14, gap: 4 } as const;
const KICKER_HEIGHT = KICKER.lineHeight + KICKER.gap;
const MESSAGE_SIZES = [15, 13, 12] as const;
/** Room kept between a message's last line and the horizon, dp. */
const ABOVE_HORIZON = 22;

export type PrayerTextPlan =
  | { kind: 'prayer'; nameSize: number; timeSize: number; stacked: boolean }
  | { kind: 'message'; kicker: string | null; text: string; size: number };

/** The horizon's y in dp: two-thirds down for a prayer, lower for a message. */
export function prayerHorizon(state: PrayerWidgetState, box: WidgetBox): number {
  return Math.round(box.height * (state.kind === 'prayer' ? 0.733 : 0.8));
}

const estW = (text: string, size: number) => text.length * FIT.latinCharWidth * size;

export function planPrayerText(state: PrayerWidgetState, box: WidgetBox): PrayerTextPlan {
  const inner = box.width - 2 * FIT.inset;

  if (state.kind !== 'prayer') {
    const kicker = state.kind === 'locked' ? state.kicker : null;
    const height = (s: number) =>
      linesNeeded(state.text, s, inner, FIT.latinCharWidth) * s * FIT.latinLineHeight + (kicker ? KICKER_HEIGHT : 0);
    // Above the minaret where it is drawn; below 140 dp it is left out and
    // the words may use the whole box.
    const above = MESSAGE_SIZES.find((s) => height(s) <= prayerHorizon(state, box) - ABOVE_HORIZON);
    const inBox = MESSAGE_SIZES.find((s) => height(s) <= box.height - 2 * FIT.inset);
    const size = above ?? (box.width < SMALL_WIDTH ? inBox : undefined) ?? MESSAGE_SIZES[MESSAGE_SIZES.length - 1];
    return { kind: 'message', kicker, text: state.text, size };
  }

  let [nameSize, timeSize] = box.width >= SMALL_WIDTH ? [21, 17] : [15, 13];
  if (estW(state.name, nameSize) + NAME_TIME_GAP + estW(state.time, timeSize) <= inner) {
    return { kind: 'prayer', nameSize, timeSize, stacked: false };
  }
  const stackedFits = () =>
    estW(state.name, nameSize) <= inner &&
    estW(state.time, timeSize) <= inner &&
    nameSize * NAME_LINE + timeSize * TIME_LINE + LINE.gap + LINE.height <= box.height - 2 * FIT.inset;
  if (!stackedFits()) {
    nameSize -= 2;
    timeSize -= 2;
  }
  return { kind: 'prayer', nameSize, timeSize, stacked: true };
}
