import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Dua } from '../../data/duaData';
import { Colors, Spacing, Typography } from '../../theme/DesignSystem';
import { PressScale } from '../PressScale';
import { ArchFrame } from './ArchFrame';

const LARGE_TEXT = 1.3;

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
          <ArchFrame lit={i === open} style={styles.window}>
            <Text style={[styles.label, i === open && styles.labelLit]}>{dua.lab}</Text>
          </ArchFrame>
        </PressScale>
      ))}
    </View>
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
  labelLit: { color: Colors.background.primary },
});
