import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { AsrMadhab, PrayerContext } from '../types';
import { getUserLocation } from './locationStorage';
import { logServiceError, logNetworkError } from './errorLoggingService';
import { formatDateDMY } from '../utils/date';
import { withRetry, AXIOS_RETRY_CONFIG } from './retryUtils';
import { PreferencesService } from './preferencesService';
import { computePrayerDay } from './prayer/computeTimes';
import { methodForCountry, methodLabel } from './prayer/methods';
import { findCity, City } from '../data/cityData';

export interface PrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Maghrib: string;
  Isha: string;
}

// Lives in a dependency-free module so the Android widget's background task
// can format times without loading this service.
export { formatPrayerTime, type TimeFormat } from '../utils/prayerTimeFormat';

/** Formats minutes-remaining into a compact "2h 15m" / "45m" countdown. */
export const formatCountdown = (minutes: number): string => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

type Day = { y: number; m: number; d: number };

/** Dubai's zone if the phone will not name its own. */
const phoneTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/** The calendar date it is at `timeZone` at the instant `at`, `offset` days on. */
function dayIn(timeZone: string, at: Date, offset = 0): Day {
  const [d, m, y] = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone })
    .format(at)
    .split('/')
    .map(Number);
  const moved = new Date(Date.UTC(y, m - 1, d + offset, 12));
  return { y: moved.getUTCFullYear(), m: moved.getUTCMonth() + 1, d: moved.getUTCDate() };
}

/** Never another city's times: a saved city that is not listed has none. */
function listedCity(city: string, country: string): City {
  const found = findCity(city, country);
  if (!found) throw new Error(`Unknown city: ${city}, ${country}`);
  return found;
}

/** One day's clock times at a place, with the user's method and corrections. */
function computeTimings(
  day: Day,
  lat: number,
  lon: number,
  country: string,
  timeZone: string,
  madhab?: AsrMadhab,
): { timings: PrayerTimings; methodName: string } {
  const prefs = PreferencesService.getInstance().getPreferences();
  const method = prefs.calculationMethod === 'auto' ? methodForCountry(country) : prefs.calculationMethod;
  const times = computePrayerDay({
    day,
    lat,
    lon,
    method,
    madhab: madhab ?? prefs.asrMadhab,
    adjustments: prefs.prayerAdjustments,
  });
  const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone });
  const fmt = (d: Date) => {
    if (Number.isNaN(d.getTime())) {
      throw new Error(`prayerTimesService: invalid time for coordinates (${lat}, ${lon})`);
    }
    return clock.format(d);
  };
  return {
    timings: {
      Fajr: fmt(times.Fajr),
      Sunrise: fmt(times.Sunrise),
      Dhuhr: fmt(times.Dhuhr),
      Asr: fmt(times.Asr),
      Maghrib: fmt(times.Maghrib),
      Isha: fmt(times.Isha),
    },
    methodName: methodLabel(method, country),
  };
}

export interface PrayerTimesData {
  timings: PrayerTimings;
  date: {
    readable: string;
    hijri: {
      day: string;
      month: { en: string; ar: string };
      year: string;
      designation: { abbreviated: string };
    };
  };
  meta: {
    method: {
      name: string;
    };
    timezone: string;
  };
}

class PrayerTimesService {
  private static instance: PrayerTimesService;
  private constructor() { }

  public static getInstance(): PrayerTimesService {
    if (!PrayerTimesService.instance) {
      PrayerTimesService.instance = new PrayerTimesService();
    }
    return PrayerTimesService.instance;
  }

  /**
   * Times for a city picked by hand, computed on-device for its coordinates and
   * shown on its own clock and date. Only the Hijri date uses the network.
   */
  public async getTimingsByCity(city: string, country: string, madhab?: AsrMadhab): Promise<PrayerTimesData> {
    await PreferencesService.getInstance().initialize();
    const place = listedCity(city, country);
    return this.dataFor(place.lat, place.lon, place.country, place.timeZone, madhab);
  }

