/**
 * The lantern-row widget's element tree, checked by walking what it returns
 * (spec: docs/superpowers/specs/2026-12-16-android-widget-redesign-design.md:
 * "What it shows", "Screen reader", "Other states").
 *
 * What this does NOT catch: how the picture looks, whether the fonts load,
 * whether a button tap also fires the whole-widget tap on a phone, or whether
 * text really fits — layout follows `fit.ts`'s estimate and the phone decides.
 */
import type { Salah } from '../../../supabase/functions/_shared/liveActivityPlan';
import { PRAYER_COPY, PRAYER_URLS, type PrayerWidgetState } from '../../services/widget/prayerTimeline';
import { DEFAULT_BUTTONS, WIDGET_COPY, WIDGET_URLS, type WidgetButtons } from '../../services/widget/widgetState';
import type { WidgetBox } from '../fit';
import { LANTERN_INITIALS, LANTERN_ORDER, lanternSvg } from '../lantern';
import { SakinaWidget } from '../SakinaWidget';
import { typeName, walk, type El } from '../testing/walkTree';
import { planWidget } from '../widgetLayout';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const prayer = (name: Salah, time = '3:14 PM'): PrayerWidgetState =>
  ({ kind: 'prayer', name, time, asrShadow: 1, url: PRAYER_URLS.prayer });
const LOCKED: PrayerWidgetState = { kind: 'locked', kicker: PRAYER_COPY.lockedKicker, text: PRAYER_COPY.lockedText, url: PRAYER_URLS.pro };
const NO_TIMES: PrayerWidgetState = { kind: 'noTimes', text: PRAYER_COPY.noTimes };
const NO_LOCATION: PrayerWidgetState = { kind: 'noLocation', text: PRAYER_COPY.noLocation };
const NAMES = LANTERN_ORDER;
const ALL: PrayerWidgetState[] = [...NAMES.map((n) => prayer(n)), prayer('Isha', '23:59'), LOCKED, NO_TIMES, NO_LOCATION];
const BOXES: WidgetBox[] = [
  { width: 110, height: 110 },
  { width: 128, height: 150 },
  { width: 168, height: 186 },
  { width: 357, height: 186 },
  { width: 357, height: 372 },
];
const SMALL = BOXES[2];
const WIDE = BOXES[3];
const TALL = BOXES[4];
const withVerse: WidgetButtons = {
  ...DEFAULT_BUTTONS,
  verse: { arabic: 'AR', english: 'EN', ref: '— 1:1', fallback: WIDGET_COPY.verseFallback },
};
const draw = (state: PrayerWidgetState, box: WidgetBox, buttons: WidgetButtons = DEFAULT_BUTTONS) =>
  walk(SakinaWidget({ prayer: state, buttons, box }));
const texts = (els: El[]) => els.filter((e) => typeName(e) === 'TextWidget');
const svgs = (els: El[]) => els.filter((e) => typeName(e) === 'SvgWidget').map((e) => e.props.svg as string);
const lanternSvgs = (els: El[]) => svgs(els).filter((s) => s === lanternSvg(true) || s === lanternSvg(false));
const flexWith = (els: El[], prop: string) => els.filter((e) => typeName(e) === 'LinearLayoutWidget' && e.props[prop] !== undefined);

describe('the library can convert every state', () => {
  it.each(ALL.map((s) => [s.kind === 'prayer' ? s.name : s.kind, s] as const))('%s', (_k, state) => {
    for (const box of BOXES) {
      for (const b of [DEFAULT_BUTTONS, withVerse, { ...DEFAULT_BUTTONS, first: 'reflect' as const, primary: 'reflect' as const }]) {
        expect(() => buildWidgetTree(SakinaWidget({ prayer: state, buttons: b, box }))).not.toThrow();
      }
    }
  });
});

