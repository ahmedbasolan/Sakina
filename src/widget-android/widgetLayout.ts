/**
 * What the lantern-row widget draws at a given size, chosen without measuring
 * (spec: docs/superpowers/specs/2026-12-16-android-widget-redesign-design.md,
 * "Layout and fit"). The library draws the widget as a picture, so text past
 * the edge would be cut silently; every choice here uses `fit.ts`'s pessimistic
 * estimate and the first candidate that fits with the safety margin wins.
 *
 * Order of giving way as the box shrinks: the mandala (width), the lantern row,
 * then type steps down. "· Day N" leaves the primary label when the label does
 * not fit the width. Never dropped: the prayer name, the time with its AM/PM and
 * the primary button; never shortened: any word. A message ("no times", "locked")
 * may lose its buttons at the very smallest sizes, because the words come first.
 */
import type { Salah } from '../../supabase/functions/_shared/liveActivityPlan';
import type { PrayerWidgetState } from '../services/widget/prayerTimeline';
import { WIDGET_COPY, WIDGET_URLS, type PrimaryButton, type WidgetButtons } from '../services/widget/widgetState';
import { FIT, linesNeeded, planRows, rowsHeight, type Row, type WidgetBox } from './fit';

/** Width from which the 4×2 layout is drawn; below it the 2×2 layout. */
export const WIDE_FROM = 250;
/** A verse block is drawn only in a box at least this big (spec: "Verse block"). */
export const VERSE_MIN = { width: 250, height: 360 } as const;
/** Below this width the mandala is left out and the side padding narrows. */
const MANDALA_FROM = 140;

/**
 * Padding and the gap between parts: tighter in a box under 130 dp tall (the 110 dp
 * minimum). The top is smaller than the bottom because the first line brings about
 * a third of an em of empty room above its capitals, and the button brings none.
 */
const metricsFor = (box: WidgetBox) => ({
  padX: box.width < MANDALA_FROM ? 12 : 16,
  ...(box.height < 130 ? { padTop: 4, padBottom: 9, gap: 2 } : { padTop: 8, padBottom: 12, gap: 6 }),
});
const BUTTON_GAP = 8;
/**
 * One line of Noto Serif as a TextView draws it: head.yMax to head.yMin, 1.44 em, with
 * font padding on. setLineHeight cannot shrink a single line below that. Assuming less
 * (1.15 and 1.25 until 2026-12-25) squeezed out the gap above the 2×2's button.
 * widgetLayout.test.ts holds this, and the widths below, to the bundled file.
 */
export const FONT_LINE = 1.44;
/** The lanterns, as the approved mockup draws them: the lit one is the one thing to see in the row. */
export const LANTERN = { lit: { width: 19.2, height: 24 }, rest: { width: 13.6, height: 17 }, gap: 2, rule: { width: 17, height: 2 }, initial: 11 } as const;
/** The lantern row: the lit lantern's slot, a gap and the gold rule; on the 4×2 the initials' line under them. */
const lanternRowHeight = (initials: boolean) =>
  LANTERN.lit.height + LANTERN.gap + LANTERN.rule.height + (initials ? LANTERN.initial * FONT_LINE : 0);
/** The one lit lantern a message carries: beside the words on the 4×2, above them on the 2×2. */
export const MESSAGE_LANTERN = {
  wide: { width: 38.4, height: 48, gap: 16, text: 17 },
  small: { width: 28.8, height: 36, gap: 8, text: 15 },
} as const;
const KICKER = { size: 11, line: 1.3, gap: 4 } as const;
/** Noto Serif SemiBold: digits are 0.563 em, the colon 0.297, "AM" 0.84 a letter. */
const DIGIT_EM = 0.62;
const COLON_EM = 0.3;
const CAPITAL_EM = 0.85;
/** The widest prayer name is Dhuhr, 0.644 em a letter. */
const NAME_EM = 0.65;
/** A button label's letters are at most 0.561 em on average (Journey); its spaces and dot are about 0.27. */
const LABEL_EM = 0.58;
const LABEL_SPACE_EM = 0.3;
const BUTTON_PAD = 12;
const BUTTON_ICON = 14 + 5;

