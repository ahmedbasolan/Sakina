/**
 * The Android widget's background task: read the stored timeline, pick the
 * entry in force now, draw it. It runs with the app closed and possibly no
 * network, so it must work from AsyncStorage alone.
 *
 * What this does NOT catch: whether Android actually runs the task (that is
 * the library's native side and the phone check), or how long it takes.
 */
import * as fs from 'fs';
import * as path from 'path';

const mockStore: Record<string, string> = {};
const mockStorageFails = { on: false };
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) =>
    mockStorageFails.on ? Promise.reject(new Error('disk')) : Promise.resolve(mockStore[key] ?? null),
  ),
}));

// If the handler ever reached for these it would be doing work a background
// draw must not do (database, network, purchases, the gathering service).
const explode = () => {
  throw new Error('the widget task must not call this');
};
jest.mock('../../database/connection', () => ({ dbQuery: explode, getDbQuery: explode }));
jest.mock('../../services/supabaseDataService', () => ({ SupabaseDataService: { getInstance: explode } }));
jest.mock('../../services/revenueCatService', () => ({ revenueCat: new Proxy({}, { get: explode }) }));
jest.mock('../../services/widget/widgetService', () => ({ WidgetService: { getInstance: explode } }));

import { DEFAULT_BUTTONS, WIDGET_COPY, type WidgetButtons } from '../../services/widget/widgetState';
import { localMidnight, type WidgetSnapshot } from '../../services/widget/widgetTimeline';
import { lockedPrayerSnapshot, PRAYER_COPY, PRAYER_URLS, type PrayerSnapshot } from '../../services/widget/prayerTimeline';
import { ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME, PRAYER_WIDGET_SNAPSHOT_KEY, WIDGET_ANDROID_SNAPSHOT_KEY } from '../constants';
import { SakinaWidget } from '../SakinaWidget';
import { widgetTaskHandler } from '../taskHandler';

const TODAY = '2026-11-12';
const m = localMidnight(TODAY);
const now = m + 9 * 3600;
const buttonsNow: WidgetButtons = { first: 'reflect', journeyDay: 3, primary: 'reflect', verse: null };
const snapshot: WidgetSnapshot = {
  version: 1,
  entries: [
    { at: m, state: { kind: 'gentle', text: WIDGET_COPY.gentleNight }, buttons: DEFAULT_BUTTONS },
    { at: m + 5 * 3600, state: { kind: 'gentle', text: WIDGET_COPY.gentleDay }, buttons: buttonsNow },
  ],
};
const prayerSnapshot: PrayerSnapshot = {
  version: 1,
  entries: [
    { at: now - 60, state: { kind: 'prayer', name: 'Dhuhr', time: '12:08', url: PRAYER_URLS.prayer } },
    { at: now + 3600, state: { kind: 'prayer', name: 'Asr', time: '15:22', url: PRAYER_URLS.prayer } },
  ],
};

function props(widgetAction: string, widgetName: string = ANDROID_PRAYER_WIDGET_NAME) {
  return {
    widgetAction,
    widgetInfo: { widgetName, widgetId: 1, width: 170, height: 170, screenInfo: {} },
    renderWidget: jest.fn(),
  } as never as Parameters<typeof widgetTaskHandler>[0] & { renderWidget: jest.Mock };
}
/** What the widget was drawn with. */
const drawn = (p: { renderWidget: jest.Mock }) => p.renderWidget.mock.calls[0][0];

