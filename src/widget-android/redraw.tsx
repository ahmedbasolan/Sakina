/**
 * Called by the app (through widgetSink) right after it stores a new
 * timeline: redraws every placed Android widget at once instead of waiting
 * for the next 30-minute update. Uses the same state choice as the
 * background task.
 */
import React from 'react';
import { getWidgetInfo, requestWidgetUpdate, type WidgetInfo } from 'react-native-android-widget';
import { ANDROID_WIDGET_NAME } from './constants';
import { SakinaPathWidget } from './SakinaPathWidget';
import { readAndroidSnapshot, stateToDraw } from './taskHandler';

export async function redrawAndroidWidget(): Promise<void> {
  const snapshot = await readAndroidSnapshot();
  const state = stateToDraw(snapshot, Math.floor(Date.now() / 1000));
  await requestWidgetUpdate({
    widgetName: ANDROID_WIDGET_NAME,
    renderWidget: (info: WidgetInfo) => <SakinaPathWidget state={state} box={{ width: info.width, height: info.height }} />,
  });
}

/** The Sakina widgets currently on the Home Screen. */
export function placedAndroidWidgets(): Promise<WidgetInfo[]> {
  return getWidgetInfo(ANDROID_WIDGET_NAME);
}
