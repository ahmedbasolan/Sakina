// The rows and cards of the Settings family of screens.
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Spacing, Typography, BorderRadius } from '../theme/DesignSystem';

// ─── Reusable row ────────────────────────────────────────────────────────────

interface SettingRowProps {
  label: string;
  value?: string;
  icon?: string;
  onPress?: () => void;
  showToggle?: boolean;
  toggleValue?: boolean;
  onToggle?: (value: boolean) => void;
  isDestructive?: boolean;
  disabled?: boolean;
  /** For a row picked from a list: a checkmark on the current one, no chevron. */
  checked?: boolean;
}

export const SettingRow = ({
  label,
  value,
  icon,
  onPress,
  showToggle,
  toggleValue,
  onToggle,
  isDestructive,
  disabled,
  checked,
}: SettingRowProps) => (
  <TouchableOpacity
    style={[settingsStyles.row, disabled && settingsStyles.rowDisabled]}
    onPress={onPress}
    activeOpacity={onPress && !disabled ? 0.7 : 1}
    disabled={disabled}
    accessibilityRole={showToggle ? undefined : 'button'}
    accessibilityLabel={label}
    accessibilityState={{ disabled: !!disabled, selected: checked }}
  >
    <View style={settingsStyles.rowLeft}>
      {icon && (
        <Ionicons
          name={icon as any}
          size={17}
          color={isDestructive ? 'rgba(255, 80, 80, 0.6)' : 'rgba(240, 220, 190, 0.50)'}
          style={settingsStyles.rowIconGap}
        />
      )}
      <Text style={[settingsStyles.rowLabel, isDestructive && settingsStyles.destructiveText, disabled && settingsStyles.disabledText]}>
        {label}
      </Text>
    </View>
    <View style={settingsStyles.rowRight}>
      {value ? <Text style={settingsStyles.rowValue}>{value}</Text> : null}
      {showToggle ? (
        <Switch
          value={toggleValue}
          onValueChange={onToggle}
          trackColor={{ false: 'rgba(255,255,255,0.12)', true: Colors.accent.primary }}
          thumbColor="#f4f3f4"
        />
      ) : checked !== undefined ? (
        checked ? <Ionicons name="checkmark" size={18} color={Colors.accent.primary} /> : null
      ) : onPress && !disabled ? (
        <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.18)" />
      ) : null}
    </View>
  </TouchableOpacity>
);

// ─── Section header ───────────────────────────────────────────────────────────

export const SectionHeader = ({ title }: { title: string }) => (
  <Text style={settingsStyles.sectionTitle}>{title}</Text>
);

export const settingsStyles = StyleSheet.create({
  // ── Section header ──────────────────────────────────────────────────────────
  sectionTitle: {
    fontSize: Typography.sizes.label,
    fontWeight: '600',
    color: Colors.accent.primary,
    letterSpacing: 1.6,
    marginBottom: Spacing.sm,
    marginTop: Spacing.xl,
    opacity: 0.85,
  },

  // ── Section container ───────────────────────────────────────────────────────
  section: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },

  // ── Row ─────────────────────────────────────────────────────────────────────
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)',
  },
  rowDisabled: {
    opacity: 0.45,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  rowIconGap: {
    marginRight: Spacing.sm,
    width: 20,
  },
  rowLabel: {
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
  },
  destructiveText: {
    color: '#FF5555',
  },
  disabledText: {
    color: 'rgba(255,255,255,0.35)',
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  rowValue: {
    fontSize: Typography.sizes.small,
    color: 'rgba(255,255,255,0.38)',
  },
});
