/**
 * The next-prayer widget on Android, "The minaret's shadow" (spec:
 * docs/superpowers/specs/2026-11-27-android-prayer-widget-design.md).
 *
 * It decides nothing about WHAT to show: the prayer, its formatted time and
 * the messages come from the timeline the app wrote (prayerTimeline.ts). It
 * draws the scene (minaret.ts) and lays the words over it at the sizes
 * prayerFit.ts plans for this box.
 *
 * As for "Your path": no TextWidget has maxLines, truncate or
 * adjustsFontSizeToFit, every one has allowFontScaling={false}, and the tree
 * holds no fragments and no component that returns null (the library's
 * converter crashes on both). __tests__/SakinaPrayerWidget.test.tsx enforces it.
 */
import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import { lineFill, type PrayerWidgetState } from '../services/widget/prayerTimeline';
import { FIT, type WidgetBox } from './fit';
import { minaretSvg } from './minaret';
import { KICKER, LINE, NAME_LINE, planPrayerText, TIME_LINE, type PrayerTextPlan } from './prayerFit';

const C = {
  night: '#07111E',
  cream: '#F5EDE3',
  gold: '#D4AF37',
  /** The iPhone card's `Palette.track`: cream at 14%. */
  track: 'rgba(245, 237, 227, 0.14)',
} as const;

/**
 * The line under the next prayer's time: a still copy of the iPhone card's
 * bar, filled to `fill` (0–1). Redrawn about every 30 minutes, so it steps.
 */
function NextPrayerLine({ fill }: { fill: number }) {
  const width = Math.round(LINE.width * fill);
  const filled =
    width > 0
      ? [<FlexWidget key="fill" style={{ width, height: LINE.height, borderRadius: LINE.height / 2, backgroundColor: C.gold }} />]
      : [];
  return (
    <FlexWidget
      style={{ width: LINE.width, height: LINE.height, borderRadius: LINE.height / 2, backgroundColor: C.track, flexDirection: 'row' }}
    >
      {filled}
    </FlexWidget>
  );
}

/** Font file base names bundled by the config plugin (app.json). */
const FONT = {
  serif: 'NotoSerif-Regular',
  italic: 'NotoSerif-Italic',
} as const;

function Words({ text, size, lineHeight, color, italic = false }: { text: string; size: number; lineHeight: number; color: `#${string}`; italic?: boolean }) {
  return (
    <TextWidget
      text={text}
      allowFontScaling={false}
      style={{ fontFamily: italic ? FONT.italic : FONT.serif, fontSize: size, lineHeight: Math.round(lineHeight), color }}
    />
  );
}

/** The words as a plain array of elements (no fragments, nothing that returns null). */
function words(state: PrayerWidgetState, plan: PrayerTextPlan, fill: number): React.JSX.Element[] {
  if (state.kind === 'prayer' && plan.kind === 'prayer') {
    const name = <Words key="name" text={state.name} size={plan.nameSize} lineHeight={plan.nameSize * NAME_LINE} color={C.cream} />;
    const time = <Words key="time" text={state.time} size={plan.timeSize} lineHeight={plan.timeSize * TIME_LINE} color={C.gold} />;
    const gap = <FlexWidget key="gap" style={{ height: LINE.gap }} />;
    const bar = <NextPrayerLine key="bar" fill={fill} />;
    const spacer = <FlexWidget key="spacer" style={{ flex: 1 }} />;
    if (plan.stacked) return [spacer, name, time, gap, bar];
    // The bar gets its own right-aligned row under the name and time, so the
    // two stay level (inside the row it pushed the time 5 dp above the name).
    return [
      spacer,
      <FlexWidget
        key="line"
        style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'space-between', alignItems: 'flex-end' }}
      >
        {name}
        {time}
      </FlexWidget>,
      gap,
      <FlexWidget key="barRow" style={{ flexDirection: 'row', width: 'match_parent', justifyContent: 'flex-end' }}>
        {bar}
      </FlexWidget>,
    ];
  }
  if (plan.kind !== 'message') return [];
  const out: React.JSX.Element[] = [];
  if (plan.kicker) {
    out.push(<Words key="kicker" text={plan.kicker} size={KICKER.size} lineHeight={KICKER.lineHeight} color={C.gold} italic />);
    out.push(<FlexWidget key="gap" style={{ height: KICKER.gap }} />);
  }
  out.push(<Words key="text" text={plan.text} size={plan.size} lineHeight={plan.size * FIT.latinLineHeight} color={C.cream} />);
  return out;
}

/** What a screen reader says: the words the widget shows. */
function label(state: PrayerWidgetState): string {
  switch (state.kind) {
    case 'prayer':
      return `${state.name}, ${state.time}.`;
    case 'locked':
      return `${state.kicker}. ${state.text}`;
    default:
      return state.text;
  }
}

export function SakinaPrayerWidget({ state, box, nowSec }: { state: PrayerWidgetState; box: WidgetBox; nowSec: number }) {
  const plan = planPrayerText(state, box);
  const click =
    'url' in state
      ? { clickAction: 'OPEN_URI' as const, clickActionData: { uri: state.url } }
      : { clickAction: 'OPEN_APP' as const };
  return (
    <OverlapWidget
      {...click}
      accessibilityLabel={label(state)}
      style={{ width: 'match_parent', height: 'match_parent', borderRadius: 24, backgroundColor: C.night }}
    >
      <SvgWidget svg={minaretSvg(state, box)} style={{ width: box.width, height: box.height }} />
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', height: 'match_parent', padding: FIT.inset }}>
        {words(state, plan, lineFill(state, nowSec))}
      </FlexWidget>
    </OverlapWidget>
  );
}
