/**
 * The saved location's prayer timings, in the shape the schedulers take, plus
 * the saved clock format. Shared by Home, the background top-up task, the Live
 * Activity switch and the Home Screen widgets, so they all use one week.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import PrayerTimesService from './prayerTimesService';
import type { PrayerTimings } from './prayerTimesService';
import { getUserLocation } from './locationStorage';
import { PreferencesService } from './preferencesService';
import { STORAGE_KEYS } from '../constants';
import { toWeeklyTimings } from '../utils/weeklyTimings';

type TimeFormat = '12h' | '24h';

/**
 * The week the prayer card and the notifications are scheduled from: the same
 * seven days the widgets use (`loadWidgetTimings`, 2026-11-30, Ahmed: "both,
 * card and notifications"). GPS: seven days computed on-device, no network.
 * City: each day's own times from the cached calendar month, never day one
 * copied across the week; filled with the last real day only if next month
 * could not be fetched. No saved location: Dubai's day, as before (only the
 * widget asks for a location).
 */
export async function loadSchedulingTimings(): Promise<PrayerTimings[]> {
  return (await loadWidgetTimings()).weekly;
}

/** The clock format AppContext persists, for callers with no React context. */
export async function readTimeFormat(): Promise<TimeFormat> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEYS.timeFormat)) === '12h' ? '12h' : '24h';
  } catch {
    return '24h';
  }
}

/** What the Home Screen widgets are written from (`WidgetService.refreshTimings`). */
export interface WidgetTimings {
  /** Seven days from today, padded for "Your path" (which only needs prayer windows). */
  weekly: PrayerTimings[];
  /** How many leading days of `weekly` are that day's own real times. */
  realDays: number;
  /** False when no location was ever saved: the prayer widget asks for one. */
  located: boolean;
}

const WIDGET_DAYS = 7;

function ymd(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * The prayer widget prints the time, so it may only show a day whose own
 * times are known (spec: 2026-11-27-android-prayer-widget-design.md,
 * "Decided by Ahmed, 2026-11-29"):
 * - GPS: seven days computed on-device, all real.
 * - City: dated days from Aladhan's calendar month (plus the next month when
 *   fewer than seven of this month's days remain). Never the daily lookup's
 *   cross-day fallback: a day is real only if the calendar says it is that day.
 * - No saved location: not located, nothing real — never Dubai's times.
 * `weekly` is always padded to seven days for "Your path", exactly as before
 * (`toWeeklyTimings`), falling back to the daily lookup when no calendar day
 * is known.
 */
export async function loadWidgetTimings(now: Date = new Date()): Promise<WidgetTimings> {
  // The background top-up runs with nothing else having loaded the saved
  // preferences; without this a Hanafi user's days use the standard Asr.
  // Idempotent once loaded.
  await PreferencesService.getInstance().initialize();
  const prayerService = PrayerTimesService.getInstance();
  const saved = await getUserLocation();

  if (!saved) {
    const today = (await prayerService.getTimingsByCity('Dubai', 'UAE')).timings;
    return { weekly: toWeeklyTimings(today), realDays: 0, located: false };
  }
  // The same fallbacks Home uses for what it shows (`useHomeData`): a GPS save
  // whose reverse geocode failed stores country ''. Without this the alerts
  // would use a different calculation method than the times on screen.
  const city = saved.city || 'Dubai';
  const country = saved.country || 'UAE';
  if (saved.latitude !== undefined && saved.longitude !== undefined) {
    const weekly = prayerService.getWeeklyLocalTimings(saved.latitude, saved.longitude, country);
    return { weekly, realDays: weekly.length, located: true };
  }

  const wanted = Array.from({ length: WIDGET_DAYS }, (_, i) =>
    ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)),
  );
  const months = [...new Set(wanted.map((d) => d.slice(0, 7)))];
  const byDate = new Map<string, PrayerTimings>();
  for (const key of months) {
    try {
      const [y, m] = key.split('-').map(Number);
      for (const day of await prayerService.getCalendarByCity(city, country, y, m)) {
        byDate.set(day.date, day.timings);
      }
    } catch {
      // A month that cannot be fetched: its days are simply not real.
    }
  }
  const real: PrayerTimings[] = [];
  for (const date of wanted) {
    const t = byDate.get(date);
    if (!t) break;
    real.push(t);
  }
  if (real.length > 0) return { weekly: toWeeklyTimings(real), realDays: real.length, located: true };

  const today = (await prayerService.getTimingsByCity(city, country)).timings;
  return { weekly: toWeeklyTimings(today), realDays: 0, located: true };
}
