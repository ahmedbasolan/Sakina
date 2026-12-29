import AsyncStorage from '@react-native-async-storage/async-storage';
import { runMigrationSteps } from '../migrations';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

/** A database that has every column except the ones listed. */
function fakeDb(missing: string[]) {
  const execAsync = jest.fn(async (_sql: string) => {});
  const db = {
    execAsync,
    getAllAsync: async () =>
      [
        'pending_sync', 'isFavorite', 'transliteration', 'audioKey', 'prayerContext', 'unlockedBundleIds',
        'relevanceScore', 'actionSource', 'actionHowTo', 'actionReward', 'angleSource', 'practiceSteps',
        'autoPlayAudio', 'asrMadhab', 'windowKey', 'calculationMethod', 'prayerAdjustments',
      ].filter((n) => !missing.includes(n)).map((name) => ({ name })),
  };
  return { db: db as never, execAsync };
}

beforeEach(async () => {
  await AsyncStorage.clear();
});

it('adds the columns to an existing database and queues the one-time notice', async () => {
  const { db, execAsync } = fakeDb(['calculationMethod', 'prayerAdjustments']);
  await runMigrationSteps(db);
  const sql = execAsync.mock.calls.map((c) => c[0]).join('\n');
  expect(sql).toContain("ADD COLUMN calculationMethod TEXT NOT NULL DEFAULT 'auto'");
  expect(sql).toContain("ADD COLUMN prayerAdjustments TEXT NOT NULL DEFAULT '{}'");
  expect(await AsyncStorage.getItem('@prayer_accuracy_notice')).toBe('pending');
});

it('queues nothing on a fresh install', async () => {
  const { db } = fakeDb([]);
  await runMigrationSteps(db);
  expect(await AsyncStorage.getItem('@prayer_accuracy_notice')).toBeNull();
});
