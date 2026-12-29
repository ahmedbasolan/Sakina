/**
 * What the lantern-row widget shows at each size and what gives way as the box
 * shrinks (spec: docs/superpowers/specs/2026-12-16-android-widget-redesign-
 * design.md, "Layout and fit"). The planner never measures text: it uses
 * fit.ts's pessimistic estimate, and these tests hold it to that estimate.
 *
 * What this does NOT catch: whether the estimate is pessimistic enough for the
 * real fonts on a real Samsung (that is the phone check), or how any of it looks.
 */
import type { Salah } from '../../../supabase/functions/_shared/liveActivityPlan';
import { quranContent } from '../../data/quranData';
import type { PrayerWidgetState } from '../../services/widget/prayerTimeline';
import { DEFAULT_BUTTONS, WIDGET_COPY, WIDGET_URLS, type WidgetButtons } from '../../services/widget/widgetState';
import { FIT, type WidgetBox } from '../fit';
import { LANTERN_ORDER } from '../lantern';
import { fontMetrics } from '../testing/fontMetrics';
import { FONT_LINE, VERSE_MIN, estimatePlan, labelWidth, nameWidth, planWidget, timeWidth, type WidgetPlan } from '../widgetLayout';

const box = (width: number, height: number): WidgetBox => ({ width, height });
const MIN = box(110, 110);
const SMALL = box(168, 186);
const WIDE = box(357, 186);
const TALL = box(357, 372);
const BOXES = [MIN, box(128, 150), SMALL, box(250, 110), box(250, 186), WIDE, box(357, 110), TALL, box(168, 372)];

const prayer = (name: Salah, time: string): PrayerWidgetState =>
  ({ kind: 'prayer', name, time, url: 'sakina://prayer-times' });
const TIMES = ['05:01', '12:08', '15:22', '23:59', '12:08 PM', '10:58 PM', '5:44 PM'];
const buttons = (over: Partial<WidgetButtons> = {}): WidgetButtons => ({ ...DEFAULT_BUTTONS, ...over });
const asPrayer = (plan: WidgetPlan) => {
  if (plan.kind !== 'prayer') throw new Error('expected a prayer plan');
  return plan;
};

