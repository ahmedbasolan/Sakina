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

import { LOCKED_STATE, WIDGET_COPY } from '../../services/widget/widgetState';
import { localMidnight, type WidgetSnapshot } from '../../services/widget/widgetTimeline';
import { ANDROID_WIDGET_NAME, WIDGET_ANDROID_SNAPSHOT_KEY } from '../constants';
import { widgetTaskHandler } from '../taskHandler';

const TODAY = '2026-11-12';
const m = localMidnight(TODAY);
const snapshot: WidgetSnapshot = {
  version: 1,
  entries: [
    { at: m, state: { kind: 'gentle', text: WIDGET_COPY.gentleNight } },
    { at: m + 5 * 3600, state: { kind: 'checkin', text: WIDGET_COPY.checkin, sub: WIDGET_COPY.checkinSub, url: 'sakina://check-in' } },
  ],
};

function props(widgetAction: string) {
  return {
    widgetAction,
    widgetInfo: { widgetName: ANDROID_WIDGET_NAME, widgetId: 1, width: 170, height: 170, screenInfo: {} },
    renderWidget: jest.fn(),
  } as never as Parameters<typeof widgetTaskHandler>[0] & { renderWidget: jest.Mock };
}
/** The state the widget was drawn with. */
const drawnState = (p: { renderWidget: jest.Mock }) => p.renderWidget.mock.calls[0][0].props.state;

beforeEach(() => {
  for (const k of Object.keys(mockStore)) delete mockStore[k];
  mockStorageFails.on = false;
  jest.useFakeTimers({ now: (m + 9 * 3600) * 1000, doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] });
});
afterEach(() => jest.useRealTimers());

describe('widgetTaskHandler', () => {
  it('uses the names the app and the plugin agree on', () => {
    expect(ANDROID_WIDGET_NAME).toBe('SakinaPath');
    expect(WIDGET_ANDROID_SNAPSHOT_KEY).toBe('@widget_snapshot');
  });

  // The app writes nothing while no widget is placed, so a Pro user who has
  // just added it has nothing stored yet. "Sakina Pro" would ask them to buy
  // what they own; the neutral line opens the app, which writes their day.
  // Sign-out stores the locked state explicitly (see widgetSink), so locked
  // still shows when it should.
  it('nothing stored draws the neutral line, not the Pro invitation', async () => {
    const p = props('WIDGET_ADDED');
    await widgetTaskHandler(p);
    expect(drawnState(p)).toEqual({ kind: 'gentle', text: WIDGET_COPY.gentleDay });
  });

  it('a stored locked snapshot draws locked', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify({ version: 1, entries: [{ at: 0, state: LOCKED_STATE }] });
    const p = props('WIDGET_UPDATE');
    await widgetTaskHandler(p);
    expect(drawnState(p)).toEqual(LOCKED_STATE);
  });

  it('a stored timeline draws the entry in force now, at the widget’s size', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify(snapshot);
    for (const action of ['WIDGET_ADDED', 'WIDGET_UPDATE', 'WIDGET_RESIZED']) {
      const p = props(action);
      await widgetTaskHandler(p);
      expect([action, drawnState(p).kind]).toEqual([action, 'checkin']);
      expect(p.renderWidget.mock.calls[0][0].props.box).toEqual({ width: 170, height: 170 });
    }
  });

  it('corrupt storage or a failing read draws the neutral line and does not throw', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = '{not json';
    const p1 = props('WIDGET_UPDATE');
    await expect(widgetTaskHandler(p1)).resolves.toBeUndefined();
    expect(drawnState(p1).kind).toBe('gentle');

    mockStorageFails.on = true;
    const p2 = props('WIDGET_UPDATE');
    await expect(widgetTaskHandler(p2)).resolves.toBeUndefined();
    expect(drawnState(p2).kind).toBe('gentle');
  });

  it('a deleted widget or a click draws nothing', async () => {
    mockStore[WIDGET_ANDROID_SNAPSHOT_KEY] = JSON.stringify(snapshot);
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