interface TypeStep { name: number; time: number; ampm: number }
const TYPE_STEPS: Record<'wide' | 'small', TypeStep[]> = {
  wide: [{ name: 20, time: 40, ampm: 14 }, { name: 20, time: 34, ampm: 13 }, { name: 20, time: 30, ampm: 13 }, { name: 18, time: 26, ampm: 12 }, { name: 16, time: 22, ampm: 11 }],
  small: [{ name: 20, time: 38, ampm: 14 }, { name: 20, time: 34, ampm: 13 }, { name: 20, time: 30, ampm: 13 }, { name: 18, time: 26, ampm: 12 }, { name: 16, time: 22, ampm: 11 }],
};
const BUTTON_HEIGHTS = { wide: [48, 44, 40, 36], small: [44, 40, 36] } as const;
const MESSAGE_SIZES = [15, 13, 12] as const;

export type ButtonId = PrimaryButton;

export interface ButtonSpec {
  id: ButtonId;
  label: string;
  url: string;
  primary: boolean;
}

export interface ButtonRow {
  specs: ButtonSpec[];
  height: number;
  textSize: number;
  icons: boolean;
}

interface PlanBase {
  layout: 'wide' | 'small';
  padX: number;
  padTop: number;
  padBottom: number;
  /** Gap between the parts, dp. */
  gap: number;
  /** Width left for content, dp. */
  contentWidth: number;
  mandala: boolean;
  buttons: ButtonRow;
}

export type WidgetPlan =
  | (PlanBase & {
      kind: 'prayer';
      name: Salah;
      time: string;
      nameSize: number;
      timeSize: number;
      ampmSize: number;
      stacked: boolean;
      lanterns: boolean;
      /** F D A M I under the lanterns: the 4×2 only, the 2×2 gives their room to the lanterns. */
      initials: boolean;
      /** The planned verse block (rows from `fit.ts`), or null. */
      verse: Row[] | null;
    })
  | (PlanBase & { kind: 'message'; kicker: string | null; text: string; size: number; lantern: boolean });

const NO_BUTTONS: ButtonRow = { specs: [], height: 0, textSize: 13, icons: false };

export const labelWidth = (label: string, size: number) =>
  [...label].reduce((sum, c) => sum + (c === ' ' || c === '·' ? LABEL_SPACE_EM : LABEL_EM), 0) * size;
export const nameWidth = (name: string, size: number) => name.length * NAME_EM * size;

/** "12:08 PM" as digits and AM/PM; any other shape is treated as all digits. */
function splitTime(time: string): { clock: string; ampm: string } {
  const m = /^(\d{1,2}:\d{2})\s*([AaPp][Mm])?$/.exec(time.trim());
  return m ? { clock: m[1], ampm: m[2] ?? '' } : { clock: time.trim(), ampm: '' };
}
export { splitTime };

export function timeWidth(time: string, size: number, ampmSize: number): number {
  const { clock, ampm } = splitTime(time);
  const colons = (clock.match(/:/g) ?? []).length;
  const digits = clock.length - colons;
  const main = digits * DIGIT_EM * size + colons * COLON_EM * size;
  return ampm ? main + 4 + ampm.length * CAPITAL_EM * ampmSize : main;
}

const FIRST_LABEL = { checkIn: 'Check in', reflect: 'Reflect' } as const;
const FIRST_URL = { checkIn: WIDGET_URLS.checkIn, reflect: WIDGET_URLS.reflect } as const;

function buttonRow(layout: 'wide' | 'small', b: WidgetButtons, contentWidth: number, height: number): ButtonRow {
  if (layout === 'wide') {
    const first: ButtonSpec = { id: b.first, label: FIRST_LABEL[b.first], url: FIRST_URL[b.first], primary: b.primary === b.first };
    const specs: ButtonSpec[] = [
      first,
      { id: 'journey', label: 'Journey', url: WIDGET_URLS.journey, primary: b.primary === 'journey' },
      { id: 'verse', label: 'Verse', url: WIDGET_URLS.verse, primary: b.primary === 'verse' },
    ];
    const each = (contentWidth - 2 * BUTTON_GAP) / 3 - BUTTON_PAD;
    const fits = (size: number, icons: boolean) =>
      specs.every((s) => labelWidth(s.label, size) <= each - (icons ? BUTTON_ICON : 0));
    const [textSize, icons] = fits(14, true) ? [14, true] : fits(14, false) ? [14, false] : fits(13, false) ? [13, false] : [12, false];
    return { specs, height, textSize, icons };
  }
  const id: ButtonId = b.primary;
  const base =
    id === 'checkIn' ? FIRST_LABEL.checkIn : id === 'reflect' ? FIRST_LABEL.reflect : id === 'journey' ? 'Journey' : 'Verse';
  const url = id === 'checkIn' ? WIDGET_URLS.checkIn : id === 'reflect' ? WIDGET_URLS.reflect : id === 'journey' ? WIDGET_URLS.journey : WIDGET_URLS.verse;
  const withDay = id === 'journey' && b.journeyDay !== null ? `Journey · Day ${b.journeyDay}` : null;
  // Give way in this order: one step of type, then the icon, then the day. The icon is decoration; the day is content.
  const tries: { label: string; size: number; icons: boolean }[] = [];
  if (withDay) for (const icons of [true, false]) for (const size of [13, 12]) tries.push({ label: withDay, size, icons });
  tries.push({ label: base, size: 13, icons: true }, { label: base, size: 13, icons: false });
  const pick =
    tries.find((t) => labelWidth(t.label, t.size) <= contentWidth - BUTTON_PAD - (t.icons ? BUTTON_ICON : 0)) ??
    tries[tries.length - 1];
  return { specs: [{ id, label: pick.label, url, primary: true }], height, textSize: pick.size, icons: pick.icons };
}

