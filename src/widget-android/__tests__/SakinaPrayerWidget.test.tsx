/**
 * The prayer widget's layout, checked by walking the element tree it returns
 * (spec: docs/superpowers/specs/2026-11-27-android-prayer-widget-design.md,
 * "Fit", "Tap", "Screen reader").
 *
 * What this does NOT catch: how the picture looks, whether the fonts load, or
 * whether text truly fits — the layout only follows `fit.ts`'s pessimistic
 * estimate, and the phone check decides whether that estimate is right.
 */
import React from 'react';
import { PRAYER_COPY, PRAYER_URLS, type PrayerWidgetState } from '../../services/widget/prayerTimeline';
import type { Salah } from '../../../supabase/functions/_shared/liveActivityPlan';
import { FIT, linesNeeded, type WidgetBox } from '../fit';
import { planPrayerText, prayerHorizon } from '../prayerFit';
import { SakinaPrayerWidget } from '../SakinaPrayerWidget';

type El = React.ReactElement<Record<string, unknown>>;

/** Every library element in the tree, depth first (as SakinaPathWidget.test.tsx). */
function walk(node: unknown, out: El[] = []): El[] {
  if (Array.isArray(node)) {
    node.forEach((n) => walk(n, out));
  } else if (React.isValidElement(node)) {
    const el = node as El;
    const type = el.type as unknown;
    if (type === React.Fragment) {
      walk(el.props.children, out);
    } else if (typeof type === 'function' && !(type as { __name__?: string }).__name__) {
      walk((type as (p: unknown) => unknown)(el.props), out);
    } else {
      out.push(el);
      walk(el.props.children, out);
    }
  }
  return out;
}
const typeName = (el: El) => (el.type as { __name__?: string; name?: string }).__name__ ?? (el.type as { name?: string }).name;

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