describe('SakinaWidget: no text can be cut', () => {
  it('has no maxLines, truncate or adjustsFontSizeToFit and ignores the system font scale', () => {
    for (const state of ALL) {
      for (const box of BOXES) {
        for (const el of texts(draw(state, box, withVerse))) {
          expect([el.props.maxLines, el.props.truncate, el.props.adjustsFontSizeToFit]).toEqual([undefined, undefined, undefined]);
          expect(el.props.allowFontScaling).toBe(false);
        }
      }
    }
  });
});

describe('SakinaWidget: the lantern row', () => {
  it.each(NAMES)('lights exactly one lantern, the one for %s, and draws the other four identically', (name) => {
    const found = lanternSvgs(draw(prayer(name), WIDE));
    expect(found).toHaveLength(5);
    const lit = found.map((s, i) => (s === lanternSvg(true) ? i : -1)).filter((i) => i >= 0);
    expect(lit).toEqual([NAMES.indexOf(name)]);
    const resting = found.filter((s) => s === lanternSvg(false));
    expect(resting).toHaveLength(4);
    expect(new Set(resting).size).toBe(1);
  });

  it('labels them F D A M I', () => {
    const initials = texts(draw(prayer('Asr'), WIDE)).map((e) => e.props.text).filter((t) => Object.values(LANTERN_INITIALS).includes(t as string));
    expect(initials).toEqual(['F', 'D', 'A', 'M', 'I']);
  });

  it('is left out when the planner drops it, with no empty gap element', () => {
    expect(lanternSvgs(draw(prayer('Asr'), BOXES[0]))).toHaveLength(0);
  });
});

describe('SakinaWidget: words', () => {
  it('splits a 12-hour time into digits and a smaller AM/PM, both gold', () => {
    const els = texts(draw(prayer('Asr', '3:14 PM'), WIDE));
    const time = els.find((e) => e.props.text === '3:14')!;
    const ampm = els.find((e) => e.props.text === 'PM')!;
    const plan = planWidget(prayer('Asr', '3:14 PM'), DEFAULT_BUTTONS, WIDE);
    if (plan.kind !== 'prayer') throw new Error('expected a prayer plan');
    expect((time.props.style as { fontSize: number; color: string })).toMatchObject({ fontSize: plan.timeSize, color: '#D4AF37' });
    expect((ampm.props.style as { fontSize: number; color: string })).toMatchObject({ fontSize: plan.ampmSize, color: '#D4AF37' });
  });

  it('draws a 24-hour time as one piece', () => {
    expect(texts(draw(prayer('Isha', '23:59'), WIDE)).map((e) => e.props.text)).toEqual(
      expect.arrayContaining(['Isha', '23:59']),
    );
  });

  it('shows the message words, and no lantern row, under each message', () => {
    const shown = (s: PrayerWidgetState) => texts(draw(s, SMALL)).map((e) => e.props.text);
    expect(shown(LOCKED)).toEqual(['Sakina Pro', PRAYER_COPY.lockedText]);
    expect(shown(NO_TIMES)).toContain(PRAYER_COPY.noTimes);
    expect(shown(NO_LOCATION)).toContain(PRAYER_COPY.noLocation);
    for (const s of [LOCKED, NO_TIMES, NO_LOCATION]) expect(lanternSvgs(draw(s, SMALL))).toHaveLength(0);
  });

  it('says nothing about time left, or "next"', () => {
    for (const state of ALL) {
      const all = texts(draw(state, WIDE)).map((e) => e.props.text as string).join(' ');
      const labels = draw(state, WIDE).map((e) => String(e.props.accessibilityLabel ?? '')).join(' ');
      expect(`${all} ${labels}`).not.toMatch(/in about|left|next|remaining/i);
    }
  });
});

