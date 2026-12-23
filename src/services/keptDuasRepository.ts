/**
 * Duas someone has kept, with their private note. Stored on this phone only.
 *
 * A note is the most private thing in the app, so a failure is logged and
 * rethrown as a plain message. SQLite's own error text can quote the values
 * it was given, so it never leaves this file.
 */
import { dbQuery } from '../database/connection';
import { logDatabaseError } from './errorLoggingService';

export interface KeptDua {
  duaId: string;
  topicId: string;
  note: string;
  answered: boolean;
  keptAt: number;
}

type KeptDuaRow = Omit<KeptDua, 'answered'> & { answered: number };
type Operation<T> = Parameters<typeof dbQuery<T>>[0];

async function run<T>(name: string, operation: Operation<T>): Promise<T> {
  try {
    return await dbQuery(operation);
  } catch {
    const message = `keptDuas.${name} failed`;
    logDatabaseError(`keptDuas.${name}`, message);
    throw new Error(message);
  }
}

/** Newest first. */
export async function getKeptDuas(): Promise<KeptDua[]> {
  const rows = await run('getKeptDuas', (db) =>
    db.getAllAsync<KeptDuaRow>(
      `SELECT duaId, topicId, note, answered, keptAt
       FROM kept_duas ORDER BY keptAt DESC, rowid DESC`,
    ),
  );
  return rows.map((row) => ({ ...row, answered: row.answered === 1 }));
}

/** Keeping a dua again changes nothing: its first topic and note stay. */
export async function keepDua(duaId: string, topicId: string): Promise<void> {
  await run('keepDua', (db) =>
    db.runAsync('INSERT OR IGNORE INTO kept_duas (duaId, topicId, keptAt) VALUES (?, ?, ?)', [
      duaId,
      topicId,
      Date.now(),
    ]),
  );
}

export async function removeKeptDua(duaId: string): Promise<void> {
  await run('removeKeptDua', (db) => db.runAsync('DELETE FROM kept_duas WHERE duaId = ?', [duaId]));
}

/** Fails if the dua is not kept: with no row, the note would vanish quietly. */
export async function setDuaNote(duaId: string, note: string): Promise<void> {
  await run('setDuaNote', async (db) => {
    const { changes } = await db.runAsync('UPDATE kept_duas SET note = ? WHERE duaId = ?', [
      note,
      duaId,
    ]);
    if (changes === 0) throw new Error('not kept');
  });
}

export async function setDuaAnswered(duaId: string, answered: boolean): Promise<void> {
  await run('setDuaAnswered', (db) =>
    db.runAsync('UPDATE kept_duas SET answered = ? WHERE duaId = ?', [answered ? 1 : 0, duaId]),
  );
}
