import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Need, NEEDS } from '../../data/duaData';
import { Colors, NeedArch, NeedGlass, Spacing, Typography } from '../../theme/DesignSystem';
import { PressScale } from '../PressScale';
import { ArchFrame } from './ArchFrame';

const ICONS: Record<string, string> = {
  provision: 'M12 21V10M12 10c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2-5-6-5 0 3 2 5 6 5z',
  direction: 'M12 3a9 9 0 100 18 9 9 0 000-18zM15.5 8.5l-2 5-5 2 2-5z',
  marriage: 'M9 8a5 5 0 100 10A5 5 0 009 8zM15 8a5 5 0 100 10 5 5 0 000-10z',
  family: 'M4 20v-8l8-6 8 6v8zM12 20v-5',
  forgiveness: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z',
  ease: 'M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0',
  strength: 'M3 19L9 8l4 6 2-3 6 8z',
  protection: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
  gratitude: 'M12 20C6 16 3 12 3 9a4.5 4.5 0 019-1.5A4.5 4.5 0 0121 9c0 3-3 7-9 11z',
};

const GAP = Spacing.md;
/** Room the longest name, "Forgiveness", takes at text scale 1. */
const LONGEST_NAME = 82;

/** As many arches in a row as fit without breaking a name. */
function columnsFor(width: number, fontScale: number): number {
  const most = fontScale >= 1.8 ? 1 : fontScale >= 1.3 ? 2 : 3;
  for (let columns = most; columns > 1; columns--) {
    const arch = (width - Spacing.xl * 2 - GAP * (columns - 1)) / columns;
    if (arch - Spacing.xs * 2 >= LONGEST_NAME * fontScale) return columns;
  }
  return 1;
}

export function NeedGrid({ onPick }: { onPick: (needId: string) => void }) {
  const { width, fontScale } = useWindowDimensions();
  const columns = columnsFor(width, fontScale);
  const rows: Need[][] = [];
  for (let i = 0; i < NEEDS.length; i += columns) rows.push(NEEDS.slice(i, i + columns));

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].id} testID="need-row" style={styles.row}>
          {row.map((need) => (
            <PressScale
              key={need.id}
              onPress={() => onPick(need.id)}
              style={styles.cell}
              accessibilityRole="button"
              accessibilityLabel={`${need.label}, ${need.sub}`}
            >
              <ArchFrame glass={NeedGlass[need.id]} style={styles.arch}>
                <View style={styles.icon}>
                  <Svg width={24} height={24} viewBox="0 0 24 24">
                    <Path
                      d={ICONS[need.id]}
                      fill="none"
                      stroke={Colors.accent.light}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </View>
                <Text style={styles.label}>{need.label}</Text>
                <Text style={styles.sub}>{need.sub}</Text>
              </ArchFrame>
            </PressScale>
          ))}
          {/* Keeps a short last row in line with the rows above it. */}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={i} style={styles.cell} />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: Spacing.sm },
  row: { flexDirection: 'row', gap: GAP },
  cell: { flex: 1 },
  arch: {
    flexGrow: 1,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.xs,
    paddingBottom: Spacing.md,
  },
  // The arch is already wide enough for the icon below its tip.
  icon: { marginTop: -Spacing.md },
  label: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.small,
    fontWeight: '700',
    textAlign: 'center',
    color: Colors.text.primary,
  },
  sub: {
    fontFamily: Typography.fonts.latin,
    fontSize: Typography.sizes.detail,
    lineHeight: 16,
    textAlign: 'center',
    color: NeedArch.line,
  },
});
