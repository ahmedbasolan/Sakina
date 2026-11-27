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
 * - each text block's version comes from `fit.ts`'s pessimistic estimate;
 * - no TextWidget ever has maxLines, truncate or adjustsFontSizeToFit (the
 *   last shrinks to 1 sp), and every one has allowFontScaling={false};
 * - the tests in __tests__/SakinaPathWidget.test.tsx enforce both.
 */
import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { WidgetState } from '../services/widget/widgetState';
import { SIZES, titleSize, verseTier, type WidgetBox, FIT } from './fit';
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

type TextKind = 'kicker' | 'kickerGold' | 'headline' | 'body' | 'arabic' | 'ref' | 'dayLabel';

function Text({ text, kind, size }: { text: string; kind: TextKind; size: number }) {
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

/** The marks row is drawn only for 1–14 days; callers check this first (no null components). */
const showMarks = (day: number, of: number) => day >= 1 && of >= 1 && of <= 14;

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
 * The rows of one state, as a plain array. No fragments and no component that
 * returns null: the library's converter calls components until it reaches one
 * of its own primitives and crashes on either (`buildWidgetTree`).
 */
function rows(state: WidgetState, box: WidgetBox): React.JSX.Element[] {
  switch (state.kind) {
    case 'locked':
      return [
        <Text key="k" kind="kickerGold" text={state.kicker} size={SIZES.kicker} />,
        <Spacer key="s1" min={6} />,
        <Text key="t" kind="headline" text={state.text} size={17} />,
        <Spacer key="s2" min={6} />,
      ];
    case 'checkin':
      return [
        <Spacer key="s" />,
        <Text key="t" kind="headline" text={state.text} size={19} />,
        <Gap key="g" h={6} />,
        <Text key="sub" kind="kicker" text={state.sub} size={SIZES.kicker} />,
      ];
    case 'gentle':
      return [<Spacer key="s" />, <Text key="t" kind="headline" text={state.text} size={17} />];
    case 'journey': {
      const out = [
        <Text key="k" kind="kicker" text={state.kicker} size={SIZES.kicker} />,
        <Spacer key="s" min={6} />,
        <Text key="d" kind="dayLabel" text={state.dayLabel} size={SIZES.dayLabel} />,
        <Gap key="g" h={3} />,
        <Text key="t" kind="headline" text={state.title} size={titleSize(state.title, box)} />,
      ];
      if (showMarks(state.day, state.of)) out.push(<Marks key="m" day={state.day} of={state.of} />);
      return out;
    }
    case 'verse': {
      const tier = verseTier(state, box);
      const body =
        tier === 'both'
          ? [
              <Text key="ar" kind="arabic" text={state.arabic} size={SIZES.arabic} />,
              <Gap key="g0" h={4} />,
              <Text key="en" kind="body" text={state.english} size={SIZES.englishWithArabic} />,
            ]
          : tier === 'english'
            ? [<Text key="en" kind="body" text={state.english} size={SIZES.englishAlone} />]
            : [<Text key="fb" kind="headline" text={state.fallback} size={SIZES.fallback} />];
      return [
        <Text key="k" kind="kicker" text={state.kicker} size={SIZES.kicker} />,
        <Spacer key="s1" min={6} />,
        ...body,
        <Gap key="g1" h={5} />,
        <Text key="r" kind="ref" text={state.ref} size={SIZES.ref} />,
        <Spacer key="s2" />,
      ];
    }
    case 'reflection':
      return [
        <Text key="k" kind="kicker" text={state.kicker} size={SIZES.kicker} />,
        <Spacer key="s1" min={6} />,
        <Text key="t" kind="headline" text={state.text} size={17} />,
        <Spacer key="s2" min={6} />,
        <Text key="r" kind="ref" text={state.ref} size={SIZES.ref} />,
      ];
  }
}

/** What a screen reader says for the whole widget: its visible words. */
function label(state: WidgetState, box: WidgetBox): string {
  switch (state.kind) {
    case 'locked':
      return `${state.kicker}. ${state.text}`;
    case 'checkin':
      return `${state.text} ${state.sub}`;
    case 'gentle':
      return state.text;
    case 'journey':
      return `${state.kicker}. ${state.dayLabel}. ${state.title}`;
    case 'verse': {
      const tier = verseTier(state, box);
      return `${state.kicker}. ${tier === 'fallback' ? state.fallback : state.english} ${state.ref}`;
    }
    case 'reflection':
      return `${state.kicker}. ${state.text} ${state.ref}`;
  }
}

export function SakinaPathWidget({ state, box }: { state: WidgetState; box: WidgetBox }) {
  const click =
    'url' in state
      ? { clickAction: 'OPEN_URI' as const, clickActionData: { uri: state.url } }
      : { clickAction: 'OPEN_APP' as const };
  return (
    <OverlapWidget
      {...click}
      accessibilityLabel={label(state, box)}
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
        {rows(state, box)}
      </FlexWidget>
    </OverlapWidget>
  );
}
