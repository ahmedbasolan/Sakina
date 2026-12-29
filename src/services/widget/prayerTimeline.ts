/**
 * The Android next-prayer widget's timeline (spec: docs/superpowers/specs/
 * 2026-11-27-android-prayer-widget-design.md, "Data: Timeline").
 *
 * Pure: the app builds it from the stored prayer days and writes it to
 * AsyncStorage `@widget_prayer_snapshot`; the widget's background task only
 * picks the entry in force (`prayerEntryAt`) and draws it.
 *
 * The first entry starts at the moment of writing and shows the first prayer
 * after it; each later entry starts as a prayer begins and shows the one after
 * it; the entry starting at the last stored prayer says "no times". It never
 * runs past the real days — this widget prints the time.
 *
 * Only finished words are stored: prayer name and formatted time. Never
 * coordinates or a place name. (Until 2026-12-16 rows also carried the Asr
 * shadow length and the previous/next prayer instants for the minaret drawing;
 * rows stored that way still read, the extra fields are ignored.)
 */
import type { Salah, ScheduledPrayer } from '../../../supabase/functions/_shared/liveActivityPlan';
import { formatPrayerTime } from '../../utils/prayerTimeFormat';

export const PRAYER_COPY = {
  lockedKicker: 'Sakina Pro',
  lockedText: 'Your day with Sakina, on your Home Screen.',
  noTimes: 'Open Sakina to update prayer times.',
  noLocation: 'Set your location in Sakina.',
} as const;

export const PRAYER_URLS = {
  prayer: 'sakina://prayer-times',
  pro: 'sakina://pro',
} as const;

export type PrayerWidgetState =
  | { kind: 'prayer'; name: Salah; time: string; url: string }
  | { kind: 'locked'; kicker: string; text: string; url: string }
  | { kind: 'noTimes'; text: string }
  | { kind: 'noLocation'; text: string };

export interface PrayerSnapshot {
  version: 1;
  entries: { at: number; state: PrayerWidgetState }[];
}

const NO_TIMES: PrayerWidgetState = { kind: 'noTimes', text: PRAYER_COPY.noTimes };

const clockCache = new Map<string, Intl.DateTimeFormat>();

/** "HH:MM" wall clock of an instant in `timeZone`. */
function wallClock(atSec: number, timeZone: string): string {
  let f = clockCache.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' });
    clockCache.set(timeZone, f);
  }
  const parts = f.formatToParts(new Date(atSec * 1000));
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0') % 24;
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${String(hour).padStart(2, '0')}:${minute}`;
}

export function buildPrayerSnapshot(input: {
  schedule: ScheduledPrayer[];
  nowSec: number;
  timeFormat: '12h' | '24h';
  located: boolean;
  timeZone: string;
}): PrayerSnapshot {
  const { schedule, nowSec, timeFormat, located, timeZone } = input;
  if (!located) return { version: 1, entries: [{ at: 0, state: { kind: 'noLocation', text: PRAYER_COPY.noLocation } }] };

  const ahead = schedule.filter((p) => p.at > nowSec);
  if (ahead.length === 0) return { version: 1, entries: [{ at: nowSec, state: NO_TIMES }] };

  const show = (p: ScheduledPrayer): PrayerWidgetState => ({
    kind: 'prayer',
    name: p.name,
    time: formatPrayerTime(wallClock(p.at, timeZone), timeFormat),
    url: PRAYER_URLS.prayer,
  });
  const entries: PrayerSnapshot['entries'] = [{ at: nowSec, state: show(ahead[0]) }];
  for (let i = 0; i < ahead.length - 1; i++) entries.push({ at: ahead[i].at, state: show(ahead[i + 1]) });
  entries.push({ at: ahead[ahead.length - 1].at, state: NO_TIMES });
  return { version: 1, entries };
}

export function lockedPrayerSnapshot(): PrayerSnapshot {
  return {
    version: 1,
    entries: [
      { at: 0, state: { kind: 'locked', kicker: PRAYER_COPY.lockedKicker, text: PRAYER_COPY.lockedText, url: PRAYER_URLS.pro } },
    ],
  };
}

/**
 * The state in force at `nowSec`: the last entry at or before it. Nothing
 * stored, an unknown version, or no entry yet is "no times" — never "locked",
 * which would ask a Pro user to buy what they own (the widget is drawn before
 * the app has written anything).
 */
export function prayerEntryAt(snapshot: PrayerSnapshot | null, nowSec: number): PrayerWidgetState {
  if (!snapshot || snapshot.version !== 1 || !Array.isArray(snapshot.entries)) return NO_TIMES;
  let best: PrayerSnapshot['entries'][number] | null = null;
  for (const entry of snapshot.entries) {
    if (entry.at <= nowSec && (best === null || entry.at > best.at)) best = entry;
  }
  return best ? best.state : NO_TIMES;
}
