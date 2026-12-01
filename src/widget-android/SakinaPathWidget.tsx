/**
 * The square widget on Android, built from react-native-android-widget's
 * primitives (spec: docs/superpowers/specs/2026-11-27-android-widget-design.md).
 *
 * It decides nothing about WHAT to show: the state, its words and its tap
 * target all come from `widgetStateFor` (src/services/widget/widgetState.ts),
 * shared with the iPhone widget. It only decides how to lay that out at this
 * widget's size.
 *
 * The library turns this tree into a picture, so text past the edge would be
 * cut silently. Therefore:
 * - every state is drawn from `fit.ts`'s `planRows`, the layout its
 *   pessimistic estimate says fits this size;
 * - no TextWidget ever has maxLines, truncate or adjustsFontSizeToFit (the
 *   last shrinks to 1 sp), and every one has allowFontScaling={false};
 * - the tests in __tests__/SakinaPathWidget.test.tsx enforce both.
 */
import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetState } from '../services/widget/widgetState';
import { FIT, planRows, type Row, type TextRole, type WidgetBox } from './fit';
import { mandalaSvg } from './mandala';

const C = {
  night: '#07111E',
  dusk: '#0F1F30',
  cream: '#F5EDE3',
  creamSecondary: 'rgba(245, 237, 227, 0.7)',
  creamVerse: 'rgba(245, 237, 227, 0.88)',
  gold: '#D4AF37',
  goldDim: 'rgba(212, 175, 55, 0.55)',
  goldClear: 'rgba(212, 175, 55, 0)',
  track: 'rgba(245, 237, 227, 0.14)',
} as const;

/** Font file base names bundled by the config plugin (app.json). */
const FONT = {
  serif: 'NotoSerif-Regular',
  italic: 'NotoSerif-Italic',
  arabic: 'AmiriQuran-Regular',
} as const;

function Text({ text, kind, size }: { text: string; kind: TextRole; size: number }) {
  const style = {
    kicker: { fontFamily: FONT.italic, color: C.creamSecondary },
    kickerGold: { fontFamily: FONT.italic, color: C.gold },
    headline: { fontFamily: FONT.serif, color: C.cream },
    body: { fontFamily: FONT.serif, color: C.creamVerse },
    arabic: { fontFamily: FONT.arabic, color: C.cream, textAlign: 'right' as const },
    ref: { fontFamily: FONT.italic, color: C.creamSecondary },
    dayLabel: { fontFamily: FONT.serif, color: C.gold, fontWeight: 'bold' as const },
  }[kind];
  return (
    <TextWidget
      text={text}
      allowFontScaling={false}
      style={{
        ...style,
        fontSize: size,
        lineHeight: Math.round(size * (kind === 'arabic' ? FIT.arabicLineHeight : FIT.latinLineHeight)),
        width: 'match_parent',
      }}
    />
  );
}

const Spacer = ({ min = 0 }: { min?: number }) => <FlexWidget style={{ flex: 1, height: min }} />;

/** The Journey's day marks; the plan includes them only for 1–14 days. */
function Marks({ day, of }: { day: number; of: number }) {
  return (
    <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 3, flexGap: 4, marginTop: 8 }}>
      {Array.from({ length: of }, (_, i) => (
        <FlexWidget
          key={i}
          style={{
            flex: 1,
            height: 3,
            borderRadius: 2,
            backgroundColor: i + 1 < day ? C.goldDim : i + 1 === day ? C.gold : C.track,
          }}
        />
      ))}
    </FlexWidget>
  );
}

const Gap = ({ h }: { h: number }) => <FlexWidget style={{ height: h }} />;

/**
 * The planned rows (fit.ts `planRows`) as a plain array of elements, so what
 * is drawn is exactly what was measured. No fragments and no component that
 * returns null: the library's converter calls components until it reaches one
 * of its own primitives and crashes on either (`buildWidgetTree`).
 */
function draw(plan: Row[]): React.JSX.Element[] {
  return plan.map((row) => {
    switch (row.type) {
      case 'text':
        return <Text key={row.key} kind={row.role} text={row.text} size={row.size} />;
      case 'gap':
        return <Gap key={row.key} h={row.h} />;
      case 'spacer':
        return <Spacer key={row.key} min={row.min} />;
      case 'marks':
        return <Marks key={row.key} day={row.day} of={row.of} />;
    }
  });
}

/** What a screen reader says for the whole widget: the words it shows. */
function label(plan: Row[]): string {
  return plan
    .flatMap((row) => (row.type === 'text' ? [row.role === 'arabic' ? '' : row.text] : []))
    .filter(Boolean)
    .map((t) => (/[.?!]$/.test(t) ? t : `${t}.`))
    .join(' ');
}

export function SakinaPathWidget({ state, box }: { state: WidgetState; box: WidgetBox }) {
  const plan = planRows(state, box);
  const click =
    'url' in state
      ? { clickAction: 'OPEN_URI' as const, clickActionData: { uri: state.url } }
      : { clickAction: 'OPEN_APP' as const };
  return (
    <OverlapWidget
      {...click}
      accessibilityLabel={label(plan)}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundGradient: { from: C.night, to: C.dusk, orientation: 'TOP_BOTTOM' },
      }}
    >
      <SvgWidget svg={mandalaSvg(box)} style={{ width: box.width, height: box.height }} />
      {/* The fading gold hairline along the top edge. */}
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', height: 1, marginHorizontal: 26 }}>
        <FlexWidget style={{ flex: 1, height: 1, backgroundGradient: { from: C.goldClear, to: C.gold, orientation: 'LEFT_RIGHT' } }} />
        <FlexWidget style={{ flex: 1, height: 1, backgroundGradient: { from: C.gold, to: C.goldClear, orientation: 'LEFT_RIGHT' } }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', height: 'match_parent', padding: FIT.inset }}>
        {draw(plan)}
      </FlexWidget>
    </OverlapWidget>
  );
}
