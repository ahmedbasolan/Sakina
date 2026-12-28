import React, { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { HopeJourneyCard } from '../journeys/HopeJourneyCard';
import { PressScale } from '../PressScale';
import type { ActivePath } from '../../hooks/useHomeData';
import { BorderRadius, Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { archPath } from '../../utils/archPath';
import { clampDone } from '../../utils/journeyCorridor';
import { HOPE_PATH_ID, journeyProgressLine } from '../../utils/journeyShelf';
import { journeyTones } from '../../utils/journeyTones';

const MIN_TOUCH = 44;
const LARGE_TEXT = 1.3;
const WIDEST_ARCH = 17;
const ARCH_SHAPE = 23 / 17;
/** How much of an arch's share of the row is the space beside it. */
const GAP_SHARE = 0.29;
const WIDEST_GAP = 7;

/** One row of arches, however many days, in the width there is. */
export function smallArches(total: number, row: number): { width: number; gap: number } {
  const share = row / Math.max(total, 1);
  const gap = Math.min(WIDEST_GAP, share * GAP_SHARE);
  return { width: Math.min(WIDEST_ARCH, share - gap), gap };
}

function ArchRow({ total, done, color }: { total: number; done: number; color: string }) {
  const [row, setRow] = useState(0);
  const tones = journeyTones(color);
  const { width, gap } = smallArches(total, row);
  const height = WIDEST_ARCH * ARCH_SHAPE;
  const shape = archPath(width, Math.min(height, width * 2));
  const finished = clampDone(total, done);

  return (
    <View
      testID="small-arches"
      style={[styles.arches, { height }]}
      onLayout={({ nativeEvent }) => setRow(nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shape !== '' && (
        <Svg width={row} height={height}>
          {Array.from({ length: total }, (_, day) => {
            const lit = day < finished;
            const next = day === finished;
            return (
              <Path
                key={day}
                testID={lit ? 'arch-done' : next ? 'arch-next' : 'arch-ahead'}
                d={shape}
                transform={`translate(${day * (width + gap)}, ${height - Math.min(height, width * 2)})`}
                fill={lit ? tones.accent : 'none'}
                stroke={lit || next ? tones.accent : tones.border}
                strokeWidth={1.2}
              />
            );
          })}
        </Svg>
      )}
    </View>
  );
}

interface HomeJourneyCardProps {
  path: ActivePath;
  onOpen: () => void;
  onSeeAll: () => void;
}

/** The journey they are on, with a way to the others. */
export function HomeJourneyCard({ path, onOpen, onSeeAll }: HomeJourneyCardProps) {
  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.heading} accessibilityRole="header">
          Sacred Journey
        </Text>
        <PressScale onPress={onSeeAll} style={styles.all} accessibilityRole="button">
          <Text style={styles.allText}>All paths</Text>
          <Ionicons name="chevron-forward" size={14} color={Colors.text.muted} />
        </PressScale>
      </View>
      {path.pathId === HOPE_PATH_ID ? (
        <HopeJourneyCard title={path.title} onOpen={onOpen} style={styles.hope} />
      ) : (
        <JourneyBox path={path} onOpen={onOpen} />
      )}
    </View>
  );
}

function JourneyBox({ path, onOpen }: Pick<HomeJourneyCardProps, 'path' | 'onOpen'>) {
  const tones = journeyTones(path.color);
  const stacked = useWindowDimensions().fontScale > LARGE_TEXT;
  const action = path.doneDays === 0 ? 'Begin' : 'Continue';

  return (
    // The box is a second, silent way in: screen readers use the button.
    <PressScale
      testID="journey-box"
      accessible={false}
      importantForAccessibility="no"
      focusable={false}
      onPress={onOpen}
      style={[styles.box, { borderColor: tones.border }]}
    >
      <LinearGradient
        colors={[tones.box, tones.boxEnd]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.titleRow}>
        <MaterialCommunityIcons name={path.icon} size={28} color={tones.accent} />
        <View style={styles.words}>
          {path.title !== path.stepTitle ? (
            <Text style={[styles.name, { color: tones.accent }]}>{path.title}</Text>
          ) : null}
          <Text style={styles.title}>{path.stepTitle}</Text>
          {path.stepFocus ? <Text style={styles.focus}>{path.stepFocus}</Text> : null}
        </View>
      </View>
      <View testID="journey-footer" style={[styles.footer, stacked && styles.footerStacked]}>
        <View style={!stacked && styles.words}>
          <ArchRow total={path.totalDays} done={path.doneDays} color={path.color} />
          <Text style={styles.focus}>{journeyProgressLine(path.doneDays, path.totalDays, false)}</Text>
        </View>
        <PressScale
          onPress={onOpen}
          style={[styles.button, { backgroundColor: tones.accent }]}
          accessibilityRole="button"
          accessibilityLabel={`${action} ${path.title}`}
        >
          <Text style={[styles.buttonText, { color: tones.ink }]}>{action}</Text>
        </PressScale>
      </View>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  heading: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  all: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, minHeight: MIN_TOUCH },
  allText: { fontSize: Typography.sizes.body, color: Colors.text.muted },
  hope: { marginTop: 0 },
  box: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg },
  words: { flex: 1 },
  name: { marginBottom: Spacing.xs, fontSize: Typography.sizes.small },
  title: {
    fontFamily: Typography.fonts.serif,
    fontSize: Typography.sizes.h2,
    color: Colors.text.primary,
  },
  focus: { marginTop: Spacing.xs, fontSize: Typography.sizes.small, color: Colors.text.secondary },
  footer: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.lg },
  footerStacked: { flexDirection: 'column', alignItems: 'stretch' },
  arches: { overflow: 'hidden' },
  button: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    borderRadius: BorderRadius.full,
  },
  buttonText: { textAlign: 'center', fontSize: Typography.sizes.body, fontWeight: '700' },
});
