import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { PathPhase, PathStep } from '../../types';
import { archPath } from '../../utils/archPath';
import { journeyTones } from '../../utils/journeyTones';
import { PressScale } from '../PressScale';

const ARCH_WIDTH = 34;
const ARCH_HEIGHT = 44;
const ROW_MIN = 68;
const LINE = 2;
const SHAPE = archPath(ARCH_WIDTH, ARCH_HEIGHT);

interface DayPathProps {
  steps: PathStep[];
  completedDays: number[];
  /** The furthest day open. Days after it wait. */
  currentDay: number;
  /** Every day is open and none is singled out. */
  finished: boolean;
  /** Off for the Hope journey: no ticks, no "done", no day numbers. */
  showProgress: boolean;
  color: string;
  phases?: PathPhase[];
  onOpen: (step: PathStep) => void;
}

/** The days of a journey as one path of small arches. */
export function DayPath({
  steps,
  completedDays,
  currentDay,
  finished,
  showProgress,
  color,
  phases,
  onOpen,
}: DayPathProps) {
  const tones = journeyTones(color);

  const row = (step: PathStep, i: number, group: PathStep[]) => {
    const done = showProgress && completedDays.includes(step.day);
    const current = !finished && step.day === currentDay && !done;
    const waiting = !finished && step.day > currentDay;
    const state = done ? ', done' : waiting ? ', not open yet' : current && showProgress ? ', next' : '';
    const fill = done ? tones.litBottom : current ? tones.box : Colors.background.secondary;
    const stroke = current ? Colors.accent.light : done ? tones.accent : Colors.text.steel;
    const line = done ? tones.accent : tones.border;

    return (
      <PressScale
        key={step.id}
        onPress={() => onOpen(step)}
        disabled={waiting}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={
          showProgress ? `Day ${step.day}${state}, ${step.title}` : `${step.title}${state}`
        }
        accessibilityState={{ disabled: waiting }}
      >
        {i > 0 && <View style={[styles.line, styles.above, { backgroundColor: line }]} />}
        {i < group.length - 1 && (
          <View style={[styles.line, styles.below, { backgroundColor: line }]} />
        )}
        <View style={styles.arch}>
          <Svg width={ARCH_WIDTH} height={ARCH_HEIGHT} style={StyleSheet.absoluteFill}>
            <Path d={SHAPE} fill={fill} stroke={stroke} strokeWidth={current ? 2 : 1.4} />
          </Svg>
          {done ? (
            <MaterialCommunityIcons
              testID="day-tick"
              name="check"
              size={18}
              color={Colors.accent.light}
            />
          ) : showProgress ? (
            <Text style={styles.number} maxFontSizeMultiplier={1.2}>
              {step.day}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.title, waiting && styles.waiting]}>{step.title}</Text>
        {!waiting && (
          <MaterialCommunityIcons name="chevron-right" size={22} color={Colors.text.steel} />
        )}
      </PressScale>
    );
  };

  if (!phases) return <View>{steps.map(row)}</View>;
  return (
    <View>
      {phases.map((phase) => (
        <View key={phase.label} style={styles.phase}>
          <Text style={[styles.phaseLabel, { color: tones.accent }]} accessibilityRole="header">
            {phase.label}
          </Text>
          {steps.filter((s) => s.day >= phase.startDay && s.day <= phase.endDay).map(row)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, minHeight: ROW_MIN },
  line: { position: 'absolute', left: (ARCH_WIDTH - LINE) / 2, width: LINE },
  above: { top: 0, bottom: '50%' },
  below: { top: '50%', bottom: 0 },
  arch: {
    width: ARCH_WIDTH,
    height: ARCH_HEIGHT,
    paddingTop: ARCH_HEIGHT / 5, // below the pointed part
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontSize: Typography.sizes.small, color: Colors.text.primary },
  title: {
    flex: 1,
    paddingVertical: Spacing.sm,
    fontSize: Typography.sizes.body,
    lineHeight: 23,
    color: Colors.text.primary,
  },
  waiting: { color: Colors.text.secondary },
  phase: { marginBottom: Spacing.lg },
  phaseLabel: {
    fontSize: Typography.sizes.body,
    fontFamily: Typography.fonts.serif,
    marginBottom: Spacing.sm,
  },
});