/** Candidate (type step, lanterns on, button height), richest first. */
function prayerCandidates(layout: 'wide' | 'small') {
  const steps = TYPE_STEPS[layout];
  const heights = BUTTON_HEIGHTS[layout];
  // The lantern row is half the design: shrink the time two steps, and the button one, before giving the row up.
  const list: { step: TypeStep; lanterns: boolean; bh: number }[] = [
    ...steps.slice(0, 3).flatMap((step) => heights.slice(0, 2).map((bh) => ({ step, lanterns: true, bh }))),
    { step: steps[0], lanterns: false, bh: heights[0] },
  ];
  for (const step of steps.slice(1)) list.push({ step, lanterns: false, bh: heights[0] });
  for (const bh of heights.slice(1)) list.push({ step: steps[steps.length - 1], lanterns: false, bh });
  return list;
}

function prayerHeader(stacked: boolean, step: TypeStep): number {
  return (stacked ? step.name + step.time : Math.max(step.name, step.time)) * FONT_LINE;
}

function verseRows(b: WidgetButtons, contentWidth: number, freeHeight: number): Row[] | null {
  if (!b.verse) return null;
  const state = { kind: 'verse' as const, kicker: WIDGET_COPY.verseKicker, ...b.verse, url: WIDGET_URLS.verse };
  // planRows removes `FIT.inset` from each side itself; give it the box that leaves exactly this room.
  return planRows(state, { width: contentWidth + 2 * FIT.inset, height: Math.max(0, freeHeight) + 2 * FIT.inset });
}

function planPrayer(state: Extract<PrayerWidgetState, { kind: 'prayer' }>, b: WidgetButtons, box: WidgetBox): WidgetPlan {
  const layout = box.width >= WIDE_FROM ? 'wide' : 'small';
  const { padX, padTop, padBottom, gap } = metricsFor(box);
  const contentWidth = box.width - 2 * padX;
  const room = box.height - FIT.safety;
  const stacked = layout === 'small';
  const initials = layout === 'wide';
  const heightOf = ({ step, lanterns, bh }: { step: TypeStep; lanterns: boolean; bh: number }) =>
    padTop + padBottom + prayerHeader(stacked, step) + (lanterns ? gap + lanternRowHeight(initials) : 0) + gap + bh;
  const candidates = prayerCandidates(layout);
  const chosen =
    candidates.find((candidate) => {
      const { step, lanterns } = candidate;
      const line = timeWidth(state.time, step.time, step.ampm);
      const nameW = nameWidth(state.name, step.name);
      const widthOk = stacked ? Math.max(nameW, line) <= contentWidth : nameW + 12 + line <= contentWidth;
      const lanternsOk = !lanterns || contentWidth / 5 >= LANTERN.lit.width;
      return widthOk && lanternsOk && heightOf(candidate) <= room;
    }) ?? candidates[candidates.length - 1];
  const { step, lanterns, bh } = chosen;
  const used = heightOf(chosen);
  const verse =
    layout === 'wide' && box.width >= VERSE_MIN.width && box.height >= VERSE_MIN.height
      ? verseRows(b, contentWidth, room - used - gap)
      : null;
  return {
    kind: 'prayer', layout, padX, padTop, padBottom, gap, contentWidth, mandala: box.width >= MANDALA_FROM, name: state.name, time: state.time,
    nameSize: step.name, timeSize: step.time, ampmSize: step.ampm, stacked, lanterns, initials, verse,
    buttons: buttonRow(layout, b, contentWidth, bh),
  };
}

