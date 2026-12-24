/**
 * The reading for this time of day, or Surah Al-Kahf on a Friday, as params for
 * the Guidance screen. Opening one is not a check-in and saves no mood.
 */
import type { RootStackParamList } from '../navigation/types';
import type { GuidanceExperience, Mood } from '../types';
import type { RotationEngine } from './rotationEngine';
import { getVerseByRef } from './dailyVerseService';
import { buildFridayKahfExperiences, fetchWindowGuidance, persistSyntheticContent } from './guidanceWindowFetch';
import { moodHistoryService } from './moodHistoryService';
import PrayerTimesService from './prayerTimesService';
import { fetchAndCacheSurah, getCachedSurah } from './quranService';
import { logServiceError } from './errorLoggingService';
import { formatDateYMD } from '../utils/date';
import { getSpiritualWindowName } from '../utils/prayerContext';

export type GuidanceParams = RootStackParamList['Guidance'];

const GIVE_UP_MS = 10_000;
const SAVE_WAIT_MS = 2_000;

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

/** The one verse a lock-screen notification showed. Null for a reference we do not have. */
export async function buildVerseReading(ref: string): Promise<GuidanceParams | null> {
  const verse = getVerseByRef(ref);
  if (!verse) return null;
  const id = `daily_verse_${ref.replace(/[^a-z0-9]+/gi, '_')}`;
  const experience: GuidanceExperience = {
    content: {
      id,
      type: 'Quran',
      primaryText: verse.translation,
      arabicText: verse.arabic,
      transliteration: verse.transliteration,
      englishTranslation: verse.translation,
      translation: verse.translation,
      source: verse.ref,
      whyThis: '',
      moods: ['Calm'],
    },
    // No context of its own, so no context page.
    angle: { id: `${id}_angle`, contentId: id, mood: 'Calm', angle: '' },
  };
  // Without its content row, a bookmark on it would vanish from Saved. The verse
  // is already in hand, so a slow save must not keep it from opening.
  const saved = persistSyntheticContent([experience]).catch((error) =>
    logServiceError('timedReading', 'buildVerseReading', error instanceof Error ? error : new Error(String(error))),
  );
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    saved,
    new Promise<void>((resolve) => { timer = setTimeout(resolve, SAVE_WAIT_MS); }),
  ]);
  clearTimeout(timer);
  return { experience, mood: 'Calm', islamicTerm: 'A Moment of Reflection', reading: true };
}

/** Friday: have Surah Al-Kahf on the phone before it is asked for. Never rejects. */
export async function warmFridayKahf(now = new Date()): Promise<void> {
  if (now.getDay() !== 5) return;
  try {
    const cached = await getCachedSurah(18);
    if (!cached?.length) await fetchAndCacheSurah(18);
  } catch {
    // Offline: the reading asks for it again when it is opened.
  }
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
