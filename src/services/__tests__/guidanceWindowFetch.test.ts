jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockLog = jest.fn();
jest.mock('../errorLoggingService', () => ({ logServiceError: (...a: any[]) => mockLog(...a) }));
jest.mock('../quranService', () => ({ getCachedSurah: jest.fn(), fetchAndCacheSurah: jest.fn() }));
jest.mock('../../database/connection', () => ({ dbQuery: jest.fn() }));
jest.mock('../rotationEngine', () => ({}));
let mockPremium = false;
const mockSync = jest.fn();
jest.mock('../freemiumService', () => ({
  FreemiumService: {
    getInstance: () => ({
      waitForInitialization: async () => {},
      syncPrayerWindow: () => mockSync(),
      getSessionInfo: () => ({ windowKey: '2026-12-24:asr' }),
      isPremium: () => mockPremium,
    }),
  },
}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchWindowGuidance } from '../guidanceWindowFetch';
import { __resetWindowGuidanceCacheForTests, setCachedGuidance } from '../windowGuidanceCache';

/** Behaves like the real engine: saves unless told not to. */
function makeEngine() {
  let n = 0;
  const saved: string[] = [];
  const engine: any = {
    saved,
    recordCheckIn: jest.fn((_e: any, mood: string) => { saved.push(mood); }),
    getGuidance: jest.fn(async (mood: string, options: any = {}) => {
      const experience = { content: { id: `v${++n}` }, angle: { id: `a${n}`, contentId: `v${n}` } };
      if (options.record !== false) engine.recordCheckIn(experience, mood);
      return experience;
    }),
  };
  return engine;
}

beforeEach(async () => {
  mockPremium = false;
  mockSync.mockReset().mockResolvedValue(undefined);
  mockLog.mockClear();
  await AsyncStorage.clear();
  __resetWindowGuidanceCacheForTests();
});

it('saves a tapped mood once, however often it is tapped', async () => {
  const engine = makeEngine();
  await fetchWindowGuidance(engine, 'Sad');
  await fetchWindowGuidance(engine, 'Sad');
  expect(engine.saved).toEqual(['Sad']);
});

it('saves a warmed mood on its first tap only, and shows the warmed verse', async () => {
  const engine = makeEngine();
  const warmed = await fetchWindowGuidance(engine, 'Sad', { as: 'warmUp' });
  expect(engine.saved).toEqual([]);
  expect(await fetchWindowGuidance(engine, 'Sad')).toEqual(warmed);
  await fetchWindowGuidance(engine, 'Sad');
  expect(engine.saved).toEqual(['Sad']);
});

it('a warm-up never replaces a verse already delivered', async () => {
  const engine = makeEngine();
  const first = await fetchWindowGuidance(engine, 'Sad');
  await setCachedGuidance('2026-12-24:asr', 'Sad', { content: { id: 'late' } } as any, 'warmUp');
  expect(await fetchWindowGuidance(engine, 'Sad')).toEqual(first);
});

it('Sad, Peaceful, Sad saves three, ending on Sad', async () => {
  const engine = makeEngine();
  await fetchWindowGuidance(engine, 'Sad');
  await fetchWindowGuidance(engine, 'Calm');
  await fetchWindowGuidance(engine, 'Sad');
  expect(engine.saved).toEqual(['Sad', 'Calm', 'Sad']);
});

it('a reading saves nothing, and the tap after it is saved', async () => {
  const engine = makeEngine();
  await fetchWindowGuidance(engine, 'Calm', { as: 'reading' });
  expect(engine.saved).toEqual([]);
  expect(engine.getGuidance).toHaveBeenLastCalledWith('Calm', { record: false, remember: true });
  await fetchWindowGuidance(engine, 'Calm');
  expect(engine.saved).toEqual(['Calm']);
});

it('a reading, its next verse, then a tap on the same mood saves once', async () => {
  const engine = makeEngine();
  await fetchWindowGuidance(engine, 'Calm', { as: 'reading' });
  await setCachedGuidance('2026-12-24:asr', 'Calm', { content: { id: 'next' } } as any, 'reading');
  expect((await fetchWindowGuidance(engine, 'Calm', { as: 'reading' }))?.content.id).toBe('next');
  await fetchWindowGuidance(engine, 'Calm');
  expect(engine.saved).toEqual(['Calm']);
});

it('two readings in one window give the same verse and leave the mood verse alone', async () => {
  const engine = makeEngine();
  const checkIn = await fetchWindowGuidance(engine, 'Sad');
  const reading = await fetchWindowGuidance(engine, 'Sad', { as: 'reading' });
  expect(await fetchWindowGuidance(engine, 'Sad', { as: 'reading' })).toEqual(reading);
  expect(await fetchWindowGuidance(engine, 'Sad')).toEqual(checkIn);
  expect(engine.saved).toEqual(['Sad']);
});

it('a reading for another mood is not reused', async () => {
  const engine = makeEngine();
  const calm = await fetchWindowGuidance(engine, 'Calm', { as: 'reading' });
  expect(await fetchWindowGuidance(engine, 'Sad', { as: 'reading' })).not.toEqual(calm);
});

it('Pro saves every tap, and never a reading or a warm-up', async () => {
  mockPremium = true;
  const engine = makeEngine();
  await fetchWindowGuidance(engine, 'Sad');
  await fetchWindowGuidance(engine, 'Sad');
  await fetchWindowGuidance(engine, 'Calm', { as: 'reading' });
  await fetchWindowGuidance(engine, 'Tired', { as: 'warmUp' });
  expect(engine.saved).toEqual(['Sad', 'Sad']);
});

it('resolves null on failure and keeps the mood out of the report', async () => {
  mockSync.mockRejectedValue(new Error('boom'));
  expect(await fetchWindowGuidance(makeEngine(), 'Lonely')).toBeNull();
  expect(JSON.stringify(mockLog.mock.calls)).not.toMatch(/Lonely/);
});
