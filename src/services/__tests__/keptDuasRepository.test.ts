/**
 * Kept duas, driven through the shipped DDL on a real in-memory SQLite. A mock
 * would accept any SQL, so it could not prove "keep twice, one row".
 *
 * WHAT THIS DOES NOT CATCH: expo-sqlite itself, or whether deleting an account
 * empties the table (scripts/verify-local-wipe.mjs proves that half).
 */
import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { errorLoggingService } from '../errorLoggingService';
import {
  getKeptDuas,
  keepDua,
  removeKeptDua,
  setDuaAnswered,
  setDuaNote,
} from '../keptDuasRepository';

let mockDb: DatabaseSync;
let mockFailure: Error | null = null;

jest.mock('../../database/connection', () => ({
  dbQuery: async (operation: (db: unknown) => Promise<unknown>) => {
    if (mockFailure) throw mockFailure;
    return operation({
      runAsync: async (sql: string, args: never[] = []) => mockDb.prepare(sql).run(...args),
      getAllAsync: async (sql: string, args: never[] = []) => mockDb.prepare(sql).all(...args),
    });
  },
}));

function keptDuasDDL(): string {
  const src = fs.readFileSync(path.join(__dirname, '../../database/tables.ts'), 'utf8');
  const start = src.indexOf('CREATE TABLE IF NOT EXISTS kept_duas (');
  if (start < 0) throw new Error('kept_duas is not in tables.ts');
  return src.slice(start, src.indexOf(');', start) + 2);
}

describe('keptDuasRepository', () => {
  let now: jest.SpyInstance;

  beforeEach(() => {
    mockFailure = null;
    mockDb = new DatabaseSync(':memory:');
    mockDb.exec(keptDuasDDL());
    now = jest.spyOn(Date, 'now').mockReturnValue(1000);
  });

  afterEach(() => {
    now.mockRestore();
    mockDb.close();
  });

  it('refuses a note for a dua that is not kept, and never repeats the note', async () => {
    const log = jest.spyOn(errorLoggingService, 'logServiceError').mockImplementation(() => {});
    const error = await setDuaNote('musa', 'my secret').catch((e: Error) => e);
    expect(error).toBeInstanceOf(Error);
    expect(String(error) + JSON.stringify(log.mock.calls)).not.toContain('secret');
    log.mockRestore();
  });

  it('returns kept duas newest first', async () => {
    await keepDua('musa', 'work');
    now.mockReturnValue(2000);
    await keepDua('ali', 'debt');

    expect(await getKeptDuas()).toEqual([
      { duaId: 'ali', topicId: 'debt', note: '', answered: false, keptAt: 2000 },
      { duaId: 'musa', topicId: 'work', note: '', answered: false, keptAt: 1000 },
    ]);
  });

  it('keeps the first topic and the note when the same dua is kept again', async () => {
    await keepDua('musa', 'work');
    await setDuaNote('musa', 'for the interview');
    now.mockReturnValue(2000);
    await keepDua('musa', 'debt');

    expect(await getKeptDuas()).toEqual([
      { duaId: 'musa', topicId: 'work', note: 'for the interview', answered: false, keptAt: 1000 },
    ]);
  });

  it('marks a dua answered and back', async () => {
    await keepDua('musa', 'work');
    await setDuaAnswered('musa', true);
    expect((await getKeptDuas())[0].answered).toBe(true);
    await setDuaAnswered('musa', false);
    expect((await getKeptDuas())[0].answered).toBe(false);
  });

  it('removes only the dua asked for', async () => {
    await keepDua('musa', 'work');
    await keepDua('ali', 'debt');
    await removeKeptDua('musa');
    expect((await getKeptDuas()).map((d) => d.duaId)).toEqual(['ali']);
  });

  it('rejects when saving a note fails, and never logs or rethrows the note', async () => {
    const log = jest.spyOn(errorLoggingService, 'logDatabaseError').mockImplementation(() => {});
    mockFailure = new Error("near 'my secret worry': syntax error");

    const error = await setDuaNote('musa', 'my secret worry').then(
      () => null,
      (e: Error) => e,
    );

    expect(error).toBeInstanceOf(Error);
    expect(String(error?.message) + String(error?.stack)).not.toContain('my secret worry');
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0].map(String).join(' ')).not.toContain('my secret worry');
    log.mockRestore();
  });
});
