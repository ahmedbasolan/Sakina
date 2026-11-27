/**
 * Where the widget's timeline goes on each platform: the App Group on iPhone
 * (native module), AsyncStorage plus a redraw on Android.
 *
 * What this does NOT catch: that the App Group or the Android widget actually
 * receive it — those are native and checked on a phone.
 */
const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStore[key] = val;
    return Promise.resolve();
  }),
}));

const mockNative = { writeWidgetSnapshot: jest.fn(), clearWidgetSnapshot: jest.fn() };
jest.mock('../../../../modules/sakina-live-activity', () => ({
  writeWidgetSnapshot: (json: string) => mockNative.writeWidgetSnapshot(json),
  clearWidgetSnapshot: () => mockNative.clearWidgetSnapshot(),
}));

const mockRedraw = jest.fn(() => Promise.resolve());
const mockGetWidgetInfo = jest.fn();
jest.mock('../../../widget-android/redraw', () => ({
  redrawAndroidWidget: () => mockRedraw(),
  placedAndroidWidgets: () => mockGetWidgetInfo(),
}));

const mockPlatform = { OS: 'ios' };
// A getter: the factory runs when the sink is imported, before this file's
// own `const` lines have run.
// An app built WITH the widget; nativeGate.test.ts covers one built without.
jest.mock('react-native', () => ({
  get Platform() {
    return mockPlatform;
  },
  TurboModuleRegistry: { get: () => ({}) },
  NativeModules: {},
}));

import { WIDGET_ANDROID_SNAPSHOT_KEY } from '../../../widget-android/constants';
import { lockedSnapshot } from '../widgetTimeline';
import { clearSnapshot, hasPlacedWidget, writeSnapshot } from '../widgetSink';

beforeEach(() => {
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  jest.clearAllMocks();
});

describe('on iPhone', () => {
  beforeEach(() => {
    mockPlatform.OS = 'ios';
  });

  it('writes and clears through the native module and never touches AsyncStorage', async () => {
    await writeSnapshot('{"version":1,"entries":[]}');
    await clearSnapshot();
    expect(mockNative.writeWidgetSnapshot).toHaveBeenCalledWith('{"version":1,"entries":[]}');
    expect(mockNative.clearWidgetSnapshot).toHaveBeenCalledTimes(1);
    expect(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY]).toBeUndefined();
    expect(mockRedraw).not.toHaveBeenCalled();
  });

  it('always reports a widget as placed (no cheap check through the bridge)', async () => {
    await expect(hasPlacedWidget()).resolves.toBe(true);
  });
});

describe('on Android', () => {
  beforeEach(() => {
    mockPlatform.OS = 'android';
  });

  it('stores the timeline and redraws the widget', async () => {
    await writeSnapshot('{"version":1,"entries":[]}');
    expect(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY]).toBe('{"version":1,"entries":[]}');
    expect(mockRedraw).toHaveBeenCalledTimes(1);
    expect(mockNative.writeWidgetSnapshot).not.toHaveBeenCalled();
  });

  it('clearing stores the locked state (no personal data) and redraws', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = '{"version":1,"entries":[{"at":0,"state":{"kind":"journey"}}]}';
    await clearSnapshot();
    expect(JSON.parse(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY])).toEqual(lockedSnapshot());
    expect(mockRedraw).toHaveBeenCalledTimes(1);
  });

  it('reports whether a widget is on the Home Screen, false when the check fails', async () => {
    mockGetWidgetInfo.mockResolvedValueOnce([{ widgetId: 1 }]);
    await expect(hasPlacedWidget()).resolves.toBe(true);
    mockGetWidgetInfo.mockResolvedValueOnce([]);
    await expect(hasPlacedWidget()).resolves.toBe(false);
    mockGetWidgetInfo.mockRejectedValueOnce(new Error('native'));
    await expect(hasPlacedWidget()).resolves.toBe(false);
  });

  it('a failing redraw does not throw', async () => {
    mockRedraw.mockRejectedValueOnce(new Error('launcher'));
    await expect(writeSnapshot('{}')).resolves.toBeUndefined();
  });
});
