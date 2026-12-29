/**
 * The verses shown as readings in the last seven days.
 *
 * A reading is not a check-in, so it leaves no mood history, and the rotation
 * would otherwise keep serving the same few verses. An
 * angle id can name a mood, but the app chose it: it is not how they said they felt.
 */
import { dbQuery } from '../database/connection';
import { logServiceError } from './errorLoggingService';

/** Personal: `clearAllLocalUserData` deletes it by this name. */
export const RECENT_READINGS_KEY = 'recent_readings';
const KEPT_MS = 7 * 24 * 60 * 60 * 1000;

/** `<contentId>-<angleId>` to when it was shown, as `scoreAngle` expects. Never rejects. */
export async function getRecentReadings(now = Date.now()): Promise<Map<string, number>> {
  try {
    const row = await dbQuery((db) =>
      db.getFirstAsync<{ value: string }>('SELECT value FROM kv_store WHERE key = ?', [RECENT_READINGS_KEY]),
    );
    const stored = row ? (JSON.parse(row.value) as Record<string, number>) : {};
    return new Map(Object.entries(stored).filter(([, shownAt]) => now - shownAt < KEPT_MS));
  } catch (error) {
    logServiceError('recentReadings', 'getRecentReadings', error instanceof Error ? error : new Error(String(error)));
    return new Map();
  }
}

/** Never rejects: a reading must open even if it cannot be remembered. */
export async function rememberReading(contentId: string, angleId: string, now = Date.now()): Promise<void> {
  try {
    const readings = await getRecentReadings(now);
    readings.set(`${contentId}-${angleId}`, now);
    await dbQuery((db) =>
      db.runAsync('INSERT OR REPLACE INTO kv_store (key, value) VALUES (?, ?)', [
        RECENT_READINGS_KEY,
        JSON.stringify(Object.fromEntries(readings)),
      ]),
    );
  } catch (error) {
    logServiceError('recentReadings', 'rememberReading', error instanceof Error ? error : new Error(String(error)));
  }
}
