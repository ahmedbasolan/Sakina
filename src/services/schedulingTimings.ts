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
import { findCity } from '../data/cityData';

type TimeFormat = '12h' | '24h';

/**
 * The week the prayer card and the notifications are scheduled from: the same
 * seven days the widgets use (`loadWidgetTimings`, 2026-11-30, Ahmed: "both,
 * card and notifications"), all computed on-device. No saved location: Dubai,
 * as before (only the widget asks for a location). A saved city that is not in
 * the list schedules nothing rather than another city's times.
 */
export async function loadSchedulingTimings(): Promise<PrayerTimings[]> {
  const { weekly, located } = await loadWidgetTimings();
  if (!located && (await getUserLocation())) throw new Error('Unknown city');
  return weekly;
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
  /** Seven days from today. */
  weekly: PrayerTimings[];
  /** How many leading days of `weekly` are that day's own real times. */
  realDays: number;
  /** False with no usable saved location: the prayer widget asks for one. */
  located: boolean;
}

const WIDGET_DAYS = 7;

/**
 * The prayer widget prints the time, so it may only show a day whose own times
 * are known. Every located day is computed on-device, so all seven are real.
 * With no saved location, or a city that is not in the list, nothing is real;
 * `weekly` is still Dubai's week so "Your path" keeps its prayer windows.
 */
export async function loadWidgetTimings(): Promise<WidgetTimings> {
  // The background top-up runs with nothing else having loaded the saved
  // preferences. Idempotent once loaded.
  await PreferencesService.getInstance().initialize();
  const prayerService = PrayerTimesService.getInstance();
  const saved = await getUserLocation();
  const nothingReal = () => ({
    weekly: prayerService.getWeeklyCityTimings('Dubai', 'UAE'),
    realDays: 0,
    located: false,
  });

  if (!saved) return nothingReal();
  // The same fallbacks Home uses for what it shows (`useHomeData`): a GPS save
  // whose reverse geocode failed stores country ''.
  const city = saved.city || 'Dubai';
  const country = saved.country || 'UAE';
  let weekly: PrayerTimings[];
  if (saved.latitude !== undefined && saved.longitude !== undefined) {
    weekly = prayerService.getWeeklyLocalTimings(saved.latitude, saved.longitude, country);
  } else if (findCity(city, country)) {
    weekly = prayerService.getWeeklyCityTimings(city, country);
  } else {
    return nothingReal();
  }
  return { weekly, realDays: weekly.length, located: true };
}
