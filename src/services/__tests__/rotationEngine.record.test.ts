const mockLog = jest.fn();
jest.mock('../errorLoggingService', () => ({
  logServiceError: (...a: any[]) => mockLog(...a),
  logDatabaseError: jest.fn(),
}));
const mockKv: Record<string, string> = {};
const mockDb = {
  getFirstAsync: async (_sql: string, [key]: string[]) => (mockKv[key] ? { value: mockKv[key] } : null),
  runAsync: async (_sql: string, [key, value]: string[]) => { mockKv[key] = value; },
};
jest.mock('../../database/connection', () => ({
  getDatabase: jest.fn(),
  dbQuery: (fn: any) => fn(mockDb),
}));
jest.mock('../supabaseDataService', () => ({ SupabaseDataService: { getInstance: () => ({}) } }));
jest.mock('../prayerTimesService', () => ({ __esModule: true, default: {} }));

import { RotationEngine } from '../rotationEngine';
import { RECENT_READINGS_KEY } from '../recentReadings';

const DAY = 86_400_000;
const angle = (id: string) => ({ id: `${id}_a`, contentId: id, content: { id } });
const flush = () => new Promise((r) => setImmediate(r));

function makeEngine(angles: any[] = [angle('c1')]) {
  const engine: any = Object.create(RotationEngine.prototype);
  engine.ensureDb = async () => true;
  engine.sessionShownAngles = new Set();
  engine.sessionShownSunnahIds = new Set();
  engine.lastSessionMood = null;
  engine.contentRepo = { fetchForMood: async () => angles };
  engine.prayerService = { getCurrentPrayerContext: async () => 'asr' };
  engine.sunnahEnricher = { enrich: (experience: any) => ({ experience, chosenSunnahKey: null }) };
  engine.supabaseData = {
    getRecentHistory: async () => new Map(),
    recordHistory: jest.fn().mockResolvedValue(undefined),
  };
  return engine;
}

beforeEach(() => {
  mockLog.mockClear();
  for (const k of Object.keys(mockKv)) delete mockKv[k];
});

it('saves the mood by default', async () => {
  const engine = makeEngine();
  await engine.getGuidance('Calm');
  expect(engine.supabaseData.recordHistory).toHaveBeenCalledTimes(1);
  expect(engine.supabaseData.recordHistory).toHaveBeenCalledWith('c1', 'c1_a', 'Calm');
});

it('saves nothing when asked not to', async () => {
  const engine = makeEngine();
  expect((await engine.getGuidance('Calm', { record: false }))?.content.id).toBe('c1');
  expect(engine.supabaseData.recordHistory).not.toHaveBeenCalled();
  expect(mockKv[RECENT_READINGS_KEY]).toBeUndefined();
});

it('remembers a reading apart from the mood history, and drops entries older than seven days', async () => {
  mockKv[RECENT_READINGS_KEY] = JSON.stringify({
    'old-old_a': Date.now() - 8 * DAY,
    'recent-recent_a': Date.now() - 2 * DAY,
  });
  const engine = makeEngine();
  await engine.getGuidance('Calm', { record: false, remember: true });
  await flush();
  expect(Object.keys(JSON.parse(mockKv[RECENT_READINGS_KEY])).sort()).toEqual(['c1-c1_a', 'recent-recent_a']);
});

it('scores a verse read yesterday lower for a reading, and not for a check-in', async () => {
  mockKv[RECENT_READINGS_KEY] = JSON.stringify({ 'c1-c1_a': Date.now() - 1.5 * DAY });
  const engine = makeEngine();
  const seen: Map<string, number>[] = [];
  engine.selectAngle = (angles: any[], history: Map<string, number>) => { seen.push(history); return angles[0]; };
  await engine.getGuidance('Calm', { record: false, remember: true });
  await engine.getGuidance('Calm');
  expect(seen[0].has('c1-c1_a')).toBe(true);
  expect(seen[1].has('c1-c1_a')).toBe(false);
});

it('still gives a reading when the remembered list cannot be read', async () => {
  mockKv[RECENT_READINGS_KEY] = '{broken';
  const engine = makeEngine();
  expect(await engine.getGuidance('Calm', { record: false, remember: true })).not.toBeNull();
});

it('never puts the mood in an error report', async () => {
  const failing = makeEngine();
  failing.contentRepo = { fetchForMood: async () => { throw new Error('db down'); } };
  await failing.getGuidance('Lonely');
  await makeEngine([]).getGuidance('Lonely');
  const closed = makeEngine();
  closed.ensureDb = async () => false;
  await closed.getGuidance('Lonely');
  const offline = makeEngine();
  offline.supabaseData.recordHistory.mockRejectedValue(new Error('offline'));
  await offline.getGuidance('Lonely');
  await flush();
  expect(mockLog).toHaveBeenCalledTimes(4);
  expect(JSON.stringify(mockLog.mock.calls)).not.toMatch(/Lonely/);
});
