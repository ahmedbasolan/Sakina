/**
 * Names shared by the app (which writes the widget's timeline) and the
 * Android widget's background task (which reads it). Kept in their own file
 * so the app's services never import the widget's layout or the widget
 * library just to know a key.
 */

/** Must match the widget `name` in app.json's react-native-android-widget plugin entry. */
export const ANDROID_WIDGET_NAME = 'SakinaPath';

/** AsyncStorage key holding the WidgetSnapshot JSON on Android (the App Group's counterpart). */
export const WIDGET_ANDROID_SNAPSHOT_KEY = '@widget_snapshot';

/** The next-prayer widget's `name` in app.json (spec: 2026-11-27-android-prayer-widget-design.md). */
export const ANDROID_PRAYER_WIDGET_NAME = 'SakinaPrayer';

/** AsyncStorage key holding the PrayerSnapshot JSON (Android only; personal data — see CLAUDE.md). */
export const PRAYER_WIDGET_SNAPSHOT_KEY = '@widget_prayer_snapshot';
