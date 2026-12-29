import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { SettingRow, SectionHeader, settingsStyles } from '../components/SettingsRows';
import { PreferencesService } from '../services/preferencesService';
import { METHOD_IDS, methodForCountry, methodLabel } from '../services/prayer/methods';
import { getUserLocation } from '../services/locationStorage';
import { WidgetService } from '../services/widget/widgetService';
import { topUpScheduledNotifications } from '../services/notificationTopUpTask';
import { logServiceError } from '../services/errorLoggingService';
import { Colors, Spacing, Typography } from '../theme/DesignSystem';
import { MethodChoice, PrayerName } from '../types';

const PRAYERS: PrayerName[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const MAX = 30;
const HIT_SLOP = { top: 12, right: 12, bottom: 12, left: 12 };

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function PrayerCalculationScreen({ navigation }: { navigation: any }) {
  const insets = useSafeAreaInsets();
  const service = PreferencesService.getInstance();
  const [prefs, setPrefs] = useState(() => service.getPreferences());
  // Dubai is what every time is computed for when no location is saved.
  const [country, setCountry] = useState('UAE');
  const [showMethods, setShowMethods] = useState(false);

  useEffect(() => {
    service.initialize().then(() => setPrefs({ ...service.getPreferences() }));
    getUserLocation().then((saved) => {
      if (saved && (saved.country || saved.latitude !== undefined)) setCountry(saved.country);
    });
  }, [service]);

  // One reschedule at a time: quick taps must not cancel and schedule over
  // each other, and one still waiting already covers any later change.
  const running = useRef<Promise<void>>(Promise.resolve());
  const queued = useRef(false);
  const reschedule = useCallback(() => {
    if (queued.current) return;
    queued.current = true;
    running.current = running.current.then(async () => {
      queued.current = false;
      try {
        // Reschedules alerts and refreshes widgets and the Live Activity. It
        // does nothing with every reminder off, so the widgets are done here.
        if (!(await topUpScheduledNotifications())) {
          await WidgetService.getInstance().refreshTimings();
        }
      } catch (error) {
        logServiceError('PrayerCalculationScreen', 'reschedule', error instanceof Error ? error : new Error(String(error)));
      }
    });
  }, []);

  const apply = useCallback(
    async (change: () => Promise<void>) => {
      await change();
      setPrefs({ ...service.getPreferences() });
      reschedule();
    },
    [service, reschedule],
  );

  const automatic = `Automatic (${methodLabel(methodForCountry(country), country)})`;
  const choices: MethodChoice[] = ['auto', ...METHOD_IDS];
  const nameOf = (m: MethodChoice) => (m === 'auto' ? automatic : methodLabel(m, country));

  return (
    <LinearGradient colors={Colors.celestialWash} style={styles.container}>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, Spacing.xl) }]}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={22} color={Colors.text.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Prayer calculation</Text>
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.xxxl }]}
        showsVerticalScrollIndicator={false}
      >
        <SectionHeader title="METHOD" />
        <View style={settingsStyles.section}>
          <SettingRow
            label="Method"
            value={nameOf(prefs.calculationMethod)}
            onPress={() => setShowMethods((open) => !open)}
          />
          {showMethods &&
            choices.map((m) => (
              <SettingRow
                key={m}
                label={m === 'auto' ? 'Automatic' : nameOf(m)}
                checked={m === prefs.calculationMethod}
                onPress={() => {
                  setShowMethods(false);
                  void apply(() => service.setCalculationMethod(m));
                }}
              />
            ))}
          <SettingRow
            label="Hanafi Asr Timing"
            showToggle
            toggleValue={prefs.asrMadhab === 'hanafi'}
            onToggle={(on) => void apply(() => service.setAsrMadhab(on ? 'hanafi' : 'standard'))}
          />
        </View>

        <SectionHeader title="ADJUST MINUTES" />
        <View style={settingsStyles.section}>
          {PRAYERS.map((name) => {
            const minutes = prefs.prayerAdjustments[name] ?? 0;
            const step = (by: number, label: string, icon: 'add' | 'remove', disabled: boolean) => (
              <TouchableOpacity
                style={[styles.stepButton, disabled && settingsStyles.rowDisabled]}
                onPress={() => void apply(() => service.setPrayerAdjustment(name, minutes + by))}
                disabled={disabled}
                hitSlop={HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ disabled }}
              >
                <Ionicons name={icon} size={20} color={Colors.accent.primary} />
              </TouchableOpacity>
            );
            return (
              <View key={name} style={[settingsStyles.row, styles.minuteRow]}>
                <Text style={[settingsStyles.rowLabel, styles.minuteName]}>{name}</Text>
                {step(-1, `${name} earlier`, 'remove', minutes <= -MAX)}
                <Text style={styles.minutes}>{signed(minutes)}</Text>
                {step(1, `${name} later`, 'add', minutes >= MAX)}
              </View>
            );
          })}
        </View>

        <View style={[settingsStyles.section, styles.reset]}>
          <SettingRow label="Reset to automatic" onPress={() => void apply(() => service.resetPrayerCalculation())} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  backButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  headerTitle: {
    fontSize: Typography.sizes.h1,
    fontWeight: '700',
    color: Colors.text.primary,
    fontFamily: Typography.fonts.serif,
  },
  content: { padding: Spacing.xl },
  minuteRow: { paddingVertical: Spacing.xs },
  minuteName: { flex: 1 },
  stepButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  minutes: {
    minWidth: Spacing.xxxl,
    textAlign: 'center',
    fontSize: Typography.sizes.body,
    color: Colors.text.primary,
    fontVariant: ['tabular-nums'],
  },
  reset: { marginTop: Spacing.xl },
});
