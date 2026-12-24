import React from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Dua } from '../../data/duaData';
import { useLight } from '../../hooks/useLight';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { PressScale } from '../PressScale';
import { ArchFrame } from './ArchFrame';

const LARGE_TEXT = 1.3;
const LIGHT_MS = 300;

interface DuaWindowsProps {
  duas: Dua[];
  open: number;
  onOpen: (index: number) => void;
}

/** A topic's three duas. Only the open one is lit: this is not progress. */
export function DuaWindows({ duas, open, onOpen }: DuaWindowsProps) {
  const stacked = useWindowDimensions().fontScale >= LARGE_TEXT;
  return (
    <View
      testID="dua-windows"
      style={[styles.row, stacked && styles.column]}
      accessibilityRole="tablist"
    >
      {duas.map((dua, i) => (
        <PressScale
          key={dua.id}
          onPress={() => onOpen(i)}
          style={!stacked && styles.cell}
          accessibilityRole="tab"
          accessibilityLabel={dua.lab}
          accessibilityState={{ selected: i === open }}
        >
          <Pane label={dua.lab} lit={i === open} />
        </PressScale>
      ))}
    </View>
  );
}

/** The label is drawn twice, so its words change with the light behind them. */
function Pane({ label, lit }: { label: string; lit: boolean }) {
  const { light, dark } = useLight(lit, LIGHT_MS);
  return (
    <ArchFrame light={light} style={styles.window}>
      <View>
        <Animated.Text testID="label-light" style={[styles.label, { opacity: dark }]}>
          {label}
        </Animated.Text>
        <Animated.Text
          testID="label-dark"
          style={[styles.label, styles.labelLit, { opacity: light }]}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {label}
        </Animated.Text>
      </View>
    </ArchFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: Spacing.md },
  column: { flexDirection: 'column' },
  cell: { flex: 1 },
  window: {
    flexGrow: 1,
    minHeight: 72,
    alignItems: 'center',
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  label: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '600',
    textAlign: 'center',
    color: Colors.text.secondary,
  },
  labelLit: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    color: Colors.background.primary,
  },
});
