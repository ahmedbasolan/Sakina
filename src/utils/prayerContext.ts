/**
 * Shared prayer-context label utilities.
 *
 * Single source of truth for display names keyed on PrayerContext.
 */
import { PrayerContext } from '../types';

export function getSpiritualWindowName(context: PrayerContext): string {
  switch (context) {
    case 'fajr_pre':    return 'The Deep Night (Tahajjud)';
    case 'fajr_post':   return 'The Morning Light';
    case 'dhuhr':       return 'The High Zenith';
    case 'asr':         return 'The Golden Hour';
    case 'maghrib_pre': return 'The Approach of Night';
    case 'maghrib_post': return 'The Evening Glow';
    case 'isha':        return 'The Peace of Night';
    default:            return 'A Moment of Reflection';
  }
}