beforeEach(() => {
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  mockStorageFails.on = false;
  jest.useFakeTimers({ now: now * 1000, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

describe('widgetTaskHandler', () => {
  it('uses the names and keys the app and the plugin agree on', () => {
    expect(ANDROID_WIDGET_NAME).toBe('SakinaPath');
    expect(ANDROID_PRAYER_WIDGET_NAME).toBe('SakinaPrayer');
    expect(WIDGET_ANDROID_SNAPSHOT_KEY).toBe('@widget_snapshot');
    expect(PRAYER_WIDGET_SNAPSHOT_KEY).toBe('@widget_prayer_snapshot');
  });

  // The alias keeps an earlier install working: it draws the same widget.
  it.each([ANDROID_PRAYER_WIDGET_NAME, ANDROID_WIDGET_NAME])('draws the one widget for %s, at the widget’s size', async (name) => {
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = JSON.stringify(prayerSnapshot);
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify(snapshot);
    for (const action of ['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED']) {
      const p = props(action, name);
      await widgetTaskHandler(p);
      expect(drawn(p).type).toBe(SakinaWidget);
      expect(drawn(p).props.prayer).toEqual(prayerSnapshot.entries[0].state);
      expect(drawn(p).props.buttons).toEqual(buttonsNow);
      expect(drawn(p).props.box).toEqual({ width: 170, height: 170 });
    }
  });

  it('nothing stored draws "no times" and the neutral buttons, never the Pro invitation', async () => {
    const p = props('WIDGET_ADDED');
    await widgetTaskHandler(p);
    expect(drawn(p).props.prayer).toEqual({ kind: 'noTimes', text: PRAYER_COPY.noTimes });
    expect(drawn(p).props.buttons).toEqual(DEFAULT_BUTTONS);
  });

  it('a stored locked timeline draws locked', async () => {
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = JSON.stringify(lockedPrayerSnapshot());
    const p = props('WIDGET_UPDATE');
    await widgetTaskHandler(p);
    expect(drawn(p).props.prayer.kind).toBe('locked');
  });

  // Review Focus 1: what is already on a phone after the upgrade.
  it('a timeline stored before the redesign still draws, with the neutral buttons', async () => {
    const oldPrayer = { kind: 'prayer', name: 'Asr', time: '3:14 PM', asrShadow: 2, from: now - 3000, at: now + 600, url: PRAYER_URLS.prayer };
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = JSON.stringify({ version: 1, entries: [{ at: now - 60, state: oldPrayer }] });
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify({
      version: 1,
      entries: [{ at: m, state: { kind: 'checkin', text: 'x', sub: 'y', url: 'sakina://check-in' } }],
    });
    const p = props('WIDGET_UPDATE', ANDROID_WIDGET_NAME);
    await widgetTaskHandler(p);
    expect(drawn(p).props.buttons).toEqual(DEFAULT_BUTTONS);
    expect(() => SakinaWidget(drawn(p).props)).not.toThrow();
    expect(SakinaWidget(drawn(p).props).props.accessibilityLabel).toBe('Asr, 3:14 PM.');
  });

  it('corrupt storage or a failing read draws "no times" and does not throw', async () => {
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = '{not json';
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = '{not json';
    const p1 = props('WIDGET_UPDATE');
    await expect(widgetTaskHandler(p1)).resolves.toBeUndefined();
    expect(drawn(p1).props.prayer.kind).toBe('noTimes');
    expect(drawn(p1).props.buttons).toEqual(DEFAULT_BUTTONS);

    mockStorageFails.on = true;
    const p2 = props('WIDGET_UPDATE');
    await expect(widgetTaskHandler(p2)).resolves.toBeUndefined();
    expect(drawn(p2).props.prayer.kind).toBe('noTimes');
  });

  it('a deleted widget or a click draws nothing', async () => {
    mockStore[PRAYER_WIDGET_SNAPSHOT_KEY] = JSON.stringify(prayerSnapshot);
    for (const action of ['WIDGET_DELETED', 'WIDGET_CLICK']) {
      const p = props(action);
      await widgetTaskHandler(p);
      expect([action, p.renderWidget.mock.calls.length]).toEqual([action, 0]);
    }
  });

  // Source check only: it proves the registration is written, not that it runs.
  it('is registered for Android in the app entry point', () => {
    const entry = fs.readFileSync(path.resolve(__dirname, '../../../index.ts'), 'utf8');
    expect(entry).toMatch(/if \(hasAndroidWidgetModule\(\)\) \{[\s\S]*?\n\s*registerWidgetTaskHandler\(widgetTaskHandler\);/);
  });
});