  /** Times by GPS coordinates, on the phone's clock. */
  public async getTimingsByCoordinates(
    lat: number,
    lon: number,
    country: string,
    madhab?: AsrMadhab,
  ): Promise<PrayerTimesData> {
    await PreferencesService.getInstance().initialize();
    return this.dataFor(lat, lon, country, phoneTimeZone(), madhab);
  }

  private async dataFor(
    lat: number,
    lon: number,
    country: string,
    timeZone: string,
    madhab?: AsrMadhab,
  ): Promise<PrayerTimesData> {
    const day = dayIn(timeZone, new Date());
    const { timings, methodName } = computeTimings(day, lat, lon, country, timeZone, madhab);
    const noon = new Date(day.y, day.m - 1, day.d, 12);
    const hijri = await this.getHijriDateWithBudget(noon);
    const readable = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(noon);

    return {
      timings,
      date: { readable, hijri },
      meta: { method: { name: methodName }, timezone: timeZone },
    };
  }

  /**
   * Today and the next 6 days, each computed from its own date, with no I/O.
   * For the notification schedulers and widgets. Callers load the preferences
   * first (`PreferencesService.initialize`).
   */
  public getWeeklyLocalTimings(
    lat: number,
    lon: number,
    country: string,
    madhab?: AsrMadhab,
  ): PrayerTimings[] {
    return this.week(lat, lon, country, phoneTimeZone(), madhab);
  }

  /** The same week for a picked city, on its own clock. */
  public getWeeklyCityTimings(city: string, country: string): PrayerTimings[] {
    const place = listedCity(city, country);
    return this.week(place.lat, place.lon, place.country, place.timeZone);
  }

  /**
   * Seven days counted from the phone's date, because that is how alerts, the
   * widgets and the Live Activity place them. Each is formatted at `timeZone`.
   */
  private week(
    lat: number,
    lon: number,
    country: string,
    timeZone: string,
    madhab?: AsrMadhab,
  ): PrayerTimings[] {
    const now = new Date();
    return Array.from({ length: 7 }, (_, offset) =>
      computeTimings(dayIn(phoneTimeZone(), now, offset), lat, lon, country, timeZone, madhab).timings,
    );
  }

  // How long the (decorative) Hijri fetch may delay prayer timings on the
  // coordinates path. Past this, serve the stale cache or a blank while the
  // fetch keeps running in the background to warm the cache for later calls.
  private static readonly HIJRI_BUDGET_MS = 2500;

  // Single writer/reader key for the cross-day Hijri fallback — shared by
  // getHijriDate (writer) and getHijriDateWithBudget (reader) so they can't drift.
  private static readonly HIJRI_FALLBACK_KEY = '@hijri_date_fallback';