const prayer = (name: Salah, time = '15:22', asrShadow: 1 | 2 = 1): PrayerWidgetState => ({ kind: 'prayer', name, time, asrShadow, url: PRAYER_URLS.prayer });
const NAMES: Salah[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const TIMES = ['05:01', '12:08', '15:22', '17:44', '19:01', '23:59', '12:08 PM', '10:58 PM', '5:44 PM'];
const LOCKED: PrayerWidgetState = { kind: 'locked', kicker: PRAYER_COPY.lockedKicker, text: PRAYER_COPY.lockedText, url: PRAYER_URLS.pro };
const NO_TIMES: PrayerWidgetState = { kind: 'noTimes', text: PRAYER_COPY.noTimes };
const NO_LOCATION: PrayerWidgetState = { kind: 'noLocation', text: PRAYER_COPY.noLocation };
const MESSAGES = [LOCKED, NO_TIMES, NO_LOCATION];
const ALL = [...NAMES.map((n) => prayer(n)), prayer('Asr', '15:22', 2), ...MESSAGES];
const BOXES: WidgetBox[] = [
  { width: 110, height: 110 },
  { width: 128, height: 150 },
  { width: 128, height: 180 },
  { width: 164, height: 150 },
  { width: 164, height: 180 },
];
const SAMSUNG = BOXES[4];
const NOW = 1500;
const draw = (state: PrayerWidgetState, box: WidgetBox, nowSec = NOW) => walk(SakinaPrayerWidget({ state, box, nowSec }));
type Style = { width?: number; height?: number; borderRadius?: number; backgroundColor?: string };
const styleOf = (e: El) => (e.props.style ?? {}) as Style;
// FlexWidget's own name inside the library is LinearLayoutWidget.
const box3 = (e: El) => typeName(e) === 'LinearLayoutWidget' && styleOf(e).height === 3;
const tracks = (els: El[]) => els.filter((e) => box3(e) && styleOf(e).backgroundColor === 'rgba(245, 237, 227, 0.14)');
const fills = (els: El[]) => els.filter((e) => box3(e) && styleOf(e).backgroundColor === '#D4AF37');

// 2026-11-30 (Ahmed: the same line on both phones, Android copies the iPhone bar).
describe('the line under the next prayer', () => {
  const timed = (from: number | null): PrayerWidgetState => ({
    ...(prayer('Asr') as Extract<PrayerWidgetState, { kind: 'prayer' }>),
    from,
    at: 2000,
  });

  it('draws the next-prayer bar under the time', () => {
    for (const box of BOXES) {
      const els = draw(timed(1000), box, 1500);
      const [track] = tracks(els);
      expect(styleOf(track)).toMatchObject({ width: 30, height: 3, borderRadius: 1.5, backgroundColor: 'rgba(245, 237, 227, 0.14)' });
      expect(fills(els).map((e) => styleOf(e).width)).toEqual([15]);
    }
  });

  it('full at the prayer, empty with no previous prayer', () => {
    expect(fills(draw(timed(1000), SAMSUNG, 2000)).map((e) => styleOf(e).width)).toEqual([30]);
    const empty = draw(timed(null), SAMSUNG, 1500);
    expect(tracks(empty)).toHaveLength(1);
    expect(fills(empty)).toHaveLength(0);
  });

  // Review 2026-11-30: inside the name/time row the bar pushed the time 5 dp
  // above the name. The bar gets its own row under it, so the two stay level.
  it('on one line the time stays level with the name', () => {
    const els = draw(timed(1000), SAMSUNG, 1500);
    const row = els.find((e) => styleOf(e as El & { props: { style?: { justifyContent?: string } } }) &&
      (e.props.style as { justifyContent?: string } | undefined)?.justifyContent === 'space-between')!;
    expect(row).toBeDefined();
    const inside = walk(row.props.children);
    expect(inside.filter((e) => typeName(e) === 'TextWidget').map((e) => e.props.text)).toEqual(['Asr', '15:22']);
    expect(tracks(inside)).toHaveLength(0);
    expect(tracks(els)).toHaveLength(1);
  });

  it('no bar on messages', () => {
    for (const state of MESSAGES) for (const box of BOXES) expect(tracks(draw(state, box))).toHaveLength(0);
  });
});
const estW = (s: string, size: number) => s.length * FIT.latinCharWidth * size;

describe('the library can convert every state', () => {
  it.each(ALL.map((s) => [s.kind === 'prayer' ? s.name : s.kind, s] as const))('%s', (_k, state) => {
    for (const box of BOXES) {
      expect(() => buildWidgetTree(SakinaPrayerWidget({ state, box, nowSec: NOW }))).not.toThrow();
      if (state.kind === 'prayer') {
        for (const from of [null, 1000]) {
          const timed: PrayerWidgetState = { ...state, from, at: 2000 };
          for (const nowSec of [1000, 1500, 2000]) expect(() => buildWidgetTree(SakinaPrayerWidget({ state: timed, box, nowSec }))).not.toThrow();
        }
      }
    }
  });
});

describe('SakinaPrayerWidget', () => {
  it('no text can be cut', () => {
    for (const state of ALL) {
      for (const box of BOXES) {
        for (const el of draw(state, box).filter((e) => typeName(e) === 'TextWidget')) {
          expect([el.props.maxLines, el.props.truncate, el.props.adjustsFontSizeToFit]).toEqual([undefined, undefined, undefined]);
          expect(el.props.allowFontScaling).toBe(false);
        }
      }
    }
  });

  it('shows only the name and the time', () => {
    const shown = draw(prayer('Asr'), SAMSUNG).filter((e) => typeName(e) === 'TextWidget').map((e) => e.props.text);
    expect(shown).toEqual(['Asr', '15:22']);
  });

  it('shows the message words', () => {
    const shown = (s: PrayerWidgetState) => draw(s, SAMSUNG).filter((e) => typeName(e) === 'TextWidget').map((e) => e.props.text);
    expect(shown(LOCKED)).toEqual(['Sakina Pro', 'Prayer times on your Home Screen.']);
    expect(shown(NO_TIMES)).toEqual(['Open Sakina to update prayer times.']);
    expect(shown(NO_LOCATION)).toEqual(['Set your location in Sakina.']);
  });

  it('taps', () => {
    const root = (s: PrayerWidgetState) => draw(s, SAMSUNG)[0].props;
    expect([root(prayer('Isha')).clickAction, root(prayer('Isha')).clickActionData]).toEqual(['OPEN_URI', { uri: 'sakina://prayer-times' }]);
    expect([root(LOCKED).clickAction, root(LOCKED).clickActionData]).toEqual(['OPEN_URI', { uri: 'sakina://pro' }]);
    expect(root(NO_TIMES).clickAction).toBe('OPEN_APP');
    expect(root(NO_LOCATION).clickAction).toBe('OPEN_APP');
  });

  it('screen reader', () => {
    const label = (s: PrayerWidgetState) => draw(s, SAMSUNG)[0].props.accessibilityLabel;
    expect(label(prayer('Asr'))).toBe('Asr, 15:22.');
    expect(label(LOCKED)).toBe('Sakina Pro. Prayer times on your Home Screen.');
    expect(label(NO_TIMES)).toBe('Open Sakina to update prayer times.');
    expect(label(NO_LOCATION)).toBe('Set your location in Sakina.');
  });

  it('draws the scene at the box size behind the words', () => {
    const svg = draw(prayer('Asr'), SAMSUNG).find((e) => typeName(e) === 'SvgWidget')!;
    expect(svg.props.style).toMatchObject({ width: 164, height: 180 });
  });

  it('the words use the planned sizes', () => {
    for (const box of BOXES) {
      const plan = planPrayerText(prayer('Maghrib', '5:44 PM'), box);
      if (plan.kind !== 'prayer') throw new Error('expected a prayer plan');
      const sizes = draw(prayer('Maghrib', '5:44 PM'), box)
        .filter((e) => typeName(e) === 'TextWidget')
        .map((e) => (e.props.style as { fontSize: number }).fontSize);
      expect(sizes).toEqual([plan.nameSize, plan.timeSize]);
    }
  });
});

describe('fit', () => {
  it('21/17 from 140 dp wide, 15/13 below', () => {
    expect(planPrayerText(prayer('Asr'), SAMSUNG)).toMatchObject({ nameSize: 21, timeSize: 17, stacked: false });
    expect(planPrayerText(prayer('Asr'), BOXES[0])).toMatchObject({ nameSize: 15, timeSize: 13 });
  });

  it('stacks the time below the name when the two do not fit on one line', () => {
    expect(planPrayerText(prayer('Maghrib', '5:44 PM'), BOXES[0])).toMatchObject({ stacked: true });
  });

  it('every prayer and time fits every size', () => {
    for (const name of NAMES) {
      for (const time of TIMES) {
        for (const box of BOXES) {
          const plan = planPrayerText(prayer(name, time), box);
          if (plan.kind !== 'prayer') throw new Error('expected a prayer plan');
          const inner = box.width - 2 * FIT.inset;
          const where = `${name} ${time} ${box.width}x${box.height}`;
          if (plan.stacked) {
            expect([where, estW(name, plan.nameSize) <= inner, estW(time, plan.timeSize) <= inner]).toEqual([where, true, true]);
            // + the line under the time: 2 dp gap and 3 dp bar.
            expect([where, plan.nameSize * 1.15 + plan.timeSize * 1.25 + 5 <= box.height - 2 * FIT.inset]).toEqual([where, true]);
          } else {
            expect([where, estW(name, plan.nameSize) + 8 + estW(time, plan.timeSize) <= inner]).toEqual([where, true]);
          }
        }
      }
    }
  });

  it('every message fits every size', () => {
    for (const state of MESSAGES) {
      for (const box of BOXES) {
        const plan = planPrayerText(state, box);
        if (plan.kind !== 'message') throw new Error('expected a message plan');
        const inner = box.width - 2 * FIT.inset;
        const height = linesNeeded(plan.text, plan.size, inner, FIT.latinCharWidth) * plan.size * FIT.latinLineHeight + (plan.kicker ? 18 : 0);
        // Where the minaret is drawn the words stay above it; where it is
        // left out (below 140 dp) they may use the whole box.
        const room = box.width >= 140 ? prayerHorizon(state, box) - 22 : box.height - 2 * FIT.inset;
        expect([state.kind, box.width, box.height, height <= room]).toEqual([state.kind, box.width, box.height, true]);
      }
    }
  });
});
