/**
 * Called by the app (through widgetSink) right after it stores a new
 * timeline: redraws every placed Sakina widget at once instead of waiting for
 * the next 30-minute update. Both provider names are redrawn, because they are
 * the same widget (`SakinaPath` is kept as an alias for earlier installs) and
 * either timeline changes what is drawn. Uses the same data choice as the
 * background task.
 */
import React from 'react';
import { getWidgetInfo, requestWidgetUpdate, type WidgetInfo } from 'react-native-android-widget';
import { ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME } from './constants';
import { SakinaWidget } from './SakinaWidget';
import { readWidgetData } from './taskHandler';

export async function redrawAndroidWidget(): Promise<void> {
  const { prayer, buttons } = await readWidgetData(Math.floor(Date.now() / 1000));
  for (const widgetName of [ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME]) {
    await requestWidgetUpdate({
      widgetName,
      renderWidget: (info: WidgetInfo) => (
        <SakinaWidget prayer={prayer} buttons={buttons} box={{ width: info.width, height: info.height }} />
      ),
    });
  }
}

/** The widgets of this name currently on the Home Screen. */
export function placedAndroidWidgets(name: string = ANDROID_PRAYER_WIDGET_NAME): Promise<WidgetInfo[]> {
  return getWidgetInfo(name);
}
