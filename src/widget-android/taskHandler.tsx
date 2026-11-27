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
import { WIDGET_COPY, type WidgetState } from '../services/widget/widgetState';
import { entryAt, type WidgetSnapshot } from '../services/widget/widgetTimeline';
import { WIDGET_ANDROID_SNAPSHOT_KEY } from './constants';
import { SakinaPathWidget } from './SakinaPathWidget';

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
 * What the widget shows with nothing stored. The app writes nothing while no
 * widget is placed, so a Pro user who has just added it lands here; the Pro
 * invitation would ask them to buy what they own. Sign-out stores the locked
 * state explicitly, so this is never shown in its place. Opens the app, which
 * writes their day.
 */
const NOTHING_STORED: WidgetState = { kind: 'gentle', text: WIDGET_COPY.gentleDay };

/** The state to draw now: the entry in force, or the neutral line with nothing stored. */
export function stateToDraw(snapshot: WidgetSnapshot | null, nowSec: number): WidgetState {
  return snapshot ? entryAt(snapshot, nowSec) : NOTHING_STORED;
}

export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void> {
  if (!DRAW_ON.has(props.widgetAction)) return;
  const state = stateToDraw(await readAndroidSnapshot(), Math.floor(Date.now() / 1000));
  props.renderWidget(
    <SakinaPathWidget state={state} box={{ width: props.widgetInfo.width, height: props.widgetInfo.height }} />,
  );
}