/** Height of a message's words and lantern, without padding or buttons, dp. */
function messageHeight(layout: 'wide' | 'small', m: { kicker: string | null; text: string; size: number; lantern: boolean }, contentWidth: number): number {
  const lantern = MESSAGE_LANTERN[layout];
  const beside = layout === 'wide' && m.lantern;
  const width = contentWidth - (beside ? lantern.width + lantern.gap : 0);
  const words =
    (m.kicker ? KICKER.size * KICKER.line + KICKER.gap : 0) +
    linesNeeded(m.text, m.size, width, FIT.latinCharWidth) * m.size * FIT.latinLineHeight;
  if (!m.lantern) return words;
  return beside ? Math.max(lantern.height, words) : lantern.height + lantern.gap + words;
}

function planMessage(state: Exclude<PrayerWidgetState, { kind: 'prayer' }>, b: WidgetButtons, box: WidgetBox): WidgetPlan {
  const layout = box.width >= WIDE_FROM ? 'wide' : 'small';
  const { padX, padTop, padBottom, gap } = metricsFor(box);
  const contentWidth = box.width - 2 * padX;
  const room = box.height - FIT.safety;
  const kicker = state.kind === 'locked' ? state.kicker : null;
  const heights = BUTTON_HEIGHTS[layout];
  const keepsButtons = state.kind !== 'locked';
  // The lantern is there only with the words at full size: it goes before they shrink or lose their buttons.
  const candidates: { size: number; bh: number; lantern: boolean }[] = [
    { size: MESSAGE_LANTERN[layout].text, bh: keepsButtons ? heights[0] : 0, lantern: true },
  ];
  if (keepsButtons) {
    for (const size of MESSAGE_SIZES) candidates.push({ size, bh: heights[0], lantern: false });
    for (const bh of heights.slice(1)) candidates.push({ size: 12, bh, lantern: false });
  }
  for (const size of MESSAGE_SIZES) candidates.push({ size, bh: 0, lantern: false });
  const need = ({ size, bh, lantern }: (typeof candidates)[number]) =>
    padTop + padBottom + messageHeight(layout, { kicker, text: state.text, size, lantern }, contentWidth) + (bh ? gap + bh : 0);
  const { size, bh, lantern } = candidates.find((c) => need(c) <= room) ?? candidates[candidates.length - 1];
  return {
    kind: 'message', layout, padX, padTop, padBottom, gap, contentWidth, mandala: box.width >= MANDALA_FROM, kicker, text: state.text, size, lantern,
    buttons: bh ? buttonRow(layout, b, contentWidth, bh) : NO_BUTTONS,
  };
}

export function planWidget(state: PrayerWidgetState, buttons: WidgetButtons, box: WidgetBox): WidgetPlan {
  return state.kind === 'prayer' ? planPrayer(state, buttons, box) : planMessage(state, buttons, box);
}

/** The plan's estimated size, dp: what the tests hold against the box. */
export function estimatePlan(plan: WidgetPlan): { width: number; height: number } {
  const buttons = plan.buttons.specs.length
    ? plan.buttons.height + plan.gap
    : 0;
  const buttonsWidth = plan.buttons.specs.length
    ? plan.buttons.specs.length * (Math.max(...plan.buttons.specs.map((s) => labelWidth(s.label, plan.buttons.textSize))) + BUTTON_PAD + (plan.buttons.icons ? BUTTON_ICON : 0)) +
      (plan.buttons.specs.length - 1) * BUTTON_GAP
    : 0;
  if (plan.kind === 'message') {
    const beside = plan.lantern && plan.layout === 'wide' ? MESSAGE_LANTERN.wide.width + MESSAGE_LANTERN.wide.gap : 0;
    const longest = Math.max(...plan.text.split(/\s+/).map((w) => w.length * FIT.latinCharWidth * plan.size), 0);
    return { width: 2 * plan.padX + Math.max(beside + longest, buttonsWidth), height: plan.padTop + plan.padBottom + messageHeight(plan.layout, plan, plan.contentWidth) + buttons };
  }
  const step = { name: plan.nameSize, time: plan.timeSize, ampm: plan.ampmSize };
  const line = timeWidth(plan.time, plan.timeSize, plan.ampmSize);
  const nameW = nameWidth(plan.name, plan.nameSize);
  const headerWidth = plan.stacked ? Math.max(nameW, line) : nameW + 12 + line;
  const verse = plan.verse ? plan.gap + rowsHeight(plan.verse, plan.contentWidth) : 0;
  const height = plan.padTop + plan.padBottom + prayerHeader(plan.stacked, step) + (plan.lanterns ? plan.gap + lanternRowHeight(plan.initials) : 0) + verse + buttons;
  return { width: 2 * plan.padX + Math.max(headerWidth, buttonsWidth), height };
}
