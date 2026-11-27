/**
 * Where the widget's timeline goes. iPhone: the App Group, through the native
 * module, which also reloads the WidgetKit timeline. Android: AsyncStorage,
 * read by the widget's background task, followed by an immediate redraw.
 *
 * Nothing here throws: the widget is a convenience and must never break the
 * screen that triggered the write.
 */
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as native from '../../../modules/sakina-live-activity';
import { WIDGET_ANDROID_SNAPSHOT_KEY } from '../../widget-android/constants';
import { hasAndroidWidgetModule } from '../../widget-android/library';
import { lockedSnapshot } from './widgetTimeline';

/** Loaded only behind the gate: importing the library throws on an app built without it. */
const androidWidget = (): typeof import('../../widget-android/redraw') => require('../../widget-android/redraw');

async function storeAndRedraw(json: string): Promise<void> {
  // An app built without the widget has no widget to draw.
  if (!hasAndroidWidgetModule()) return;
  try {
    await AsyncStorage.setItem(WIDGET_ANDROID_SNAPSHOT_KEY, json);
    await androidWidget().redrawAndroidWidget();
  } catch {
    // The 30-minute update draws from whatever was stored.
  }
}

export async function writeSnapshot(json: string): Promise<void> {
  if (Platform.OS === 'android') return storeAndRedraw(json);
  native.writeWidgetSnapshot(json);
}

/**
 * Sign-out / account deletion. On Android this stores the locked state rather
 * than removing the key: with nothing stored the widget shows a neutral line
 * (taskHandler.ts), and after sign-out it must say locked.
 */
export async function clearSnapshot(): Promise<void> {
  if (Platform.OS === 'android') return storeAndRedraw(JSON.stringify(lockedSnapshot()));
  native.clearWidgetSnapshot();
}

/**
 * Whether a widget is on the Home Screen. iPhone: always true (WidgetKit offers
 * no cheap check through our bridge). Android: asks the launcher; false when
 * the check fails, so a broken check costs a skipped write, not a gathering on
 * every foreground.
 */
export async function hasPlacedWidget(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (!hasAndroidWidgetModule()) return false;
  try {
    return (await androidWidget().placedAndroidWidgets()).length > 0;
  } catch {
    return false;
  }
}
