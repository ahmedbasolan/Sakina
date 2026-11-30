/**
 * The next-prayer widget's timeline (spec: docs/superpowers/specs/
 * 2026-11-27-android-prayer-widget-design.md, "Data: Timeline").
 */
import { buildSchedule } from '../../liveActivity/prayerSchedule';
import { buildPrayerSnapshot, lineFill, lockedPrayerSnapshot, prayerEntryAt, PRAYER_COPY, PRAYER_URLS, type PrayerSnapshot, type PrayerWidgetState } from '../prayerTimeline';

const T = { Fajr: '05:01', Sunrise: '06:20', Dhuhr: '12:08', Asr: '15:22', Maghrib: '17:44', Isha: '19:01' };
const week = Array(7).fill(T);
const DUBAI = 'Asia/Dubai';
// Noon in Dubai on 27 Nov 2026 names the first day; 13:40 Dubai is "now".
const FIRST_DAY = new Date(Date.UTC(2026, 10, 27, 8, 0));
const NOW = Date.UTC(2026, 10, 27, 9, 40) / 1000;
const schedule = buildSchedule(week, FIRST_DAY, DUBAI);

const build = (over: Partial<Parameters<typeof buildPrayerSnapshot>[0]> = {}) =>
  buildPrayerSnapshot({ schedule, nowSec: NOW, timeFormat: '24h', asrShadow: 1, located: true, timeZone: DUBAI, ...over });

describe('buildPrayerSnapshot', () => {
  it('first entry starts now and shows the first prayer after now', () => {
    const dhuhr = schedule.find((p) => p.name === 'Dhuhr')!;
    const asr = schedule.find((p) => p.name === 'Asr')!;
    expect(build().entries[0]).toEqual({
      at: NOW,
      state: { kind: 'prayer', name: 'Asr', time: '15:22', asrShadow: 1, url: 'sakina://prayer-times', from: dhuhr.at, at: asr.at },
    });
  });

  // 2026-11-30: the line under the next prayer fills from the previous prayer.
  it('prayer rows carry the previous and next prayer', () => {
    const asr = schedule.find((p) => p.name === 'Asr')!;
    const maghrib = schedule.find((p) => p.name === 'Maghrib')!;
    const entry = build().entries.find((e) => e.at === asr.at)!;
    expect(entry.state).toMatchObject({ name: 'Maghrib', from: asr.at, at: maghrib.at });
  });

  it('the first prayer after the write has no previous before the schedule starts', () => {
    const fajr = schedule[0];
    expect(build({ nowSec: fajr.at - 600 }).entries[0].state).toMatchObject({ name: 'Fajr', from: null, at: fajr.at });
  });

  it('each prayer starts the next one', () => {
    const asr = schedule.find((p) => p.name === 'Asr' && p.at > NOW)!;
    const entry = build().entries.find((e) => e.at === asr.at)!;
    expect(entry.state).toMatchObject({ kind: 'prayer', name: 'Maghrib', time: '17:44' });
  });

  it('the last stored prayer starts no times', () => {
    const { entries } = build();
    const last = entries[entries.length - 1];
    expect(last.at).toBe(schedule[schedule.length - 1].at);
    expect(last.state).toEqual({ kind: 'noTimes', text: 'Open Sakina to update prayer times.' });
  });

  it('entries rise strictly and never print a prayer already past', () => {
    const { entries } = build();
    for (let i = 1; i < entries.length; i++) expect(entries[i].at).toBeGreaterThan(entries[i - 1].at);
    for (const e of entries) {
      if (e.state.kind !== 'prayer') continue;
      const name = e.state.name;
      const next = schedule.find((p) => p.at > e.at)!;
      expect(next.name).toBe(name);
    }
  });

  it('12-hour times', () => {
    const states = build({ timeFormat: '12h' }).entries.map((e) => e.state);
    expect(states).toContainEqual(expect.objectContaining({ name: 'Asr', time: '3:22 PM' }));
    expect(states).toContainEqual(expect.objectContaining({ name: 'Dhuhr', time: '12:08 PM' }));
    expect(states).toContainEqual(expect.objectContaining({ name: 'Fajr', time: '5:01 AM' }));
  });

  it('formats in the device time zone across DST', () => {
    const NY = 'America/New_York';
    // DST ends in New York on 1 Nov 2026; the week runs 31 Oct → 6 Nov.
    const nySchedule = buildSchedule(week, new Date(Date.UTC(2026, 9, 31, 16, 0)), NY);
    const snapshot = buildPrayerSnapshot({
      schedule: nySchedule, nowSec: nySchedule[0].at - 60, timeFormat: '24h', asrShadow: 1, located: true, timeZone: NY,
    });
    const prayers = snapshot.entries.filter((e) => e.state.kind === 'prayer');
    expect(prayers.length).toBe(nySchedule.length);
    for (const e of prayers) {
      if (e.state.kind === 'prayer') expect(e.state.time).toBe(T[e.state.name]);
    }
  });

  it('Hanafi carries the longer shadow', () => {
    expect(build({ asrShadow: 2 }).entries[0].state).toMatchObject({ name: 'Asr', asrShadow: 2 });
  });

  it('not located is only the location line', () => {
    expect(build({ located: false }).entries).toEqual([
      { at: 0, state: { kind: 'noLocation', text: 'Set your location in Sakina.' } },
    ]);
  });

  it('no prayers ahead is no times', () => {
    const none = { kind: 'noTimes', text: PRAYER_COPY.noTimes };
    expect(build({ schedule: [] }).entries).toEqual([{ at: NOW, state: none }]);
    const after = schedule[schedule.length - 1].at + 1;
    expect(build({ nowSec: after }).entries).toEqual([{ at: after, state: none }]);
  });

  it('stores no place', () => {
    const json = JSON.stringify(build()).toLowerCase();
    for (const word of ['lat', 'lon', 'city', 'country', 'dubai']) expect(json).not.toContain(word);
  });
});

