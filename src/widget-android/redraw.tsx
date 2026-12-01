/**
 * Called by the app (through widgetSink) right after it stores a new
 * timeline: redraws every placed widget of that name at once instead of
 * waiting for the next 30-minute update. Uses the same state choice as the
 * background task. Each widget is asked for by its own name, so writing one
 * never redraws the other.
 */
import React from 'react';
import { getWidgetInfo, requestWidgetUpdate, type WidgetInfo } from 'react-native-android-widget';
import { prayerEntryAt } from '../services/widget/prayerTimeline';
import { ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME } from './constants';
import { SakinaPathWidget } from './SakinaPathWidget';
import { SakinaPrayerWidget } from './SakinaPrayerWidget';
import { readAndroidSnapshot, readPrayerSnapshot, stateToDraw } from './taskHandler';

export async function redrawAndroidWidget(name: string = ANDROID_WIDGET_NAME): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  if (name === ANDROID_PRAYER_WIDGET_NAME) {
    const state = prayerEntryAt(await readPrayerSnapshot(), nowSec);
    await requestWidgetUpdate({
      widgetName: ANDROID_PRAYER_WIDGET_NAME,
      renderWidget: (info: WidgetInfo) => (
        <SakinaPrayerWidget state={state} box={{ width: info.width, height: info.height }} nowSec={nowSec} />
      ),
    });
    return;
  }
  const state = stateToDraw(await readAndroidSnapshot(), nowSec);
  await requestWidgetUpdate({
    widgetName: ANDROID_WIDGET_NAME,
    renderWidget: (info: WidgetInfo) => <SakinaPathWidget state={state} box={{ width: info.width, height: info.height }} />,
  });
}

/** The widgets of this name currently on the Home Screen. */
export function placedAndroidWidgets(name: string = ANDROID_WIDGET_NAME): Promise<WidgetInfo[]> {
  return getWidgetInfo(name);
}
