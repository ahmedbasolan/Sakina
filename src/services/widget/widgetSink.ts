/**
 * Where the widgets' timelines go. iPhone: the App Group, through the native
 * module, which also reloads the WidgetKit timeline. Android: AsyncStorage,
 * read by the widget's background task, followed by an immediate redraw.
 *
 * One widget on Android (2026-12-16), fed by two timelines under their own
 * keys: the prayer timeline (`SakinaPrayer`, Android only — iPhone has the
 * prayer card) and "Your path" (buttons, verse). `SakinaPath` stays as an alias
 * provider name for earlier installs, so a redraw asks for both names.
 *
 * Nothing here throws: the widget is a convenience and must never break the
 * screen that triggered the write.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as native from '../../../modules/sakina-live-activity';
import {
  ANDROID_PRAYER_WIDGET_NAME,
  ANDROID_WIDGET_NAME,
  PRAYER_WIDGET_SNAPSHOT_KEY,
  WIDGET_ANDROID_SNAPSHOT_KEY,
} from '../../widget-android/constants';
import { hasAndroidWidgetModule } from '../../widget-android/library';
import { lockedPrayerSnapshot } from './prayerTimeline';
import { lockedSnapshot } from './widgetTimeline';

/** Loaded only behind the gate: importing the library throws on an app built without it. */
const androidWidget = (): typeof import('../../widget-android/redraw') => require('../../widget-android/redraw');

async function storeAndRedraw(key: string, json: string): Promise<void> {
  // An app built without the widget has no widget to draw.
  if (!hasAndroidWidgetModule()) return;
  try {
    await AsyncStorage.setItem(key, json);
    // One widget under two provider names: redrawing draws every placed one.
    await androidWidget().redrawAndroidWidget();
  } catch {
    // The 30-minute update draws from whatever was stored.
  }
}

export async function writeSnapshot(json: string): Promise<void> {
  if (Platform.OS === 'android') return storeAndRedraw(WIDGET_ANDROID_SNAPSHOT_KEY, json);
  native.writeWidgetSnapshot(json);
}

/** The next-prayer widget's timeline. Android only: nothing is written on iPhone. */
export async function writePrayerSnapshot(json: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  return storeAndRedraw(PRAYER_WIDGET_SNAPSHOT_KEY, json);
}

/**
 * No next-prayer widget is placed: keep no timeline for one. Otherwise a
 * widget removed and later re-added would first draw the old timeline (an old
 * city, an old Asr setting, or times after Pro lapsed); with nothing stored it
 * says "Open Sakina to update prayer times." Prayer times are personal data,
 * so nothing nobody displays is kept either. Needs no widget library.
 */
export async function forgetPrayerSnapshot(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await AsyncStorage.removeItem(PRAYER_WIDGET_SNAPSHOT_KEY);
  } catch {
    // Nothing to do: the next write tries again.
  }
}

/**
 * Sign-out / account deletion. On Android this stores the locked state of
 * both widgets rather than removing the keys: with nothing stored a widget
 * shows a neutral line (taskHandler.tsx), and after sign-out it must say
 * locked. The prayer times are personal data (they say roughly where someone
 * lives), so they are overwritten here too.
 */
export async function clearSnapshot(): Promise<void> {
  if (Platform.OS === 'android') {
    await storeAndRedraw(WIDGET_ANDROID_SNAPSHOT_KEY, JSON.stringify(lockedSnapshot()));
    await storeAndRedraw(PRAYER_WIDGET_SNAPSHOT_KEY, JSON.stringify(lockedPrayerSnapshot()));
    return;
  }
  native.clearWidgetSnapshot();
}

/** Whether any widget of these provider names is on the Home Screen; false when the launcher cannot say. */
async function isPlaced(...names: string[]): Promise<boolean> {
  if (!hasAndroidWidgetModule()) return false;
  // allSettled: one name's query failing must not hide a widget placed under the other, or the
  // service would delete the prayer timeline that widget draws from.
  const found = await Promise.allSettled(names.map((name) => androidWidget().placedAndroidWidgets(name)));
  return found.some((r) => r.status === 'fulfilled' && r.value.length > 0);
}

/**
 * Whether the widget is on the Home Screen. iPhone: always true (WidgetKit
 * offers no cheap check through our bridge). Android: asks the launcher for
 * either provider name (`SakinaPrayer`, or the earlier `SakinaPath`, which is
 * the same widget); false when the check fails, so a broken check costs a
 * skipped write, not a gathering on every foreground.
 */
export async function hasPlacedWidget(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return isPlaced(ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME);
}

/**
 * Whether the prayer timeline is wanted: always false on iPhone. On Android it
 * is the same answer as `hasPlacedWidget`. Asking for the alias too matters:
 * with only `SakinaPath` placed, a "no" here made every write delete the prayer
 * timeline the widget draws its name and time from.
 */
export async function hasPlacedPrayerWidget(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return isPlaced(ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME);
}

/** Whether the "Your path" timeline carries the Android buttons and verse. Never on iPhone: its Swift reads the existing shape. */
export function wantsButtons(): boolean {
  return Platform.OS === 'android';
}
