import 'expo-dev-client';
import 'react-native-gesture-handler';

import { registerRootComponent } from 'expo';
import { Platform } from 'react-native';
import { registerWidgetTaskHandler } from 'react-native-android-widget';

import App from './App';
import { widgetTaskHandler } from './src/widget-android/taskHandler';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);

// The square Home Screen widget on Android (src/widget-android). iOS draws its
// widget in Swift (targets/live-activity) and needs nothing here.
if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler);
