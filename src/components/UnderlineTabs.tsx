import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, Spacing, Typography } from '../theme/DesignSystem';
import { PressScale } from './PressScale';

export interface UnderlineTab<K extends string> {
  key: K;
  label: string;
  count?: number;
}

interface UnderlineTabsProps<K extends string> {
  tabs: UnderlineTab<K>[];
  active: K;
  onChange: (key: K) => void;
}

const MIN_TOUCH = 44;

/** Text tabs with a count. They wrap at large text sizes rather than clip. */
export function UnderlineTabs<K extends string>({ tabs, active, onChange }: UnderlineTabsProps<K>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {tabs.map(({ key, label, count }) => {
        const selected = key === active;
        return (
          <PressScale
            key={key}
            onPress={() => onChange(key)}
            style={[styles.tab, selected && styles.tabActive]}
            accessibilityRole="tab"
            accessibilityLabel={count ? `${label}, ${count}` : label}
            accessibilityState={{ selected }}
          >
            <Text style={[styles.label, selected && styles.labelActive]}>{label}</Text>
            {count ? <Text style={[styles.count, selected && styles.countActive]}>{count}</Text> : null}
          </PressScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.xl },
  tab: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: Colors.accent.primary },
  label: { fontSize: Typography.sizes.body, color: Colors.text.secondary },
  labelActive: { color: Colors.text.primary },
  count: { fontSize: Typography.sizes.small, color: Colors.text.muted },
  countActive: { color: Colors.accent.primary },
});
