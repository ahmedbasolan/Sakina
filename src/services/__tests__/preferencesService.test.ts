import { PreferencesService } from '../preferencesService';

let mockRow: Record<string, unknown> | null = null;
const mockRun = jest.fn(async (_sql: string, _params: unknown[]) => {});
jest.mock('../../database/connection', () => ({
  dbQuery: jest.fn(async (fn: (db: unknown) => unknown) =>
    fn({ getFirstAsync: async () => mockRow, runAsync: (s: string, p: unknown[]) => mockRun(s, p) })),
}));

const stored = {
  primaryLanguage: 'english', showTransliteration: 1, autoPlayAudio: 0, asrMadhab: 'hanafi',
};

async function load(extra: Record<string, unknown>) {
  mockRow = { ...stored, ...extra };
  const service = PreferencesService.getInstance();
  await service.loadPreferences();
  return service;
}

beforeEach(() => mockRun.mockClear());

describe('prayer calculation preferences', () => {
  it('loads a stored method and minutes', async () => {
    const s = await load({ calculationMethod: 'oman', prayerAdjustments: '{"Fajr":-3}' });
    expect(s.getPreferences().calculationMethod).toBe('oman');
    expect(s.getPreferences().prayerAdjustments).toEqual({ Fajr: -3 });
  });

  it.each([
    ['nonsense', 'not json'],
    ['', '[1,2]'],
    [null, null],
  ])('falls back to automatic for method %p and minutes %p', async (calculationMethod, prayerAdjustments) => {
    const s = await load({ calculationMethod, prayerAdjustments });
    expect(s.getPreferences().calculationMethod).toBe('auto');
    expect(s.getPreferences().prayerAdjustments).toEqual({});
  });

  it('ignores unknown prayers and non-numbers in stored minutes', async () => {
    const s = await load({ prayerAdjustments: '{"Fajr":"5","Witr":3,"Isha":99}' });
    expect(s.getPreferences().prayerAdjustments).toEqual({ Isha: 30 });
  });

  it('clamps and rounds minutes, and saves them', async () => {
    const s = await load({});
    await s.setPrayerAdjustment('Fajr', 45);
    await s.setPrayerAdjustment('Isha', -31);
    await s.setPrayerAdjustment('Asr', 2.6);
    expect(s.getPreferences().prayerAdjustments).toEqual({ Fajr: 30, Isha: -30, Asr: 3 });
    const [sql, params] = mockRun.mock.calls[mockRun.mock.calls.length - 1];
    expect(sql).toContain('prayerAdjustments');
    expect(params).toContain('{"Fajr":30,"Isha":-30,"Asr":3}');
  });

  it('saves the method', async () => {
    const s = await load({});
    await s.setCalculationMethod('turkey');
    expect(mockRun.mock.calls[0][1]).toContain('turkey');
  });

  it('reset clears method and minutes and keeps the Asr school', async () => {
    const s = await load({ calculationMethod: 'oman', prayerAdjustments: '{"Fajr":-3}' });
    await s.resetPrayerCalculation();
    expect(s.getPreferences()).toMatchObject({
      calculationMethod: 'auto', prayerAdjustments: {}, asrMadhab: 'hanafi',
    });
  });
});

it('tries again after a failed read instead of keeping the defaults', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  let fresh!: typeof PreferencesService;
  jest.isolateModules(() => { fresh = require('../preferencesService').PreferencesService; });
  const conn = require('../../database/connection');
  (conn.dbQuery as jest.Mock).mockRejectedValueOnce(new Error('not ready'));
  mockRow = { ...stored, calculationMethod: 'oman' };
  await fresh.getInstance().initialize();
  expect((await fresh.getInstance().initialize()).calculationMethod).toBe('oman');
});
