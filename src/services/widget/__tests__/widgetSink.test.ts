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
  removeItem: jest.fn((key: string) => {
    delete mockStore[key];
    return Promise.resolve();
  }),
}));

const mockNative = { writeWidgetSnapshot: jest.fn(), clearWidgetSnapshot: jest.fn() };
jest.mock('../../../../modules/sakina-live-activity', () => ({
  writeWidgetSnapshot: (json: string) => mockNative.writeWidgetSnapshot(json),
  clearWidgetSnapshot: () => mockNative.clearWidgetSnapshot(),
}));

const mockRedraw = jest.fn((_name?: string) => Promise.resolve());
const mockGetWidgetInfo = jest.fn((_name?: string) => Promise.resolve([] as unknown[]));
jest.mock('../../../widget-android/redraw', () => ({
  redrawAndroidWidget: (name?: string) => mockRedraw(name),
  placedAndroidWidgets: (name?: string) => mockGetWidgetInfo(name),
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

import { PRAYER_WIDGET_SNAPSHOT_KEY, WIDGET_ANDROID_SNAPSHOT_KEY } from '../../../widget-android/constants';
import { lockedPrayerSnapshot } from '../prayerTimeline';
import { lockedSnapshot } from '../widgetTimeline';
import { clearSnapshot, forgetPrayerSnapshot, hasPlacedPrayerWidget, hasPlacedWidget, wantsButtons, writePrayerSnapshot, writeSnapshot } from '../widgetSink';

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

  it('writes no buttons into the iPhone timeline', () => {
    expect(wantsButtons()).toBe(false);
  });

  // The prayer widget is Android only: iPhone has the prayer card.
  it('never has a prayer widget and writes nothing for one', async () => {
    await expect(hasPlacedPrayerWidget()).resolves.toBe(false);
    await writePrayerSnapshot('{"version":1,"entries":[]}');
    await clearSnapshot();
    expect(mockStore[PRAYER_WIDGET_SNAPSHOT_KEY]).toBeUndefined();
    expect(mockNative.writeWidgetSnapshot).not.toHaveBeenCalled();
    expect(mockGetWidgetInfo).not.toHaveBeenCalled();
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

  it('stores the prayer timeline under its own key and redraws the widget', async () => {
    await writePrayerSnapshot('{"version":1,"entries":[]}');
    expect(mockStore[PRAYER_WIDGET_SNAPSHOT_KEY]).toBe('{"version":1,"entries":[]}');
    expect(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY]).toBeUndefined();
    expect(mockRedraw).toHaveBeenCalledTimes(1);
  });

  it('clearing stores the locked state of both widgets (no personal data) and redraws both', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = '{"version":1,"entries":[{"at":0,"state":{"kind":"journey"}}]}';
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = '{"version":1,"entries":[{"at":0,"state":{"kind":"prayer","time":"15:22"}}]}';
    await clearSnapshot();
    expect(JSON.parse(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY])).toEqual(lockedSnapshot());
    expect(JSON.parse(mockStore[PRAYER_WIDGET_SNAPSHOT_KEY])).toEqual(lockedPrayerSnapshot());
    expect(mockRedraw).toHaveBeenCalledTimes(2);
  });

  // 2026-12-16: one widget under two provider names. `SakinaPath` stays for
  // earlier installs; if only it is placed, both timelines must still be kept
  // (Review Focus 2) or the prayer one is forgotten on every write.
  const placedOnly = (...names: string[]) =>
    mockGetWidgetInfo.mockImplementation((name?: string) => Promise.resolve(names.includes(name ?? '') ? [{ widgetId: 1 }] : []));

  it.each([
    ['SakinaPrayer'],
    ['SakinaPath'],
  ])('a widget placed as %s alone counts for both timelines', async (name) => {
    placedOnly(name);
    await expect(hasPlacedWidget()).resolves.toBe(true);
    await expect(hasPlacedPrayerWidget()).resolves.toBe(true);
  });

  it('neither name placed counts for neither, and a failing check counts as not placed', async () => {
    placedOnly();
    await expect(hasPlacedWidget()).resolves.toBe(false);
    await expect(hasPlacedPrayerWidget()).resolves.toBe(false);
    mockGetWidgetInfo.mockImplementation(() => Promise.reject(new Error('native')));
    await expect(hasPlacedWidget()).resolves.toBe(false);
    await expect(hasPlacedPrayerWidget()).resolves.toBe(false);
  });

  // Review finding: with Promise.all one failing query made a placed widget look absent, and the
  // service then deleted the prayer timeline on every write.
  it('a failing query for one name does not hide a widget placed under the other', async () => {
    mockGetWidgetInfo.mockImplementation((name?: string) =>
      name === 'SakinaPath' ? Promise.reject(new Error('native')) : Promise.resolve([{ widgetId: 1 }]),
    );
    await expect(hasPlacedPrayerWidget()).resolves.toBe(true);
    await expect(hasPlacedWidget()).resolves.toBe(true);
  });

  it('asks the launcher by both provider names', async () => {
    placedOnly();
    await hasPlacedPrayerWidget();
    expect(mockGetWidgetInfo.mock.calls.map((c) => c[0]).sort()).toEqual(['SakinaPath', 'SakinaPrayer']);
  });

  it('writes buttons on Android', () => {
    expect(wantsButtons()).toBe(true);
  });

  // Review Focus 5: the verse, the Journey day and the buttons are personal.
  it('clearing leaves no verse, Journey day or buttons in either key', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify({
      version: 1,
      entries: [
        {
          at: 0,
          state: { kind: 'gentle', text: 'x' },
          buttons: { first: 'reflect', journeyDay: 4, primary: 'reflect', verse: { arabic: 'AR-TEXT', english: 'EN-TEXT', ref: '— 1:1', fallback: 'f' } },
        },
      ],
    });
    await clearSnapshot();
    const stored = `${mockStore[WIDGET_ANDROID_SNAPSHOT_KEY]} ${mockStore[PRAYER_WIDGET_SNAPSHOT_KEY]}`;
    for (const leak of ['EN-TEXT', 'AR-TEXT', 'journeyDay', 'buttons', 'verse']) expect(stored).not.toContain(leak);
  });

  it('forgetting the prayer timeline removes it and touches nothing else', async () => {
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = '{"version":1,"entries":[]}';
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = '{"version":1,"entries":[]}';
    await forgetPrayerSnapshot();
    expect(mockStore[PRAYER_WIDGET_SNAPSHOT_KEY]).toBeUndefined();
    expect(mockStore[WIDGET_ANDROID_SNAPSHOT_KEY]).toBeDefined();
  });

  it('a failing prayer redraw does not throw', async () => {
    mockRedraw.mockRejectedValueOnce(new Error('launcher'));
    await expect(writePrayerSnapshot('{}')).resolves.toBeUndefined();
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