describe('SakinaWidget: taps', () => {
  const root = (s: PrayerWidgetState, box = WIDE) => draw(s, box)[0].props;

  it('opens prayer times from the widget, Pro when locked, the app for the two notices', () => {
    expect([root(prayer('Isha')).clickAction, root(prayer('Isha')).clickActionData]).toEqual(['OPEN_URI', { uri: 'sakina://prayer-times' }]);
    expect([root(LOCKED).clickAction, root(LOCKED).clickActionData]).toEqual(['OPEN_URI', { uri: 'sakina://pro' }]);
    expect(root(NO_TIMES).clickAction).toBe('OPEN_APP');
    expect(root(NO_LOCATION).clickAction).toBe('OPEN_APP');
  });

  it('sends each button to its own link', () => {
    const buttons = flexWith(draw(prayer('Asr'), WIDE), 'clickAction');
    expect(buttons.map((e) => (e.props.clickActionData as { uri: string }).uri)).toEqual([
      WIDGET_URLS.checkIn,
      WIDGET_URLS.journey,
      WIDGET_URLS.verse,
    ]);
    expect(buttons.every((e) => e.props.clickAction === 'OPEN_URI')).toBe(true);
  });

  it('has no buttons when locked, and one on the 2×2', () => {
    expect(flexWith(draw(LOCKED, WIDE), 'clickAction')).toHaveLength(0);
    expect(flexWith(draw(prayer('Asr'), SMALL), 'clickAction')).toHaveLength(1);
  });
});

describe('SakinaWidget: buttons look', () => {
  it('draws exactly one primary, gold; the others outlined cream', () => {
    const buttons = flexWith(draw(prayer('Asr'), WIDE, { ...DEFAULT_BUTTONS, journeyDay: 3 }), 'clickAction');
    const styles = buttons.map((b) => b.props.style as { backgroundColor: string; borderColor: string; height: number });
    expect(styles.filter((s) => s.backgroundColor === '#D4AF37')).toHaveLength(1);
    expect(styles[1].backgroundColor).toBe('#D4AF37');
    expect(styles[0]).toMatchObject({ backgroundColor: 'rgba(245, 237, 227, 0.07)', borderColor: 'rgba(245, 237, 227, 0.3)', height: 48 });
  });

  it('names a Journey day for a screen reader', () => {
    const [button] = flexWith(draw(prayer('Asr'), SMALL, { ...DEFAULT_BUTTONS, journeyDay: 3 }), 'clickAction');
    expect(button.props.accessibilityLabel).toBe('Journey, day 3');
  });
});

describe('SakinaWidget: screen reader', () => {
  const label = (s: PrayerWidgetState) => draw(s, WIDE)[0].props.accessibilityLabel;

  it('reads what it shows, with no "next"', () => {
    expect(label(prayer('Asr'))).toBe('Asr, 3:14 PM.');
    expect(label(LOCKED)).toBe(`Sakina Pro. ${PRAYER_COPY.lockedText}`);
    expect(label(NO_TIMES)).toBe('Open Sakina to update prayer times.');
    expect(label(NO_LOCATION)).toBe('Set your location in Sakina.');
  });

  it('hides nothing a person needs but gives the lanterns and mandala no label', () => {
    for (const el of draw(prayer('Asr'), TALL).filter((e) => typeName(e) === 'SvgWidget')) {
      expect(el.props.accessibilityLabel).toBeUndefined();
    }
  });
});

describe('SakinaWidget: the verse block', () => {
  it('draws the stored verse on a tall box, and opens the verse on tap', () => {
    const els = draw(prayer('Asr'), TALL, withVerse);
    const shown = texts(els).map((e) => e.props.text);
    expect(shown).toEqual(expect.arrayContaining([WIDGET_COPY.verseKicker]));
    const block = flexWith(els, 'clickAction').find((e) => (e.props.clickActionData as { uri?: string })?.uri === WIDGET_URLS.verse && e.props.accessibilityLabel);
    expect(block).toBeDefined();
  });

  it('draws none on the 4×2', () => {
    expect(texts(draw(prayer('Asr'), WIDE, withVerse)).map((e) => e.props.text)).not.toContain(WIDGET_COPY.verseKicker);
  });
});
