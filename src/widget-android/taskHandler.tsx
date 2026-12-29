/**
 * The Android widget's background task (registered in index.ts). Android
 * runs it when the widget is added, resized, every 30 minutes
 * (updatePeriodMillis), and when the app asks for a redraw.
 *
 * It reads the timeline the app stored, picks the entry in force now, and
 * draws it — nothing else. It may run with the app closed and no network, so
 * it never touches the database, the network, purchases or WidgetService
 * (which gathers state); a background launch still loads the whole bundle,
 * so this is a rule about what it CALLS, enforced by its test.
 */
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WidgetTaskHandlerProps } from 'react-native-android-widget';
import { prayerEntryAt, type PrayerSnapshot } from '../services/widget/prayerTimeline';
import { buttonsAt, type WidgetSnapshot } from '../services/widget/widgetTimeline';
import { PRAYER_WIDGET_SNAPSHOT_KEY, WIDGET_ANDROID_SNAPSHOT_KEY } from './constants';
import { SakinaWidget } from './SakinaWidget';

const DRAW_ON = new Set(['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED']);

/** The stored timeline, or null when there is none or it cannot be read. */
export async function readAndroidSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_ANDROID_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

/**
 * The prayer timeline, or null. With nothing stored `prayerEntryAt` draws
 * "Open Sakina to update prayer times." — never the Pro invitation: the app
 * writes nothing while no widget is placed, so a Pro user who has just added
 * the widget lands here and would be asked to buy what they own. Sign-out
 * stores the locked state explicitly, so this is never shown in its place.
 */
export async function readPrayerSnapshot(): Promise<PrayerSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(PRAYER_WIDGET_SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as PrayerSnapshot) : null;
  } catch {
    return null;
  }
}

/** What to draw at `nowSec`: the prayer state and the buttons in force. Old or missing data reads as defaults. */
export async function readWidgetData(nowSec: number) {
  const [prayerSnapshot, pathSnapshot] = await Promise.all([readPrayerSnapshot(), readAndroidSnapshot()]);
  return { prayer: prayerEntryAt(prayerSnapshot, nowSec), buttons: buttonsAt(pathSnapshot, nowSec) };
}

/**
 * Draws the widget Android asked for. `SakinaPrayer` and the earlier
 * `SakinaPath` (kept as an alias, app.json) are the same widget.
 */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (!DRAW_ON.has(props.widgetAction)) return;
  const nowSec = Math.floor(Date.now() / 1000);
  const box = { width: props.widgetInfo.width, height: props.widgetInfo.height };
  const { prayer, buttons } = await readWidgetData(nowSec);
  props.renderWidget(<SakinaWidget prayer={prayer} buttons={buttons} box={box} />);
}
