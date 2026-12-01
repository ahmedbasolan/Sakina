/**
 * Prayer-time display formatting, with no imports, so the Android widget's
 * background task can use it without loading the prayer-times service (and
 * its network, storage and adhan dependencies). Re-exported from
 * `services/prayerTimesService`, where every other caller imports it.
 */
export type TimeFormat = '12h' | '24h';

/**
 * Formats a prayer time for display. Strips any trailing timezone suffix the
 * Aladhan API appends (e.g. "05:24 (BST)" → "05:24"), then renders in the
 * requested clock format ("19:07" for 24h, "7:07 PM" for 12h).
 */
export const formatPrayerTime = (time?: string | null, format: TimeFormat = '24h'): string => {
  const clean = (time ?? '').split(' ')[0]; // drop "(BST)" style suffix
  if (format === '24h' || !clean.includes(':')) return clean;

  const [hStr, m] = clean.split(':');
  let h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return clean;
  const period = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${period}`;
};
