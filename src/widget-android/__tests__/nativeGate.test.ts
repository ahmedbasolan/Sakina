/**
 * react-native-android-widget calls TurboModuleRegistry.getEnforcing the
 * moment it is imported on Android, which THROWS when the installed app was
 * built without the widget (a dev client from before the plugin was added,
 * Expo Go). Review 2026-11-27: index.ts and widgetSink imported it statically,
 * so such an app would have crashed at launch. Everything now goes through
 * `hasAndroidWidgetModule()` and loads the library lazily behind it.
 *
 * What this does NOT catch: a new static import of the library somewhere else
 * reachable from app start. The source check below covers index.ts only.
 */
import fs from 'fs';
import path from 'path';

const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStore[key] ?? null)),
  setItem: jest.fn((key: string, val: string) => {
    mockStore[key] = val;
    return Promise.resolve();
  }),
}));
jest.mock('../../../modules/sakina-live-activity', () => ({ writeWidgetSnapshot: jest.fn(), clearWidgetSnapshot: jest.fn() }));

// What the real library does on an app built without it.
jest.mock('react-native-android-widget', () => {
  throw new Error("TurboModuleRegistry.getEnforcing(...): 'AndroidWidget' could not be found");
});

const mockRN = { OS: 'android', turbo: null as unknown, legacy: undefined as unknown, turboThrows: false };
jest.mock('react-native', () => ({
  get Platform() {
    return { OS: mockRN.OS };
  },
  TurboModuleRegistry: {
    get: () => {
      if (mockRN.turboThrows) throw new Error('registry');
      return mockRN.turbo;
    },
  },
  get NativeModules() {
    return { AndroidWidget: mockRN.legacy };
  },
}));

beforeEach(() => {
  mockRN.OS = 'android';
  mockRN.turbo = null;
  mockRN.legacy = undefined;
  mockRN.turboThrows = false;
});

describe('hasAndroidWidgetModule', () => {
  const hasAndroidWidgetModule = () => jest.requireActual('../library').hasAndroidWidgetModule();

  it('is false on iPhone', () => {
    mockRN.OS = 'ios';
    mockRN.turbo = {};
    expect(hasAndroidWidgetModule()).toBe(false);
  });

  it('is false on an Android app built without the widget', () => {
    expect(hasAndroidWidgetModule()).toBe(false);
  });

  it('is true when the module is registered (new or old architecture)', () => {
    mockRN.turbo = {};
    expect(hasAndroidWidgetModule()).toBe(true);
    mockRN.turbo = null;
    mockRN.legacy = {};
    expect(hasAndroidWidgetModule()).toBe(true);
  });

  it('is false when asking the registry fails', () => {
    mockRN.turboThrows = true;
    expect(hasAndroidWidgetModule()).toBe(false);
  });
});

describe('on an Android app built without the widget', () => {
  it('the widget sink loads, writes nothing to the widget and reports none placed', async () => {
    let sink: typeof import('../../services/widget/widgetSink') | undefined;
    expect(() => {
      sink = jest.requireActual<typeof import('../../services/widget/widgetSink')>('../../services/widget/widgetSink');
    }).not.toThrow();
    await expect(sink!.writeSnapshot('{"version":1,"entries":[]}')).resolves.toBeUndefined();
    await expect(sink!.clearSnapshot()).resolves.toBeUndefined();
    await expect(sink!.hasPlacedWidget()).resolves.toBe(false);
    await expect(sink!.writePrayerSnapshot('{"version":1,"entries":[]}')).resolves.toBeUndefined();
    await expect(sink!.hasPlacedPrayerWidget()).resolves.toBe(false);
    expect(mockStore['@widget_prayer_snapshot']).toBeUndefined();
  });

  // Source check only: index.ts loads App, too much to run here.
  it('index.ts loads the library only behind the gate', () => {
    const entry = fs.readFileSync(path.resolve(__dirname, '../../../index.ts'), 'utf8');
    expect(entry).not.toMatch(/^import[^\n]*react-native-android-widget/m);
    expect(entry).not.toMatch(/^import[^\n]*widget-android\/taskHandler/m);
    expect(entry).toMatch(/if \(hasAndroidWidgetModule\(\)\)/);
  });
});