  private async getHijriDateWithBudget(date: Date): Promise<PrayerTimesData['date']['hijri']> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // getHijriDate never rejects (it degrades to stale/blank internally), so
    // racing it cannot leave an unhandled rejection behind.
    const fresh = this.getHijriDate(date).finally(() => {
      if (timer !== undefined) clearTimeout(timer);
    });
    const budget = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), PrayerTimesService.HIJRI_BUDGET_MS);
    });
    const winner = await Promise.race([fresh, budget]);
    if (winner) return winner;

    try {
      const stale = await AsyncStorage.getItem(PrayerTimesService.HIJRI_FALLBACK_KEY);
      if (stale) return JSON.parse(stale);
    } catch {
      /* fall through to blank */
    }
    return { day: '', month: { en: '', ar: '' }, year: '', designation: { abbreviated: '' } };
  }

  /**
   * Hijri calendar date for a Gregorian date — the one piece adhan.js can't
   * derive locally. Cached per calendar day (a given Gregorian date always
   * maps to the same Hijri date, no need to refetch) with a date-less
   * fallback key so a fully offline first launch still shows *a* Hijri date
   * rather than nothing. Never throws — Hijri display is decorative, unlike
   * the prayer times above which must always resolve.
   */
  private async getHijriDate(date: Date): Promise<PrayerTimesData['date']['hijri']> {
    const dmy = formatDateDMY(date);
    const cacheKey = `@hijri_date_${dmy}`;
    const fallbackKey = PrayerTimesService.HIJRI_FALLBACK_KEY;

    try {
      const cached = await AsyncStorage.getItem(cacheKey);
      if (cached) return JSON.parse(cached);

      const hijri = await withRetry(
        async () => {
          const response = await axios.get(`https://api.aladhan.com/v1/gToH/${dmy}`, { timeout: 5_000 });
          if (response.data.code === 200) return response.data.data.hijri;
          throw new Error(response.data.status || 'Failed to fetch Hijri date');
        },
        'PrayerTimesService.getHijriDate',
        { maxRetries: 2, retryDelayMs: 500, maxDelayMs: 3000 },
      );

      await AsyncStorage.setItem(cacheKey, JSON.stringify(hijri));
      await AsyncStorage.setItem(fallbackKey, JSON.stringify(hijri));
      return hijri;
    } catch (error) {
      logNetworkError(
        'https://api.aladhan.com/v1/gToH',
        'GET',
        error instanceof Error ? error : new Error(String(error)),
        { dmy },
      );
      // Guard the stale read too — if AsyncStorage itself throws here, this
      // method would reject and break the "never rejects" contract that
      // getHijriDateWithBudget's race relies on.
      try {
        const stale = await AsyncStorage.getItem(fallbackKey);
        if (stale) return JSON.parse(stale);
      } catch {
        /* fall through to blank */
      }
      // Nothing cached yet (offline first launch) — a blank Hijri line beats
      // throwing and losing the prayer times we already computed above.
      return { day: '', month: { en: '', ar: '' }, year: '', designation: { abbreviated: '' } };
    }
  }

  /**
   * The current prayer window at the saved location, falling back to Dubai.
   * This gates every RotationEngine.getGuidance call, so it is computed
   * on-device and never touches the network.
   */
  public async getCurrentPrayerContext(): Promise<PrayerContext> {
    try {
      await PreferencesService.getInstance().initialize();
      const saved = await getUserLocation();
      const now = new Date();

      if (saved?.latitude !== undefined && saved?.longitude !== undefined) {
        const zone = phoneTimeZone();
        const { timings } = computeTimings(
          dayIn(zone, now), saved.latitude, saved.longitude, saved.country, zone,
        );
        return this.determineContextFromTimings(timings);
      }

      const place = listedCity(saved?.city || 'Dubai', saved?.country || 'UAE');
      const { timings } = computeTimings(
        dayIn(place.timeZone, now), place.lat, place.lon, place.country, place.timeZone,
      );
      return this.determineContextFromTimings(timings);
    } catch (error) {
      logServiceError('PrayerTimesService', 'getCurrentPrayerContext', error instanceof Error ? error : new Error(String(error)));
      return 'general';
    }
  }

  /**
   * Determines the current spiritual "context" based on prayer timings.
   */
  /** Convert "HH:MM" (or "HH:MM suffix") to total minutes since midnight. */
  public parseTimeToMinutes(timeStr: string): number {
    const cleanTime = timeStr.split(' ')[0]; // strip " (GST)" style suffixes
    const [hours, minutes] = cleanTime.split(':').map(Number);
    return hours * 60 + minutes;
  }

  public determineContextFromTimings(timings: PrayerTimings): PrayerContext {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const parseTime = (t: string) => this.parseTimeToMinutes(t);

    const fajr = parseTime(timings.Fajr);
    const sunrise = parseTime(timings.Sunrise);
    const dhuhr = parseTime(timings.Dhuhr);
    const asr = parseTime(timings.Asr);
    const maghrib = parseTime(timings.Maghrib);
    const isha = parseTime(timings.Isha);
    // A summer Isha can fall after midnight; until then it is still after Maghrib.
    if (isha < maghrib && (currentTime >= maghrib || currentTime < isha)) return 'maghrib_post';

    // 1. Pre-Fajr (Tahajjud window: 2 hours before Fajr).
    // Use modulo to handle midnight wrap (e.g. Fajr at 01:00 → window starts 23:00 prev day).
    const preFajrStart = (fajr - 120 + 1440) % 1440;
    if (preFajrStart > fajr) {
      if (currentTime >= preFajrStart || currentTime < fajr) return 'fajr_pre';
    } else {
      if (currentTime >= preFajrStart && currentTime < fajr) return 'fajr_pre';
    }

    // 2. Post-Fajr (Fajr until Sunrise - Morning Adhkar window)
    if (currentTime >= fajr && currentTime < sunrise) {
      return 'fajr_post';
    }

    // 3. Dhuhr Window (30 mins before until Asr)
    if (currentTime >= dhuhr - 30 && currentTime < asr) {
      return 'dhuhr';
    }

    // 4. Asr Window (Until 30 mins before Maghrib)
    if (currentTime >= asr && currentTime < maghrib - 30) {
      return 'asr';
    }

    // 5. Pre-Maghrib (30 mins before Maghrib - Evening Adhkar prep)
    if (currentTime >= maghrib - 30 && currentTime < maghrib) {
      return 'maghrib_pre';
    }

    // 6. Post-Maghrib (Maghrib to Isha)
    if (currentTime >= maghrib && currentTime < isha) {
      return 'maghrib_post';
    }

    // 7. Night (Isha until the Tahajjud window begins). Runs all the way to
    // preFajrStart (computed above), not a flat +120 minutes — a fixed
    // cutoff left a dead stretch of late night that fell through to the
    // generic 'general' context on longer nights (e.g. Isha 21:00, Fajr
    // 05:00 → preFajrStart 03:00 left 23:00–03:00 uncovered).
    // This window wraps midnight in the typical case (isha in the evening,
    // preFajrStart after midnight), so it needs the same branch as window 1
    // above — without it, a very early Fajr (preFajrStart wraps to a
    // late-evening clock value like 23:00) makes `currentTime < preFajrStart`
    // true for nearly the entire day, wrongly swallowing daytime hours.
    if (isha > preFajrStart) {
      if (currentTime >= isha || currentTime < preFajrStart) return 'isha';
    } else {
      if (currentTime >= isha && currentTime < preFajrStart) return 'isha';
    }

    return 'general';
  }

  /**
   * Returns details about the next upcoming prayer.
   */
  public getNextPrayerInfo(timings: PrayerTimings): { name: string; time: string; minutesRemaining: number } {
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    const parseTime = (t: string) => this.parseTimeToMinutes(t);

    // Sunrise is informational — not a salah — so skip it for the "next prayer" display.
    const prayerOrder: (keyof PrayerTimings)[] = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

    // A summer Isha can fall after midnight: it then ends the day, not starts it.
    const ishaTime = parseTime(timings.Isha);
    const ishaIsTomorrow = ishaTime < parseTime(timings.Maghrib);
    if (ishaIsTomorrow && currentTime < ishaTime) {
      return { name: 'Isha', time: timings.Isha, minutesRemaining: ishaTime - currentTime };
    }

    for (const key of prayerOrder) {
      const prayerTime = parseTime(timings[key]) + (key === 'Isha' && ishaIsTomorrow ? 1440 : 0);
      if (prayerTime > currentTime) {
        return {
          name: key,
          time: timings[key],
          minutesRemaining: prayerTime - currentTime,
        };
      }
    }

    // If all prayers today have passed, the next prayer is Fajr tomorrow
    const fajrTime = parseTime(timings.Fajr);
    return {
      name: 'Fajr',
      time: timings.Fajr,
      minutesRemaining: (1440 - currentTime) + fajrTime,
    };
  }

}

export default PrayerTimesService;