describe('planWidget: layout and buttons', () => {
  it('uses the 4×2 layout from 250 dp wide: three buttons, 48 dp high, in slot order', () => {
    const plan = asPrayer(planWidget(prayer('Asr', '3:14 PM'), buttons({ journeyDay: 3, primary: 'journey' }), WIDE));
    expect(plan.layout).toBe('wide');
    expect(plan.buttons.height).toBe(48);
    expect(plan.buttons.specs.map((b) => b.id)).toEqual(['checkIn', 'journey', 'verse']);
    expect(plan.buttons.specs.map((b) => b.label)).toEqual(['Check in', 'Journey', 'Verse']);
    expect(plan.buttons.specs.map((b) => b.primary)).toEqual([false, true, false]);
    expect(plan.buttons.specs.map((b) => b.url)).toEqual([WIDGET_URLS.checkIn, WIDGET_URLS.journey, WIDGET_URLS.verse]);
  });

  it('uses the 2×2 layout below 250: one button, the primary, 44 dp high', () => {
    const plan = asPrayer(planWidget(prayer('Asr', '3:14 PM'), buttons({ journeyDay: 3, primary: 'journey' }), SMALL));
    expect(plan.layout).toBe('small');
    expect(plan.buttons.height).toBe(44);
    expect(plan.buttons.specs).toEqual([
      { id: 'journey', label: 'Journey · Day 3', url: WIDGET_URLS.journey, primary: true },
    ]);
  });

  it('puts Reflect in slot 1 once there is a question, and makes it the primary in the evening', () => {
    const plan = asPrayer(planWidget(prayer('Isha', '8:30 PM'), buttons({ first: 'reflect', primary: 'reflect' }), WIDE));
    expect(plan.buttons.specs[0]).toEqual({ id: 'reflect', label: 'Reflect', url: WIDGET_URLS.reflect, primary: true });
  });

  it('says plain Journey when no day is showing, and drops "· Day N" before anything else as the box narrows', () => {
    const label = (b: WidgetButtons, at: WidgetBox) => asPrayer(planWidget(prayer('Asr', '3:14 PM'), b, at)).buttons.specs[0].label;
    expect(label(buttons({ primary: 'journey' }), SMALL)).toBe('Journey');
    expect(label(buttons({ journeyDay: 3, primary: 'journey' }), SMALL)).toBe('Journey · Day 3');
    // Two digits: the type steps down before the compass icon goes, and the icon before the day.
    expect(label(buttons({ journeyDay: 14, primary: 'journey' }), SMALL)).toBe('Journey · Day 14');
    expect(asPrayer(planWidget(prayer('Asr', '3:14 PM'), buttons({ journeyDay: 14, primary: 'journey' }), SMALL)).buttons).toMatchObject({ icons: true, textSize: 12 });
    expect(asPrayer(planWidget(prayer('Asr', '3:14 PM'), buttons({ journeyDay: 3, primary: 'journey' }), SMALL)).buttons).toMatchObject({ icons: true, textSize: 13 });
    expect(label(buttons({ journeyDay: 3, primary: 'journey' }), box(120, 186))).toBe('Journey');
  });

  // Android's setLineHeight does not shrink a single line below the font's own (1.44 em), so the
  // planner shrinks the time one step before it gives the lanterns up.
  it('keeps the lantern row at the two reference sizes, the time at 40 on the wide one and 34 on the small', () => {
    for (const ref of [SMALL, WIDE]) {
      const plan = asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons(), ref));
      expect(plan.lanterns).toBe(true);
      expect(plan.stacked).toBe(ref === SMALL);
      expect(estimatePlan(plan).height).toBeLessThanOrEqual(ref.height);
    }
    expect(asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons(), WIDE)).timeSize).toBe(40);
    expect(asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons(), SMALL)).timeSize).toBe(34);
  });

  it('keeps the lanterns on a 4×2 with shorter rows (170 dp): the time and 4 dp of button give way first', () => {
    const plan = asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons(), box(357, 170)));
    expect([plan.lanterns, plan.timeSize, plan.buttons.height]).toEqual([true, 30, 44]);
  });

  it('gives way in the spec order at 110 × 110: mandala, then lanterns, then type — never the name, time or primary button', () => {
    const plan = asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons({ journeyDay: 3, primary: 'journey' }), MIN));
    expect(plan.mandala).toBe(false);
    expect(plan.lanterns).toBe(false);
    expect(plan.timeSize).toBeLessThan(38);
    expect(plan.buttons.specs.filter((b) => b.primary)).toHaveLength(1);
    expect(asPrayer(planWidget(prayer('Maghrib', '12:08 PM'), buttons(), SMALL)).mandala).toBe(true);
  });

  it('lists the five lanterns in order for the drawing', () => {
    expect(LANTERN_ORDER).toHaveLength(5);
  });
});

describe('planWidget: fit (Review Focus 3)', () => {
  const NAMES = LANTERN_ORDER;
  const variants: WidgetButtons[] = [
    buttons(),
    buttons({ journeyDay: 14, primary: 'journey' }),
    buttons({ first: 'reflect', primary: 'reflect' }),
    buttons({ primary: 'checkIn' }),
    buttons({ primary: 'verse' }),
  ];

  it.each(BOXES.map((b) => [`${b.width}×${b.height}`, b] as const))(
    'every prayer, time and button label fits %s by the estimate',
    (_label, b) => {
      for (const name of NAMES) {
        for (const time of TIMES) {
          for (const v of variants) {
            const plan = planWidget(prayer(name, time), v, b);
            const est = estimatePlan(plan);
            expect(est.height + FIT.safety).toBeLessThanOrEqual(b.height);
            expect(est.width).toBeLessThanOrEqual(b.width);
            expect(plan.kind).toBe('prayer');
            expect(plan.buttons.specs.some((s) => s.primary)).toBe(true);
          }
        }
      }
    },
  );

  it('fits every message, with its buttons where they stay, at every size', () => {
    const messages: PrayerWidgetState[] = [
      { kind: 'noTimes', text: 'Open Sakina to update prayer times.' },
      { kind: 'noLocation', text: 'Set your location in Sakina.' },
      { kind: 'locked', kicker: 'Sakina Pro', text: 'Your day with Sakina, on your Home Screen.', url: WIDGET_URLS.pro },
    ];
    for (const m of messages) {
      for (const b of BOXES) {
        const plan = planWidget(m, buttons(), b);
        const est = estimatePlan(plan);
        expect(est.height + FIT.safety).toBeLessThanOrEqual(b.height);
        expect(plan.kind).toBe('message');
        if (m.kind === 'locked') expect(plan.buttons.specs).toEqual([]);
      }
    }
  });

  it('gives a message its lantern at the reference sizes with the words at full size, and drops it before the words shrink', () => {
    const locked: PrayerWidgetState = { kind: 'locked', kicker: 'Sakina Pro', text: 'Your day with Sakina, on your Home Screen.', url: WIDGET_URLS.pro };
    const noTimes: PrayerWidgetState = { kind: 'noTimes', text: 'Open Sakina to update prayer times.' };
    for (const m of [locked, noTimes]) {
      for (const b of [SMALL, WIDE, TALL]) {
        const plan = planWidget(m, buttons(), b);
        if (plan.kind !== 'message') throw new Error('expected a message plan');
        expect([plan.lantern, plan.size]).toEqual([true, b.width >= 250 ? 17 : 15]);
        expect(plan.buttons.specs.length > 0).toBe(m.kind === 'noTimes');
      }
      const tiny = planWidget(m, buttons(), MIN);
      expect(tiny.kind === 'message' && tiny.lantern).toBe(false);
    }
  });

  it('keeps the buttons under "no times" and "no location" at the reference sizes, and no lantern row', () => {
    const plan = planWidget({ kind: 'noTimes', text: 'Open Sakina to update prayer times.' }, buttons(), WIDE);
    expect(plan.kind).toBe('message');
    expect(plan.buttons.specs).toHaveLength(3);
  });
});

