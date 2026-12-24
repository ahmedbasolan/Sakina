const mockCalendar = jest.fn();
jest.mock('../moodHistoryService', () => ({
  moodHistoryService: { getMoodCalendar: (...a: any[]) => mockCalendar(...a) },
}));
const mockFetch = jest.fn();
const mockKahf = jest.fn();
jest.mock('../guidanceWindowFetch', () => ({
  fetchWindowGuidance: (...a: any[]) => mockFetch(...a),
  buildFridayKahfExperiences: () => mockKahf(),
}));
const mockContext = jest.fn();
jest.mock('../prayerTimesService', () => ({
  __esModule: true,
  default: { getInstance: () => ({ getCurrentPrayerContext: () => mockContext() }) },
}));
const mockLog = jest.fn();
jest.mock('../errorLoggingService', () => ({ logServiceError: (...a: any[]) => mockLog(...a) }));

import { buildTimedReading } from '../timedReading';

const engine: any = {};
const THURSDAY = new Date(2026, 11, 24, 15, 0);
const FRIDAY = new Date(2026, 11, 25, 15, 0);
const verse = { content: { id: 'v' } };

beforeEach(() => {
  jest.useRealTimers();
  mockCalendar.mockReset().mockResolvedValue({});
  mockFetch.mockReset().mockResolvedValue(verse);
  mockKahf.mockReset();
  mockContext.mockReset().mockResolvedValue('asr');
  mockLog.mockClear();
});

it('uses Calm with no check-in today', async () => {
  expect(await buildTimedReading(engine, THURSDAY)).toEqual({
    experience: verse, mood: 'Calm', islamicTerm: 'The Golden Hour', reading: true,
  });
  expect(mockFetch).toHaveBeenCalledWith(engine, 'Calm', { as: 'reading' });
});

it("uses today's checked-in mood", async () => {
  mockCalendar.mockResolvedValue({ '2026-12-24': { mood: 'Sad' } });
  expect((await buildTimedReading(engine, THURSDAY))?.mood).toBe('Sad');
});

it("ignores yesterday's mood", async () => {
  mockCalendar.mockResolvedValue({ '2026-12-23': { mood: 'Sad' } });
  expect((await buildTimedReading(engine, THURSDAY))?.mood).toBe('Calm');
});

it('still gives a Calm reading when the check-in lookup fails', async () => {
  mockCalendar.mockRejectedValue(new Error('offline'));
  expect((await buildTimedReading(engine, THURSDAY))?.mood).toBe('Calm');
});

it('Friday opens Al-Kahf with nine verses queued', async () => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ content: { id: `k${i + 1}` } }));
  mockKahf.mockResolvedValue(ten);
  const params = await buildTimedReading(engine, FRIDAY);
  expect(params).toMatchObject({ mood: 'Calm', islamicTerm: 'The Day of Light', reading: true });
  expect(params?.experience).toBe(ten[0]);
  expect(params?.kahfQueue).toEqual(ten.slice(1));
  expect(mockFetch).not.toHaveBeenCalled();
});

it('a Friday failure gives null, not a Calm reading', async () => {
  mockKahf.mockResolvedValue(null);
  expect(await buildTimedReading(engine, FRIDAY)).toBeNull();
  mockKahf.mockRejectedValue(new Error('offline'));
  expect(await buildTimedReading(engine, FRIDAY)).toBeNull();
  expect(mockFetch).not.toHaveBeenCalled();
});

it('gives null when no verse could be found', async () => {
  mockFetch.mockResolvedValue(null);
  expect(await buildTimedReading(engine, THURSDAY)).toBeNull();
});

it('gives up after 10 seconds', async () => {
  jest.useFakeTimers();
  mockFetch.mockReturnValue(new Promise(() => {}));
  const done = jest.fn();
  buildTimedReading(engine, THURSDAY).then(done);
  await jest.advanceTimersByTimeAsync(9_900);
  expect(done).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(200);
  expect(done).toHaveBeenCalledWith(null);
});

it('never reports the mood', async () => {
  mockCalendar.mockResolvedValue({ '2026-12-24': { mood: 'Lonely' } });
  mockContext.mockRejectedValue(new Error('x'));
  await buildTimedReading(engine, THURSDAY);
  expect(JSON.stringify(mockLog.mock.calls)).not.toMatch(/Lonely/);
});
