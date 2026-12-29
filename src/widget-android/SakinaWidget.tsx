/**
 * The Android Home Screen widget: the next prayer, five lanterns for the day
 * and the app's features as buttons (spec: docs/superpowers/specs/2026-12-16-
 * android-widget-redesign-design.md).
 *
 * It decides nothing about WHAT to show. The prayer or message comes from the
 * prayer timeline the app wrote, the buttons and verse from the "Your path"
 * timeline; `widgetLayout.ts` plans sizes and what gives way for this box, and
 * this file only draws the plan.
 *
 * No TextWidget has maxLines, truncate or adjustsFontSizeToFit, every one has
 * allowFontScaling={false}, and the tree holds no fragments and no component
 * that returns null (the library's converter crashes on both). Built from plain
 * arrays of elements for that reason. __tests__/SakinaWidget.test.tsx enforces it.
 */
import React from 'react';
import { FlexWidget, OverlapWidget, SvgWidget, TextWidget } from 'react-native-android-widget';
import type { PrayerWidgetState } from '../services/widget/prayerTimeline';
import type { WidgetButtons } from '../services/widget/widgetState';
import { buttonIconSvg } from './buttonIcons';
import { FIT, type Row, type TextRole, type WidgetBox } from './fit';
import { LANTERN_INITIALS, LANTERN_ORDER, lanternSvg, litIndex } from './lantern';
import { mandalaSvg } from './mandala';
import { FONT_LINE, LANTERN, MESSAGE_LANTERN, planWidget, splitTime, type ButtonRow, type WidgetPlan } from './widgetLayout';

const C = {
  night: '#07111E',
  dusk: '#112439',
  /** `Colors.text.primary`. */
  cream: '#F5EDE3',
  creamSecondary: 'rgba(245, 237, 227, 0.7)',
  creamVerse: 'rgba(245, 237, 227, 0.88)',
  /** An initial under a lantern that is not lit. */
  initial: 'rgba(245, 237, 227, 0.62)',
  pill: 'rgba(245, 237, 227, 0.07)',
  pillBorder: 'rgba(245, 237, 227, 0.3)',
  gold: '#D4AF37',
  clear: 'rgba(212, 175, 55, 0)',
} as const;

/** Font file base names bundled by the config plugin (app.json). */
const FONT = {
  serif: 'NotoSerif-Regular',
  /** The prayer, its time, AM/PM, the lit initial and the button labels. */
  strong: 'NotoSerif-SemiBold',
  italic: 'NotoSerif-Italic',
  arabic: 'AmiriQuran-Regular',
} as const;

const BUTTON_GAP = 8;

type Color = `#${string}` | `rgba(${number}, ${number}, ${number}, ${number})`;

function Words({ text, size, lineHeight, color, font = FONT.serif, align }: { text: string; size: number; lineHeight: number; color: Color; font?: string; align?: 'right' }) {
  return (
    <TextWidget
      text={text}
      allowFontScaling={false}
      style={{ fontFamily: font, fontSize: size, lineHeight: Math.round(lineHeight), color, ...(align ? { textAlign: align, width: 'match_parent' as const } : {}) }}
    />
  );
}

const Gap = ({ h }: { h: number }) => <FlexWidget style={{ height: h }} />;
const Wide = ({ w }: { w: number }) => <FlexWidget style={{ width: w }} />;