describe('lockedPrayerSnapshot', () => {
  it('is one locked entry from the beginning of time', () => {
    expect(lockedPrayerSnapshot()).toEqual({
      version: 1,
      entries: [{ at: 0, state: { kind: 'locked', kicker: 'Sakina Pro', text: 'Prayer times on your Home Screen.', url: PRAYER_URLS.pro } }],
    });
  });
});

describe('prayerEntryAt', () => {
  const snapshot = build();
  const noTimes = { kind: 'noTimes', text: PRAYER_COPY.noTimes };

  it('picks the entry in force', () => {
    expect(prayerEntryAt(snapshot, NOW - 1)).toEqual(noTimes);
    expect(prayerEntryAt(snapshot, NOW)).toEqual(snapshot.entries[0].state);
    const between = (snapshot.entries[1].at + snapshot.entries[2].at) / 2;
    expect(prayerEntryAt(snapshot, between)).toEqual(snapshot.entries[1].state);
  });

  it('nothing stored or an unknown version is no times', () => {
    expect(prayerEntryAt(null, NOW)).toEqual(noTimes);
    expect(prayerEntryAt({ ...snapshot, version: 2 } as unknown as PrayerSnapshot, NOW)).toEqual(noTimes);
    expect(prayerEntryAt({ version: 1 } as unknown as PrayerSnapshot, NOW)).toEqual(noTimes);
  });
});

describe('lineFill', () => {
  const row = (from: number | null | undefined, at: number | undefined): PrayerWidgetState =>
    ({ kind: 'prayer', name: 'Asr', time: '15:22', asrShadow: 1, url: PRAYER_URLS.prayer, from, at }) as PrayerWidgetState;

  it('fills from the previous prayer to the next', () => {
    expect(lineFill(row(1000, 2000), 1000)).toBe(0);
    expect(lineFill(row(1000, 2000), 1500)).toBe(0.5);
    expect(lineFill(row(1000, 2000), 2000)).toBe(1);
  });

  it('fill is clamped to 0–1', () => {
    expect(lineFill(row(1000, 2000), 500)).toBe(0);
    expect(lineFill(row(1000, 2000), 2600)).toBe(1);
    expect(lineFill(row(2000, 2000), 2000)).toBe(0);
  });

  it('no previous prayer is an empty bar', () => {
    expect(lineFill(row(null, 2000), 1500)).toBe(0);
  });

  it('old rows draw an empty bar', () => {
    expect(lineFill(row(undefined, undefined), 1500)).toBe(0);
  });

  it('messages have no fill', () => {
    expect(lineFill({ kind: 'noTimes', text: PRAYER_COPY.noTimes }, 1500)).toBe(0);
  });
});
