/**
 * The Android widget's layout, checked by walking the element tree it returns
 * (the library turns that tree into a picture on the phone; nothing renders
 * it here).
 *
 * What this does NOT catch: how the picture looks, whether the fonts load, or
 * whether text truly fits — the layout only follows `fit.ts`'s estimate, and
 * the phone check decides whether that estimate is right.
 */
import React from 'react';
import type { CardVerse } from '../../services/liveActivity/verseSnapshot';
import { LOCKED_STATE, WIDGET_COPY, WIDGET_URLS, widgetStateFor, type Moment, type WidgetInputs, type WidgetState } from '../../services/widget/widgetState';
import { verseTier, type WidgetBox } from '../fit';
import { mandalaSvg } from '../mandala';
import { SakinaPathWidget } from '../SakinaPathWidget';

type El = React.ReactElement<Record<string, unknown>>;

/**
 * Every library element in the tree, depth first. The library's primitives
 * carry a `__name__`; the layout's own small components (Text, Content,
 * Marks…) are expanded by calling them, as the library does on the phone.
 */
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
const texts = (els: El[]) => els.filter((e) => typeName(e) === 'TextWidget').map((e) => e.props.text as string);

const TODAY = '2026-11-12';
const verse: CardVerse = { arabic: 'وَلَلْـَٔاخِرَةُ خَيْرٌۭ لَّكَ مِنَ ٱلْأُولَىٰ ﴿4﴾', english: 'And surely the Hereafter is better for you than the first.', ref: 'Ad-Duha 93:4', dateKey: TODAY };
const base: WidgetInputs = {
  pro: true,
  cardOn: false,
  checkIn: { dateKey: TODAY, question: 'Q?', source: 'Ad-Duha 93:4' },
  mood: verse,
  daily: [verse],
  journey: { title: 'Trusting the Results', day: 3, of: 7, dayTitle: 'Name the Fear', doneOn: null },
};
const stateOf = (over: Partial<WidgetInputs>, moment: Moment) => widgetStateFor({ ...base, ...over }, TODAY, moment);

const ALL_STATES: WidgetState[] = [
  LOCKED_STATE,
  stateOf({ checkIn: null }, 'morning'),
  stateOf({ checkIn: null, journey: null }, 'afternoon'),
  stateOf({}, 'afternoon'),
  stateOf({ journey: { ...base.journey!, title: null, dayTitle: null } }, 'afternoon'),
  stateOf({ journey: null }, 'morning'),
  stateOf({ cardOn: true, journey: null }, 'evening'),
];
const BOXES: WidgetBox[] = [
  { width: 110, height: 110 },
  { width: 180, height: 180 },
  { width: 320, height: 320 },
];
const draw = (state: WidgetState, box: WidgetBox) => walk(SakinaPathWidget({ state, box }));

// The library's own converter, which runs on the phone before drawing. It
// expands components by calling them but does NOT understand React
// fragments or a component that returns null — both crash it. The walker
// above is more forgiving, so this is the check that matters.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

describe('the library can convert every state', () => {
  it.each(ALL_STATES.map((s) => [s.kind, s] as const))('%s', (_kind, state) => {
    for (const box of BOXES) {
      expect(() => buildWidgetTree(SakinaPathWidget({ state, box }))).not.toThrow();
    }
  });

  it('including a Journey too long for the marks row', () => {
    const state = stateOf({ journey: { ...base.journey!, of: 30 } }, 'afternoon');
    expect(() => buildWidgetTree(SakinaPathWidget({ state, box: BOXES[1] }))).not.toThrow();
  });
});

