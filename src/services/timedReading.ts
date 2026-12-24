/**
 * The reading for this time of day, or Surah Al-Kahf on a Friday, as params for
 * the Guidance screen. Opening one is not a check-in and saves no mood.
 */
import type { RootStackParamList } from '../navigation/types';
import type { Mood } from '../types';
import type { RotationEngine } from './rotationEngine';
import { buildFridayKahfExperiences, fetchWindowGuidance } from './guidanceWindowFetch';
import { moodHistoryService } from './moodHistoryService';
import PrayerTimesService from './prayerTimesService';
import { logServiceError } from './errorLoggingService';
import { formatDateYMD } from '../utils/date';
import { getSpiritualWindowName } from '../utils/prayerContext';

export type GuidanceParams = RootStackParamList['Guidance'];

const GIVE_UP_MS = 10_000;

async function moodToday(now: Date): Promise<Mood> {
  try {
    const days = await moodHistoryService.getMoodCalendar(now.getFullYear(), now.getMonth());
    return days[formatDateYMD(now)]?.mood ?? 'Calm';
  } catch {
    return 'Calm';
  }
}

async function build(engine: RotationEngine, now: Date): Promise<GuidanceParams | null> {
  if (now.getDay() === 5) {
    const verses = await buildFridayKahfExperiences();
    if (!verses?.length) return null;
    const [experience, ...kahfQueue] = verses;
    return { experience, mood: 'Calm', islamicTerm: 'The Day of Light', kahfQueue, reading: true };
  }
  const mood = await moodToday(now);
  const [experience, prayerContext] = await Promise.all([
    fetchWindowGuidance(engine, mood, { as: 'reading' }),
    PrayerTimesService.getInstance().getCurrentPrayerContext(),
  ]);
  if (!experience) return null;
  return { experience, mood, islamicTerm: getSpiritualWindowName(prayerContext), reading: true };
}

/** Never rejects. Null when there is nothing to show, or after ten seconds. */
export async function buildTimedReading(engine: RotationEngine, now = new Date()): Promise<GuidanceParams | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      build(engine, now),
      new Promise<null>((resolve) => {
        timer = setTimeout(() => resolve(null), GIVE_UP_MS);
      }),
    ]);
  } catch (error) {
    logServiceError('timedReading', 'buildTimedReading', error instanceof Error ? error : new Error(String(error)));
    return null;
  } finally {
    clearTimeout(timer);
  }
}
