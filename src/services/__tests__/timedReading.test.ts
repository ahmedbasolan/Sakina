const mockCalendar = jest.fn();
jest.mock('../moodHistoryService', () => ({
  moodHistoryService: { getMoodCalendar: (...a: any[]) => mockCalendar(...a) },
}));
const mockFetch = jest.fn();
const mockKahf = jest.fn();
const mockPersist = jest.fn();
const mockCachedSurah = jest.fn();
const mockDownload = jest.fn();
jest.mock('../quranService', () => ({
  getCachedSurah: () => mockCachedSurah(),
  fetchAndCacheSurah: () => mockDownload(),
}));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../guidanceWindowFetch', () => ({
  fetchWindowGuidance: (...a: any[]) => mockFetch(...a),
  buildFridayKahfExperiences: () => mockKahf(),
  persistSyntheticContent: (...a: any[]) => mockPersist(...a),
}));
const mockContext = jest.fn();
jest.mock('../prayerTimesService', () => ({
  __esModule: true,
  default: { getInstance: () => ({ getCurrentPrayerContext: () => mockContext() }) },
}));
const mockLog = jest.fn();
jest.mock('../errorLoggingService', () => ({ logServiceError: (...a: any[]) => mockLog(...a) }));

import { buildTimedReading, buildVerseReading, warmFridayKahf } from '../timedReading';
import { getVerseByRef } from '../dailyVerseService';

const engine: any = {};
const THURSDAY = new Date(2026, 11, 24, 15, 0);
const FRIDAY = new Date(2026, 11, 25, 15, 0);
const verse = { content: { id: 'v' } };

beforeEach(() => {
  jest.useRealTimers();
  mockCalendar.mockReset().mockResolvedValue({});
  mockFetch.mockReset().mockResolvedValue(verse);
  mockKahf.mockReset();
  mockPersist.mockReset().mockResolvedValue(undefined);
  mockCachedSurah.mockReset().mockResolvedValue(null);
  mockDownload.mockReset().mockResolvedValue([]);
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

describe('a lock-screen verse', () => {
  const ref = 'Qaf 50:16';

  it('opens as itself, with no context page, and can be bookmarked', async () => {
    const params = await buildVerseReading(ref);
    const verse = getVerseByRef(ref)!;
    expect(params).toMatchObject({ mood: 'Calm', reading: true });
    expect(params?.experience?.content).toMatchObject({
      type: 'Quran', arabicText: verse.arabic, englishTranslation: verse.translation, source: ref,
    });
    expect(params?.experience?.content.whyThis).toBeFalsy();
    expect(params?.experience?.angle.angle).toBe('');
    expect(mockPersist).toHaveBeenCalledWith([params?.experience]);
  });

  it('still opens when its row cannot be saved', async () => {
    mockPersist.mockRejectedValue(new Error('disk'));
    expect(await buildVerseReading(ref)).not.toBeNull();
  });

  it('opens even when the save never finishes', async () => {
    jest.useFakeTimers();
    mockPersist.mockReturnValue(new Promise(() => {}));
    const done = jest.fn();
    buildVerseReading(ref).then(done);
    await jest.advanceTimersByTimeAsync(2_100);
    expect(done).toHaveBeenCalledWith(expect.objectContaining({ reading: true }));
  });

  it('is null for a reference we do not have', async () => {
    expect(await buildVerseReading('Nowhere 0:0')).toBeNull();
  });
});

describe('having Al-Kahf ready', () => {
  it('downloads it on a Friday when it is missing', async () => {
    await warmFridayKahf(FRIDAY);
    expect(mockDownload).toHaveBeenCalledTimes(1);
  });

  it('does nothing on other days, or when it is already there', async () => {
    await warmFridayKahf(THURSDAY);
    mockCachedSurah.mockResolvedValue([{}]);
    await warmFridayKahf(FRIDAY);
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it('never rejects', async () => {
    mockDownload.mockRejectedValue(new Error('offline'));
    await expect(warmFridayKahf(FRIDAY)).resolves.toBeUndefined();
  });
});