describe('SakinaPathWidget', () => {
  it('covers every state kind in these tests', () => {
    expect(new Set(ALL_STATES.map((s) => s.kind))).toEqual(
      new Set(['locked', 'checkin', 'gentle', 'journey', 'verse', 'reflection']),
    );
  });

  it('never clips, ellipsises or shrinks text, and ignores the font-size setting', () => {
    for (const state of ALL_STATES) {
      for (const box of BOXES) {
        for (const el of draw(state, box).filter((e) => typeName(e) === 'TextWidget')) {
          expect([state.kind, el.props.maxLines, el.props.truncate, el.props.adjustsFontSizeToFit]).toEqual([
            state.kind,
            undefined,
            undefined,
            undefined,
          ]);
          expect([state.kind, el.props.allowFontScaling]).toEqual([state.kind, false]);
        }
      }
    }
  });

  it('opens exactly the state url, or the app when the state has none', () => {
    for (const state of ALL_STATES) {
      const root = draw(state, BOXES[1])[0];
      if ('url' in state) {
        expect(Object.values(WIDGET_URLS)).toContain(state.url);
        expect([root.props.clickAction, root.props.clickActionData]).toEqual(['OPEN_URI', { uri: state.url }]);
      } else {
        expect(root.props.clickAction).toBe('OPEN_APP');
      }
    }
  });

  it('labels the whole widget for screen readers', () => {
    for (const state of ALL_STATES) {
      const label = draw(state, BOXES[1])[0].props.accessibilityLabel as string;
      expect(label.length).toBeGreaterThan(0);
    }
  });

  it('a sensitive Journey shows "Your Journey" and no name', () => {
    const shown = texts(draw(stateOf({ journey: { ...base.journey!, title: null, dayTitle: null } }, 'afternoon'), BOXES[1]));
    expect(shown).toContain('Your Journey');
    expect(shown.join(' ')).not.toMatch(/Trusting|Name the Fear/);
  });

  it('the evening state shows only the invitation and its reference', () => {
    const shown = texts(draw(stateOf({ cardOn: true, journey: null }, 'evening'), BOXES[1]));
    expect(shown).toContain(WIDGET_COPY.questionFallback);
    expect(shown).toContain('— on Ad-Duha 93:4');
  });

  it('draws the verse version the fit estimate chose, with the text unchanged', () => {
    const state = stateOf({ journey: null }, 'morning');
    if (state.kind !== 'verse') throw new Error('expected the verse state');
    for (const box of BOXES) {
      const shown = texts(draw(state, box));
      const tier = verseTier(state, box);
      expect([tier, shown.includes(state.arabic)]).toEqual([tier, tier === 'both']);
      expect([tier, shown.includes(state.english)]).toEqual([tier, tier !== 'fallback']);
      expect([tier, shown.includes(state.fallback)]).toEqual([tier, tier === 'fallback']);
    }
  });

  it('draws the marks row only for Journeys of 14 days or fewer', () => {
    const marks = (of: number) =>
      draw(stateOf({ journey: { ...base.journey!, of } }, 'afternoon'), BOXES[1]).filter((e) => {
        const style = e.props.style as { flex?: number; height?: number; borderRadius?: number } | undefined;
        return typeName(e) === 'LinearLayoutWidget' && style?.height === 3 && style?.flex === 1 && style?.borderRadius === 2;
      }).length;
    expect(marks(7)).toBe(7);
    expect(marks(30)).toBe(0);
  });

  it('draws the mandala in the background', () => {
    const svg = draw(LOCKED_STATE, BOXES[1]).find((e) => typeName(e) === 'SvgWidget');
    expect(svg?.props.svg).toBe(mandalaSvg(BOXES[1]));
  });
});

describe('mandalaSvg', () => {
  it('draws two lattices of two 12-point webs and three rings', () => {
    const svg = mandalaSvg({ width: 180, height: 180 });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).toContain('width="180" height="180"');
    expect((svg.match(/<path /g) || []).length).toBe(4);
    expect((svg.match(/ M /g) || []).length + (svg.match(/d="M /g) || []).length).toBe(48);
    expect((svg.match(/<circle /g) || []).length).toBe(6);
  });
});
