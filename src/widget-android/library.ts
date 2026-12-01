/**
 * The one gate in front of react-native-android-widget.
 *
 * The library calls TurboModuleRegistry.getEnforcing('AndroidWidget') the
 * moment it is imported on Android, and that THROWS when the installed app
 * was built without the widget — a dev client from before the plugin was
 * added, or Expo Go. Code reachable from app start therefore never imports
 * the library statically: it asks this first and `require`s behind it
 * (index.ts, services/widget/widgetSink.ts). The widget's own files
 * (SakinaPathWidget, taskHandler, redraw) may import it, because they are
 * only loaded behind this gate.
 */
import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';

export function hasAndroidWidgetModule(): boolean {
  if (Platform.OS !== 'android') return false;
  try {
    // `get`, unlike `getEnforcing`, returns null instead of throwing.
    return TurboModuleRegistry.get('AndroidWidget') != null || NativeModules.AndroidWidget != null;
  } catch {
    return false;
  }
}