describe('planWidget: the verse block (Review Focus 4)', () => {
  const verses = (quranContent as { arabicText?: string; englishTranslation: string; source: string; type: string }[]).filter(
    (v) => v.type === 'Quran' && v.arabicText,
  );
  const withVerse = (v: (typeof verses)[number]) =>
    buttons({
      verse: { arabic: v.arabicText as string, english: v.englishTranslation, ref: `— ${v.source}`, fallback: WIDGET_COPY.verseFallback },
    });
  const rowsText = (rows: NonNullable<ReturnType<typeof asPrayer>['verse']>) =>
    rows.flatMap((r) => (r.type === 'text' ? [r.text] : [])).join('\n');

  it('needs 250 dp wide and 360 dp tall', () => {
    expect(VERSE_MIN).toEqual({ width: 250, height: 360 });
    const v = withVerse(verses[0]);
    for (const small of [WIDE, box(168, 372), box(357, 340)]) {
      expect(asPrayer(planWidget(prayer('Asr', '3:14 PM'), v, small)).verse).toBeNull();
    }
    expect(asPrayer(planWidget(prayer('Asr', '3:14 PM'), v, TALL)).verse).not.toBeNull();
  });

  it('draws no verse block when no verse is stored (days beyond the real ones)', () => {
    expect(asPrayer(planWidget(prayer('Asr', '3:14 PM'), buttons(), TALL)).verse).toBeNull();
  });

  it('never clips a verse at 360 dp and over: whole text or the invitation, never both, never cut', () => {
    for (const b of [box(357, 360), TALL, box(357, 480), box(250, 372), box(250, 360)]) {
      for (const v of verses) {
        const plan = asPrayer(planWidget(prayer('Asr', '3:14 PM'), withVerse(v), b));
        expect(plan.verse).not.toBeNull();
        const shown = rowsText(plan.verse!);
        const hasArabic = shown.includes(v.arabicText as string);
        const hasEnglish = shown.includes(v.englishTranslation);
        const hasInvitation = shown.includes(WIDGET_COPY.verseFallback);
        expect(hasInvitation ? !hasArabic && !hasEnglish : hasEnglish).toBe(true);
        expect(estimatePlan(plan).height + FIT.safety).toBeLessThanOrEqual(b.height);
      }
    }
  });
});

describe('the planner against the bundled semibold file', () => {
  const font = fontMetrics('NotoSerif-SemiBold');

  it('assumes at least the line and the widths the font really has', () => {
    expect(FONT_LINE).toBeGreaterThanOrEqual(font.line);
    for (const name of LANTERN_ORDER) expect(nameWidth(name, 1)).toBeGreaterThanOrEqual(font.width(name));
    for (const time of ['12:08 PM', '10:58 AM', '23:59']) {
      const [clock, ampm = ''] = time.split(' ');
      expect(timeWidth(time, 40, 14)).toBeGreaterThanOrEqual(font.width(clock) * 40 + (ampm ? 4 + font.width(ampm) * 14 : 0));
    }
    for (const label of ['Check in', 'Reflect', 'Journey', 'Verse', 'Journey · Day 3', 'Journey · Day 14']) {
      expect(labelWidth(label, 1)).toBeGreaterThanOrEqual(font.width(label));
    }
  });
});
