import 'expo-dev-client';
import 'react-native-gesture-handler';

import { registerRootComponent } from 'expo';

import App from './App';
import { hasAndroidWidgetModule } from './src/widget-android/library';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// The square Home Screen widget on Android (src/widget-android). iOS draws its
// widget in Swift (targets/live-activity) and needs nothing here. Loaded only
// behind the gate: the library throws on import in an app built without it
// (src/widget-android/library.ts).
if (hasAndroidWidgetModule()) {
  const { registerWidgetTaskHandler } = require('react-native-android-widget') as typeof import('react-native-android-widget');
  const { widgetTaskHandler } = require('./src/widget-android/taskHandler') as typeof import('./src/widget-android/taskHandler');
  registerWidgetTaskHandler(widgetTaskHandler);
}
