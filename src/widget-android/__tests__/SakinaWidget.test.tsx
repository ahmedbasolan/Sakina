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
import { fontMetrics } from '../testing/fontMetrics';
import { children, typeName, walk, type El } from '../testing/walkTree';
import { planWidget } from '../widgetLayout';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const prayer = (name: Salah, time = '3:14 PM'): PrayerWidgetState =>
  ({ kind: 'prayer', name, time, url: PRAYER_URLS.prayer });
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

  const initialsAt = (box: WidgetBox) => texts(draw(prayer('Asr'), box)).filter((e) => Object.values(LANTERN_INITIALS).includes(e.props.text as string));

  it('labels them F D A M I on the 4×2, the lit one heavier, and leaves the letters out of the 2×2', () => {
    const initials = initialsAt(WIDE);
    expect(initials.map((e) => e.props.text)).toEqual(['F', 'D', 'A', 'M', 'I']);
    expect(initials.map((e) => (e.props.style as { fontFamily: string }).fontFamily)).toEqual(
      ['NotoSerif-Regular', 'NotoSerif-Regular', 'NotoSerif-SemiBold', 'NotoSerif-Regular', 'NotoSerif-Regular'],
    );
    expect(lanternSvgs(draw(prayer('Asr'), SMALL))).toHaveLength(5);
    expect(initialsAt(SMALL)).toHaveLength(0);
  });

  it('draws the lit lantern clearly larger (24 dp to 17) and the other four at one size', () => {
    for (const box of [SMALL, WIDE]) {
      const drawn = draw(prayer('Asr'), box).filter((e) => e.props.svg === lanternSvg(true) || e.props.svg === lanternSvg(false));
      expect(drawn.map((e) => (e.props.style as { height: number }).height)).toEqual([17, 17, 24, 17, 17]);
      expect(new Set(drawn.map((e) => (e.props.style as { width: number }).width)).size).toBe(2);
    }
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

  it('shows the message words beside one lit lantern, never the row, under each message', () => {
    const shown = (s: PrayerWidgetState) => texts(draw(s, SMALL)).map((e) => e.props.text);
    expect(shown(LOCKED)).toEqual(['Sakina Pro', PRAYER_COPY.lockedText]);
    expect(shown(NO_TIMES)).toContain(PRAYER_COPY.noTimes);
    expect(shown(NO_LOCATION)).toContain(PRAYER_COPY.noLocation);
    for (const s of [LOCKED, NO_TIMES, NO_LOCATION]) {
      for (const box of [SMALL, WIDE]) expect(lanternSvgs(draw(s, box))).toEqual([lanternSvg(true)]);
      expect(lanternSvgs(draw(s, BOXES[0]))).toHaveLength(0);
    }
  });

  it('puts the lantern above the words on the 2×2 and beside them on the 4×2', () => {
    const holder = (box: WidgetBox) => draw(LOCKED, box).find((e) => children(e).some((c) => c.props.svg === lanternSvg(true)))!;
    expect((holder(WIDE).props.style as { flexDirection: string }).flexDirection).toBe('row');
    expect((holder(SMALL).props.style as { flexDirection: string }).flexDirection).toBe('column');
  });

  // The time's own line leaves about 12 dp empty under its digits, so an even split would sit too low.
  // Measured on a Samsung: 4×2 was 19 dp above and 30 below; the 2×2 was already even (17 and 21).
  it('gives a quarter of the 4×2\'s spare height to the gap above the lanterns, and none on the 2×2', () => {
    for (const [box, share] of [[WIDE, 1], [SMALL, undefined]] as const) {
      const tree = draw(prayer('Asr'), box);
      const column = tree.find((e) => children(e).some((c) => c.key === 'lanterns'))!;
      const kids = children(column);
      const at = kids.findIndex((c) => c.key === 'lanterns');
      const above = kids[at - 1].props.style as { flex?: number; height?: number };
      const below = kids[at + 1].props.style as { flex?: number; height?: number };
      expect(above.flex).toBe(share);
      expect(below.flex).toBe(3);
      expect(above.height).toBe(below.height);
    }
  });

  // Android shares out only the room left after each child's own width, so a flex child of a row
  // without width 0 gets wider with its label: on a phone the three buttons were 276, 294 and 254 px.
  it('gives every flex child of a row width 0, so buttons and lantern cells come out equal', () => {
    let seen = 0;
    for (const s of [prayer('Asr'), LOCKED, NO_TIMES]) {
      for (const box of [SMALL, WIDE, TALL]) {
        for (const row of draw(s, box)) {
          if ((row.props.style as { flexDirection?: string } | undefined)?.flexDirection !== 'row') continue;
          for (const child of children(row)) {
            const style = child.props.style as { flex?: number; width?: unknown } | undefined;
            if (!style?.flex) continue;
            seen += 1;
            expect(style.width).toBe(0);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it('never leaves the last word of a message alone on a line on the 4×2', () => {
    const drawn = texts(draw(LOCKED, WIDE)).map((e) => e.props.text as string);
    expect(drawn).toContain('Your day with Sakina, on your Home\u00a0Screen.');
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

  // A break is still allowed between words, so no letter of the ayah changes: only the last space cannot break.
  it('keeps the ayah number on the line of the last word, and changes nothing else in the Arabic', () => {
    const arabic = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ ﴿1﴾ ٱللَّهُ ٱلصَّمَدُ ﴿2﴾';
    const buttons = { ...withVerse, verse: { ...withVerse.verse!, arabic } };
    const drawn = texts(draw(prayer('Asr'), TALL, buttons)).map((e) => e.props.text as string).find((t) => t.includes('﴿'))!;
    expect(drawn).toBe(arabic.replace(/ ﴿/g, '\u00a0﴿'));
    expect(drawn.replace(/\u00a0/g, ' ')).toBe(arabic);
  });

  it('draws none on the 4×2', () => {
    expect(texts(draw(prayer('Asr'), WIDE, withVerse)).map((e) => e.props.text)).not.toContain(WIDGET_COPY.verseKicker);
  });
});

/** What Android draws for an element's height, dp: a line of text is never shorter than its font's own. */
function drawnHeight(el: El): number {
  const style = (el.props.style ?? {}) as { height?: number | string; fontSize: number; fontFamily: string; flexDirection?: string };
  if (typeName(el) === 'TextWidget') return fontMetrics(style.fontFamily).line * style.fontSize;
  if (typeof style.height === 'number') return style.height;
  const heights = children(el).map(drawnHeight);
  return style.flexDirection === 'row' ? Math.max(0, ...heights) : heights.reduce((a, b) => a + b, 0);
}

describe('SakinaWidget: the parts keep their gaps with the real font (2026-12-25 review)', () => {
  const cases = [DEFAULT_BUTTONS, withVerse, { ...DEFAULT_BUTTONS, journeyDay: 14, primary: 'journey' as const }];

  it.each([...BOXES, { width: 140, height: 160 }, { width: 250, height: 186 }, { width: 357, height: 110 }].map((b) => [`${b.width}×${b.height}`, b] as const))(
    'the header, lanterns and button fit %s, so the gap above the button is never squeezed out',
    (_name, box) => {
      for (const name of NAMES) {
        for (const time of ['12:08 PM', '10:58 AM', '23:59']) {
          for (const b of cases) {
            const column = children(SakinaWidget({ prayer: prayer(name, time), buttons: b, box }) as El).at(-1)!;
            const { paddingTop, paddingBottom } = column.props.style as { paddingTop: number; paddingBottom: number };
            expect(paddingTop + paddingBottom + children(column).reduce((sum, c) => sum + drawnHeight(c), 0)).toBeLessThanOrEqual(box.height);
          }
        }
      }
    },
  );

  // Android lines up baselines only between texts that are direct children of one row; a nested row has none.
  it('puts the name, the time and AM/PM in one row on the 4×2, so they share a baseline', () => {
    const row = draw(prayer('Asr', '3:14 PM'), WIDE).find((e) => children(e).some((c) => c.props.text === 'Asr'))!;
    expect(row.props.style).toMatchObject({ flexDirection: 'row', alignItems: 'flex-end' });
    expect(children(row).filter((c) => typeName(c) === 'TextWidget').map((c) => c.props.text)).toEqual(['Asr', '3:14', 'PM']);
  });

  it('draws the name, time, AM/PM and button labels in the semibold', () => {
    for (const box of BOXES) {
      const heavy = texts(draw(prayer('Asr', '3:14 PM'), box))
        .filter((e) => (e.props.style as { fontFamily: string }).fontFamily === 'NotoSerif-SemiBold')
        .map((e) => e.props.text);
      const labels = planWidget(prayer('Asr', '3:14 PM'), DEFAULT_BUTTONS, box).buttons.specs.map((b) => b.label);
      expect(heavy).toEqual(expect.arrayContaining(['Asr', '3:14', 'PM', ...labels]));
    }
  });
});