const hairlineSvg = (width: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="2" viewBox="0 0 ${width} 2">` +
  `<rect x="24" y="0" width="${Math.max(0, width - 48)}" height="1.2" fill="${C.gold}" fill-opacity="0.55"/></svg>`;

/**
 * The prayer's name and time: on one line (4×2) or the time under the name (2×2).
 * Every word on a line is a direct child of that line's row: Android lines up the
 * baselines of sibling texts, and a row nested in a row has no baseline to offer.
 */
function header(plan: Extract<WidgetPlan, { kind: 'prayer' }>): React.JSX.Element[] {
  const { clock, ampm } = splitTime(plan.time);
  const strong = (key: string, text: string, size: number, color: Color) => (
    <Words key={key} text={text} size={size} lineHeight={size * FONT_LINE} color={color} font={FONT.strong} />
  );
  const name = strong('name', plan.name, plan.nameSize, C.cream);
  const time = [
    strong('clock', clock, plan.timeSize, C.gold),
    ...(ampm ? [<Wide key="gap" w={4} />, strong('ampm', ampm.toUpperCase(), plan.ampmSize, C.gold)] : []),
  ];
  const line = (words: React.JSX.Element[]) => (
    <FlexWidget key="line" style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'flex-end' }}>
      {words}
    </FlexWidget>
  );
  return plan.stacked ? [name, line(time)] : [line([name, <Wide key="between" w={12} />, ...time])];
}

/** Five lanterns; only the shown prayer's is lit, and the other four are one glyph. */
function lanternRow(plan: Extract<WidgetPlan, { kind: 'prayer' }>): React.JSX.Element {
  const lit = litIndex(plan.name);
  return (
    <FlexWidget key="lanterns" style={{ flexDirection: 'row', width: 'match_parent' }}>
      {LANTERN_ORDER.map((prayer, i) => {
        const on = i === lit;
        const size = on ? LANTERN.lit : LANTERN.rest;
        const parts = [
          <FlexWidget key="slot" style={{ height: LANTERN.lit.height, justifyContent: 'flex-end' }}>
            <SvgWidget svg={lanternSvg(on)} style={{ width: size.width, height: size.height }} />
          </FlexWidget>,
          <Gap key="gap" h={LANTERN.gap} />,
          <FlexWidget key="rule" style={{ ...LANTERN.rule, backgroundColor: on ? C.gold : C.clear }} />,
        ];
        if (plan.initials) {
          parts.push(
            <Words
              key="initial"
              text={LANTERN_INITIALS[prayer]}
              size={LANTERN.initial}
              lineHeight={LANTERN.initial * FONT_LINE}
              color={on ? C.gold : C.initial}
              font={on ? FONT.strong : FONT.serif}
            />,
          );
        }
        return (
          <FlexWidget key={prayer} style={{ flex: 1, width: 0, flexDirection: 'column', alignItems: 'center' }}>
            {parts}
          </FlexWidget>
        );
      })}
    </FlexWidget>
  );
}

const ROLE: Record<TextRole, { font: string; color: Color }> = {
  kicker: { font: FONT.italic, color: C.creamSecondary },
  kickerGold: { font: FONT.italic, color: C.gold },
  headline: { font: FONT.serif, color: C.cream },
  body: { font: FONT.serif, color: C.creamVerse },
  arabic: { font: FONT.arabic, color: C.cream },
  ref: { font: FONT.italic, color: C.creamSecondary },
  dayLabel: { font: FONT.serif, color: C.gold },
};

/** The ayah number stays with the last word: alone on a line it reads as a stray mark. Only that space changes. */
const keepAyahNumber = (arabic: string) => arabic.replace(/ ﴿/g, '\u00a0﴿');

/** The planned verse rows as a plain array, so what is drawn is what was measured. */
function verseRows(rows: Row[]): React.JSX.Element[] {
  return rows.map((row) => {
    switch (row.type) {
      case 'text':
        return (
          <Words
            key={row.key}
            text={row.role === 'arabic' ? keepAyahNumber(row.text) : row.text}
            size={row.size}
            lineHeight={row.size * (row.role === 'arabic' ? FIT.arabicLineHeight : FIT.latinLineHeight)}
            color={ROLE[row.role].color}
            font={ROLE[row.role].font}
            align={row.role === 'arabic' ? 'right' : undefined}
          />
        );
      case 'gap':
        return <Gap key={row.key} h={row.h} />;
      case 'spacer':
        return <FlexWidget key={row.key} style={{ flex: 1, height: row.min }} />;
      case 'marks':
        return <Gap key={row.key} h={0} />;
    }
  });
}

/** What a screen reader says for the verse block: its English and reference, the Arabic being sound-only. */
const verseLabel = (rows: Row[]) =>
  rows
    .flatMap((r) => (r.type === 'text' && r.role !== 'arabic' ? [r.text] : []))
    .map((t) => (/[.?!]$/.test(t) ? t : `${t}.`))
    .join(' ');

function buttonRow(row: ButtonRow): React.JSX.Element {
  const pills = row.specs.map((spec, i) => {
    const ink = spec.primary ? C.night : C.cream;
    const inner: React.JSX.Element[] = [];
    if (row.icons) {
      inner.push(<SvgWidget key="icon" svg={buttonIconSvg(spec.id, ink)} style={{ width: 14, height: 14 }} />);
      inner.push(<Wide key="gap" w={5} />);
    }
    inner.push(<Words key="label" text={spec.label} size={row.textSize} lineHeight={row.textSize * FONT_LINE} color={ink} font={FONT.strong} />);
    return (
      <FlexWidget
        key={spec.id}
        clickAction="OPEN_URI"
        clickActionData={{ uri: spec.url }}
        accessibilityLabel={spec.label.replace(' · Day ', ', day ')}
        style={{
          flex: 1,
          // Android adds the shared room to the label's own width; from 0, all pills come out equal.
          width: 0,
          height: row.height,
          borderRadius: row.height / 2,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: spec.primary ? C.gold : C.pill,
          borderWidth: 1,
          borderColor: spec.primary ? C.gold : C.pillBorder,
        }}
      >
        {inner}
      </FlexWidget>
    );
  });
  const spaced = pills.flatMap((pill, i) => (i === 0 ? [pill] : [<Wide key={`gap${i}`} w={BUTTON_GAP} />, pill]));
  return (
    <FlexWidget key="buttons" style={{ flexDirection: 'row', width: 'match_parent', height: row.height }}>
      {spaced}
    </FlexWidget>
  );
}

/** What a screen reader says for the whole widget: the words it shows, no "next". */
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

/** A message's words with the lit lantern beside them (4×2) or above them (2×2). */
function message(plan: Extract<WidgetPlan, { kind: 'message' }>): React.JSX.Element[] {
  const words: React.JSX.Element[] = [];
  if (plan.kicker) {
    words.push(<Words key="kicker" text={plan.kicker} size={11} lineHeight={14} color={C.gold} font={FONT.italic} />);
    words.push(<Gap key="kgap" h={4} />);
  }
  // On the 4×2 the last two words break together, so none is left alone. The 2×2 is too narrow for that to help.
  const text = plan.layout === 'wide' ? plan.text.replace(/ (?=\S+$)/, '\u00a0') : plan.text;
  words.push(<Words key="text" text={text} size={plan.size} lineHeight={plan.size * FIT.latinLineHeight} color={C.cream} />);
  if (!plan.lantern) return words;
  const { width, height, gap } = MESSAGE_LANTERN[plan.layout];
  const lantern = <SvgWidget key="lantern" svg={lanternSvg(true)} style={{ width, height }} />;
  return plan.layout === 'wide'
    ? [
        <FlexWidget key="message" style={{ flexDirection: 'row', width: 'match_parent', alignItems: 'center' }}>
          {[lantern, <Wide key="lgap" w={gap} />, <FlexWidget key="words" style={{ flex: 1, width: 0, flexDirection: 'column' }}>{words}</FlexWidget>]}
        </FlexWidget>,
      ]
    : [
        <FlexWidget key="message" style={{ flexDirection: 'column', width: 'match_parent' }}>
          {[lantern, <Gap key="lgap" h={gap} />, ...words]}
        </FlexWidget>,
      ];
}

function content(state: PrayerWidgetState, plan: WidgetPlan): React.JSX.Element[] {
  const out: React.JSX.Element[] = [];
  if (plan.kind === 'prayer' && state.kind === 'prayer') {
    out.push(...header(plan));
    if (plan.lanterns) {
      // On the 4×2 a quarter of the spare height goes above the lanterns: the time's line already leaves
      // room under its digits. The 2×2 has too little to share, and with a verse it all goes above the buttons.
      const shares = plan.layout === 'wide' && !plan.verse;
      out.push(shares ? <FlexWidget key="g1" style={{ flex: 1, height: plan.gap }} /> : <Gap key="g1" h={plan.gap} />);
      out.push(lanternRow(plan));
    }
    if (plan.verse) {
      out.push(<Gap key="g2" h={plan.gap} />);
      out.push(
        <FlexWidget
          key="verse"
          clickAction="OPEN_URI"
          clickActionData={{ uri: plan.buttons.specs.find((s) => s.id === 'verse')?.url ?? 'sakina://widget/verse' }}
          accessibilityLabel={verseLabel(plan.verse)}
          style={{ flexDirection: 'column', width: 'match_parent' }}
        >
          {verseRows(plan.verse)}
        </FlexWidget>,
      );
    }
    out.push(<FlexWidget key="space" style={{ flex: 3, height: plan.gap }} />);
    out.push(buttonRow(plan.buttons));
    return out;
  }
  if (plan.kind === 'message') {
    out.push(<FlexWidget key="above" style={{ flex: 1 }} />);
    out.push(...message(plan));
    out.push(<FlexWidget key="below" style={{ flex: 1 }} />);
    if (plan.buttons.specs.length > 0) {
      out.push(<Gap key="bgap" h={plan.gap} />);
      out.push(buttonRow(plan.buttons));
    }
  }
  return out;
}

export function SakinaWidget({ prayer, buttons, box }: { prayer: PrayerWidgetState; buttons: WidgetButtons; box: WidgetBox }) {
  const plan = planWidget(prayer, buttons, box);
  const click =
    'url' in prayer
      ? { clickAction: 'OPEN_URI' as const, clickActionData: { uri: prayer.url } }
      : { clickAction: 'OPEN_APP' as const };
  const layers: React.JSX.Element[] = [];
  if (plan.mandala) layers.push(<SvgWidget key="mandala" svg={mandalaSvg(box)} style={{ width: box.width, height: box.height }} />);
  layers.push(<SvgWidget key="rule" svg={hairlineSvg(box.width)} style={{ width: box.width, height: 2 }} />);
  layers.push(
    <FlexWidget
      key="content"
      style={{ flexDirection: 'column', width: 'match_parent', height: 'match_parent', paddingHorizontal: plan.padX, paddingTop: plan.padTop, paddingBottom: plan.padBottom }}
    >
      {content(prayer, plan)}
    </FlexWidget>,
  );
  return (
    <OverlapWidget
      {...click}
      accessibilityLabel={label(prayer)}
      style={{
        width: 'match_parent',
        height: 'match_parent',
        borderRadius: 24,
        backgroundGradient: { from: C.dusk, to: C.night, orientation: 'TOP_BOTTOM' },
      }}
    >
      {layers}
    </OverlapWidget>
  );
}
