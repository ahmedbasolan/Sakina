# Next-Prayer Widget on Android ("The minaret's shadow") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second Sakina Android Home Screen widget, `SakinaPrayer`, that shows only the next prayer and its time as the minaret's-shadow scene, plus its locked, no-times and no-location states.

**Architecture:** Same path as the "Your path" Android widget. `WidgetService` builds a timeline (`@widget_prayer_snapshot`) from the stored prayer days; the library's headless task picks the entry in force and draws it from TypeScript (`SvgWidget` scene + `TextWidget` words). City-lookup users get real days from Aladhan's calendar endpoint through a new loader, `loadWidgetTimings`.

**Tech Stack:** Expo SDK 54 / RN 0.81, `react-native-android-widget` 0.26.0 (AndroidSVG 1.4 renderer), Jest, `adhan` (via existing `buildSchedule`), axios.

**Spec:** `docs/superpowers/specs/2026-11-27-android-prayer-widget-design.md` (approved by Ahmed 2026-11-29). Visual reference: the `minaret()` function in `docs/superpowers/previews/live-activity/prayer-widget.html`.

## Global Constraints

- Fixed copy, exactly: `Sakina Pro` · `Prayer times on your Home Screen.` · `Open Sakina to update prayer times.` · `Set your location in Sakina.`
- Prayer names exactly `Fajr`, `Dhuhr`, `Asr`, `Maghrib`, `Isha` (no Jumu'ah).
- No countdown, no "Next prayer" label, no moon, no city or coordinates anywhere in `@widget_prayer_snapshot`.
- Never `maxLines`, `truncate` or `adjustsFontSizeToFit`; every `TextWidget` has `allowFontScaling={false}`.
- Scene: no `radialGradient`, no `filter`, no blur; flat fills and hairlines; gold `#D4AF37`, cream `#F5EDE3`, ink `#040810`, ground `#050a13`.
- Pro only; locked when not Pro or `@widget_forgotten` is set.
- Android only: nothing writes `@widget_prayer_snapshot` on iOS.
- The widget library is loaded only behind `hasAndroidWidgetModule()` (`src/widget-android/library.ts`).
- Tap: prayer → `sakina://prayer-times`; locked → `sakina://pro`; no times / no location → open the app.
- `app.json` is CRLF: zero bare LFs before and after any edit.
- Never start an EAS build; never push without Ahmed's go-ahead.

## Review Focus

1. **A city user at the end of a month** (the 28th–31st): the next 7 days must cross into the next month, not stop at two. → Task 1 test `crosses into next month`.
2. **Stored timings from before this change** (no `realDays` field): the widget must say "no times", never treat copied days as real. → Task 5 test `old stored timings count as no real days`.
3. **The widget added before the app is opened** (nothing stored): "Open Sakina…", never "Sakina Pro" to a Pro user. → Task 4 test `nothing stored draws no times`.
4. **A time zone with a DST change inside the week**: printed times are the local wall-clock times. → Task 2 test `formats in the device time zone across DST`.
5. **The clock-format switch while the widget is placed**: the next write prints 12-hour times. → Task 5 test `12-hour setting prints 3:22 PM`.

---

### Task 1: Real prayer days for the widget (city calendar + loader)

**Files:**
- Modify: `src/services/prayerTimesService.ts` (add `getCalendarByCity`, near `getTimingsByCity`)
- Modify: `src/services/schedulingTimings.ts` (add `loadWidgetTimings`)
- Test: `src/services/__tests__/prayerTimesService.test.ts` (new `describe('getCalendarByCity')`)
- Test: `src/services/__tests__/widgetTimings.test.ts` (new)

**Interfaces:**
- Produces: `export interface CalendarDay { date: string /* YYYY-MM-DD */; timings: PrayerTimings }`
- Produces: `PrayerTimesService.getCalendarByCity(city: string, country: string, year: number, month: number /* 1–12 */): Promise<CalendarDay[]>`
- Produces: `export interface WidgetTimings { weekly: PrayerTimings[]; realDays: number; located: boolean }` and `loadWidgetTimings(now?: Date): Promise<WidgetTimings>` in `schedulingTimings.ts`

- [ ] **Step 1: Write the failing calendar tests** (axios and AsyncStorage are already mocked in that file)

```ts
describe('getCalendarByCity', () => {
  const day = (dmy: string, fajr: string) => ({ date: { gregorian: { date: dmy } }, timings: { Fajr: `${fajr} (+04)`, Sunrise: '06:30 (+04)', Dhuhr: '12:06 (+04)', Asr: '15:08 (+04)', Maghrib: '17:28 (+04)', Isha: '18:58 (+04)' } });
  it('requests the calendar month with the same method and Asr school as the daily lookup', async () => {
    (axios.get as jest.Mock).mockResolvedValueOnce({ data: { code: 200, data: [day('27-11-2026', '05:17')] } });
    await service.getCalendarByCity('Dubai', 'UAE', 2026, 11);
    expect(axios.get).toHaveBeenCalledWith('https://api.aladhan.com/v1/calendarByCity/2026/11',
      expect.objectContaining({ params: expect.objectContaining({ city: 'Dubai', country: 'UAE', method: 8, school: 0 }) }));
  });
  it('returns dated days, YYYY-MM-DD', async () => {
    (axios.get as jest.Mock).mockResolvedValueOnce({ data: { code: 200, data: [day('27-11-2026', '05:17')] } });
    expect(await service.getCalendarByCity('Dubai', 'UAE', 2026, 11)).toEqual([{ date: '2026-11-27', timings: expect.objectContaining({ Fajr: '05:17 (+04)' }) }]);
  });
  it('serves a cached month without the network', async () => {
    (axios.get as jest.Mock).mockResolvedValueOnce({ data: { code: 200, data: [day('27-11-2026', '05:17')] } });
    await service.getCalendarByCity('Dubai', 'UAE', 2026, 11);
    await service.getCalendarByCity('Dubai', 'UAE', 2026, 11);
    expect(axios.get).toHaveBeenCalledTimes(1);
  });
  it('throws when the month cannot be fetched (no stale fallback)', async () => {
    (axios.get as jest.Mock).mockRejectedValue(new Error('offline'));
    await expect(service.getCalendarByCity('Dubai', 'UAE', 2026, 11)).rejects.toThrow();
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx jest prayerTimesService --coverage=false -t getCalendarByCity`
Expected: FAIL, `getCalendarByCity is not a function`.

- [ ] **Step 3: Implement `getCalendarByCity`**

URL `https://api.aladhan.com/v1/calendarByCity/${year}/${month}`, params `{ city, country, method, school }` resolved exactly as `getTimingsByCity` does (`getCalculationMethodForCountry(country)`, and `school` 1 when `resolveAsrMadhab()` is `'hanafi'`, else 0), `timeout: 5_000`, through `withRetry`. Cache key `@prayer_calendar_${safeCity}_${safeCountry}_m${method}_s${school}_${year}-${MM}` (same `safe*` normalisation; the `@prayer_calendar_` prefix keeps it out of `pruneStaleTimingCaches`). On success also remove `@prayer_calendar_` keys for earlier months of the same city/method/school. No cross-day fallback: a failure throws.

- [ ] **Step 4: Run it to verify it passes**

Run: `npx jest prayerTimesService --coverage=false`
Expected: PASS (all, old and new).

- [ ] **Step 5: Write the failing loader tests** in `widgetTimings.test.ts` (mock `../locationStorage` `getUserLocation`, and `../prayerTimesService` default export `getInstance()` returning `{ getCalendarByCity, getTimingsByCity, getWeeklyLocalTimings }` jest fns)

Tests (names and assertions):
- `no saved location is not located` → `getUserLocation` resolves null; result `located: false`, `realDays: 0`, `weekly` = Dubai's `getTimingsByCity` day ×7 (so "Your path" keeps working as today).
- `GPS users have seven real days` → location with `latitude/longitude`; `realDays: 7`, `located: true`, `getCalendarByCity` not called.
- `city users get real days from the calendar` → now `2026-11-20`; calendar Nov has days 1–30; result `realDays: 7`, `weekly[0]` = the 20th's timings, `weekly[6]` = the 26th's; `getCalendarByCity` called once with `(…, 2026, 11)`.
- `crosses into next month` → now `2026-11-29`; Nov returns 1–30, Dec returns 1–31; `getCalendarByCity` called with 11 and 12; `realDays: 7`; `weekly[2]` = Dec 1st's.
- `a month that cannot be fetched counts only the real days found` → now `2026-11-29`; Nov ok, Dec rejects; `realDays: 2`; `weekly.length === 7` (padded for "Your path").
- `no calendar at all falls back for Your path only` → both reject; `realDays: 0`; `weekly` from `getTimingsByCity` ×7.

- [ ] **Step 6: Run it to verify it fails**

Run: `npx jest widgetTimings --coverage=false`
Expected: FAIL, `loadWidgetTimings is not a function`.

- [ ] **Step 7: Implement `loadWidgetTimings(now = new Date())`**

Real days are the consecutive calendar days starting at `now`'s local date, at most 7; fetch the next month only when fewer than 7 days of the current month remain (counting today). Pad `weekly` to 7 with `toWeeklyTimings` for "Your path"; `realDays` counts only the dated days.

- [ ] **Step 8: Run the tests**

Run: `npx jest widgetTimings prayerTimesService --coverage=false`
Expected: PASS.

- [ ] **Step 9: Commit**

```bash
git add src/services/prayerTimesService.ts src/services/schedulingTimings.ts src/services/__tests__/prayerTimesService.test.ts src/services/__tests__/widgetTimings.test.ts
git commit -m "feat(prayer-widget): real prayer days for city users from the calendar"
```

---

### Task 2: The prayer widget's timeline (pure)

**Files:**
- Create: `src/services/widget/prayerTimeline.ts`
- Test: `src/services/widget/__tests__/prayerTimeline.test.ts`

**Interfaces:**
- Consumes: `ScheduledPrayer`, `Salah` from `supabase/functions/_shared/liveActivityPlan`; `buildSchedule` (tests only); `formatPrayerTime` from `prayerTimesService`.
- Produces:
  - `PRAYER_COPY = { lockedKicker: 'Sakina Pro', lockedText: 'Prayer times on your Home Screen.', noTimes: 'Open Sakina to update prayer times.', noLocation: 'Set your location in Sakina.' } as const`
  - `PRAYER_URLS = { prayer: 'sakina://prayer-times', pro: 'sakina://pro' } as const`
  - `type PrayerWidgetState = { kind: 'prayer'; name: Salah; time: string; asrShadow: 1 | 2; url: string } | { kind: 'locked'; kicker: string; text: string; url: string } | { kind: 'noTimes'; text: string } | { kind: 'noLocation'; text: string }`
  - `interface PrayerSnapshot { version: 1; entries: { at: number; state: PrayerWidgetState }[] }`
  - `buildPrayerSnapshot(input: { schedule: ScheduledPrayer[]; nowSec: number; timeFormat: '12h' | '24h'; asrShadow: 1 | 2; located: boolean; timeZone: string }): PrayerSnapshot`
  - `lockedPrayerSnapshot(): PrayerSnapshot` (one entry at `0`)
  - `prayerEntryAt(snapshot: PrayerSnapshot | null, nowSec: number): PrayerWidgetState` (null, wrong version or no entry in force → no-times state)

- [ ] **Step 1: Write the failing tests.** Build schedules with `buildSchedule(weekly, firstDay, 'Asia/Dubai')` from timings `{ Fajr: '05:01', Sunrise: '06:20', Dhuhr: '12:08', Asr: '15:22', Maghrib: '17:44', Isha: '19:01' }`.

- `first entry starts now and shows the first prayer after now` → nowSec = 13:40 on day 1; `entries[0]` = `{ at: nowSec, state: { kind: 'prayer', name: 'Asr', time: '15:22', asrShadow: 1, url: 'sakina://prayer-times' } }`.
- `each prayer starts the next one` → entry with `at` = Asr's instant shows `Maghrib`.
- `the last stored prayer starts no times` → last entry's state `{ kind: 'noTimes', text: 'Open Sakina to update prayer times.' }`.
- `12-hour times` → `timeFormat: '12h'` gives `'3:22 PM'` for Asr and `'12:08 PM'` for Dhuhr.
- `formats in the device time zone across DST` → `timeZone: 'America/New_York'`, weekly over 2026-11-01 (DST ends): each printed time equals that day's `HH:MM` wall clock.
- `not located is only the location line` → `located: false` → exactly `[{ at: 0, state: { kind: 'noLocation', text: 'Set your location in Sakina.' } }]`.
- `no prayers ahead is no times` → empty schedule, or all `at <= nowSec` → one `noTimes` entry at `nowSec`.
- `prayerEntryAt picks the entry in force` → before first entry, and on `null` → `noTimes`; between entries → the earlier one.
- `stores no place` → `JSON.stringify(snapshot)` contains none of `lat`, `lon`, `city`, `country`.

- [ ] **Step 2: Run** `npx jest prayerTimeline --coverage=false` — Expected: FAIL, module not found.
- [ ] **Step 3: Implement** `prayerTimeline.ts`. Times: wall-clock `HH:MM` of `at` in `timeZone` via `Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: '2-digit', minute: '2-digit' })`, then `formatPrayerTime(hhmm, timeFormat)`.
- [ ] **Step 4: Run** `npx jest prayerTimeline --coverage=false` — Expected: PASS.
- [ ] **Step 5: Commit** `git add src/services/widget/prayerTimeline.ts src/services/widget/__tests__/prayerTimeline.test.ts` · `git commit -m "feat(prayer-widget): the next-prayer timeline"`

---

### Task 3: The drawing (scene, fit, widget)

**Files:**
- Create: `src/widget-android/minaret.ts`, `src/widget-android/prayerFit.ts`, `src/widget-android/SakinaPrayerWidget.tsx`
- Test: `src/widget-android/__tests__/minaret.test.ts`, `src/widget-android/__tests__/SakinaPrayerWidget.test.tsx`

**Interfaces:**
- Consumes: `PrayerWidgetState` (Task 2); `WidgetBox`, `FIT`, `linesNeeded` from `fit.ts`.
- Produces:
  - `minaretSvg(state: PrayerWidgetState, box: WidgetBox): string`
  - `type PrayerTextPlan = { kind: 'prayer'; nameSize: number; timeSize: number; stacked: boolean } | { kind: 'message'; kicker: string | null; text: string; size: number }` and `planPrayerText(state: PrayerWidgetState, box: WidgetBox): PrayerTextPlan`
  - `SakinaPrayerWidget({ state, box }: { state: PrayerWidgetState; box: WidgetBox })`

**Values (from the mockup and spec):** horizon `round(h × 0.733)` for a prayer, `round(h × 0.8)` for a message; minaret centre `round(w × 0.61)`, or `0.8` when `w < 140`; `k = min(w/164, h/180)`; minaret unit `u = k × (message ? 0.62 : 1)`, height `62u`; noon shadow `0.25 × height`; Asr shadow `(0.25 + asrShadow) × height`, with an end tick only when it ends at `x ≥ 2`, else drawn to `x = 0` with no tick; Maghrib's rule a left-to-right gold fade from `0` to the minaret; Fajr a band of first light on the left 58% of the horizon; message states use the Isha sky and leave the minaret out when `w < 140`; skies as in the mockup's `skies` table; stars as its `STARFIELD`, scaled to the box. Text sizes: name/time `21/17` when `w ≥ 140`, else `15/13`; one line when `estW(name) + 8 + estW(time) ≤ w − 28` (estW = chars × `FIT.latinCharWidth` × size), else stacked; stacked and still too wide → both `−2`. Message size: first of `15, 13, 12` whose `linesNeeded(text, s, w − 28, FIT.latinCharWidth) × s × 1.4 + (kicker ? 16 : 0) ≤ horizon − 22`, else `12`.

- [ ] **Step 1: Write the failing `minaret.test.ts`**
  - `never glows` → for every state at 164×180 and 110×110: output contains no `radialGradient`, `filter`, `blur`.
  - `standard Asr ends in a tick; Hanafi runs off the edge` → at 164×180, standard Asr output contains the tick `<line` whose `x1 === x2` near the horizon; Hanafi's shadow line has `x2="0"` and no tick.
  - `no sun before Fajr or Isha` → Fajr/Isha outputs contain no gold `circle` with `r` of the sun.
  - `messages leave the minaret out below 140 dp` → `noLocation` at 110×110 contains no minaret path; at 164×180 it does.
  - `no NaN` → no output contains `NaN` or `undefined`.
- [ ] **Step 2: Write the failing `SakinaPrayerWidget.test.tsx`** (reuse the walker and the real `buildWidgetTree` from `SakinaPathWidget.test.tsx`)
  - `every state converts` through `buildWidgetTree` without throwing.
  - `no text can be cut` → no `maxLines`/`truncate`/`adjustsFontSizeToFit`; every text `allowFontScaling === false`.
  - `taps` → prayer `OPEN_URI sakina://prayer-times`; locked `OPEN_URI sakina://pro`; noTimes and noLocation `OPEN_APP`.
  - `screen reader` → labels `Asr, 15:22.` · `Sakina Pro. Prayer times on your Home Screen.` · `Open Sakina to update prayer times.` · `Set your location in Sakina.`
  - `every prayer and time fits every size` → names × times `['05:01','12:08','15:22','17:44','19:01','23:59','12:08 PM','10:58 PM','5:44 PM']` × boxes `110×110, 128×150, 128×180, 164×150, 164×180`: one-line width ≤ `w − 28`; stacked: each line ≤ `w − 28` and `nameSize × 1.15 + timeSize × 1.25 ≤ h − 28`.
  - `every message fits every size` → each message state × the same boxes: the chosen `size` satisfies the message rule above.
- [ ] **Step 3: Run** `npx jest minaret SakinaPrayerWidget --coverage=false` — Expected: FAIL, modules not found.
- [ ] **Step 4: Implement** the three files. Port the mockup's `minaret()` art to `minaretSvg` (no text in the SVG; words are `TextWidget`s); layout mirrors `SakinaPathWidget.tsx`: root `OverlapWidget` (`borderRadius: 24`, `width/height: 'match_parent'`), `SvgWidget` of the box size, then a column with `padding: FIT.inset` holding a plain element array (no fragments, no null components). Fonts `NotoSerif-Regular` (name, message), `NotoSerif-Italic` (kicker), time in gold.
- [ ] **Step 5: Run** `npx jest minaret SakinaPrayerWidget --coverage=false` — Expected: PASS.
- [ ] **Step 6: Negative control** — temporarily change the `w ≥ 140` name/time pair in `prayerFit.ts` from `21/17` to `30/26` and run `npx jest SakinaPrayerWidget --coverage=false` (the session's `mutate.mjs` does this and restores the file) — Expected: `every prayer and time fits every size` fails; restored, it passes.
- [ ] **Step 7: Commit** `git add src/widget-android/minaret.ts src/widget-android/prayerFit.ts src/widget-android/SakinaPrayerWidget.tsx src/widget-android/__tests__/minaret.test.ts src/widget-android/__tests__/SakinaPrayerWidget.test.tsx` · `git commit -m "feat(prayer-widget): the minaret scene and its words"`

---

### Task 4: Android plumbing (names, task handler, redraw, sink)

**Files:**
- Modify: `src/widget-android/constants.ts`, `src/widget-android/taskHandler.tsx`, `src/widget-android/redraw.tsx`, `src/services/widget/widgetSink.ts`
- Test: `src/widget-android/__tests__/taskHandler.test.tsx`, `src/services/widget/__tests__/widgetSink.test.ts`, `src/widget-android/__tests__/nativeGate.test.ts`

**Interfaces:**
- Consumes: Task 2 (`prayerEntryAt`, `lockedPrayerSnapshot`, `PrayerSnapshot`, `PRAYER_COPY`), Task 3 (`SakinaPrayerWidget`).
- Produces:
  - `ANDROID_PRAYER_WIDGET_NAME = 'SakinaPrayer'`, `PRAYER_WIDGET_SNAPSHOT_KEY = '@widget_prayer_snapshot'` (constants.ts)
  - `readPrayerSnapshot(): Promise<PrayerSnapshot | null>` (taskHandler.tsx; AsyncStorage only)
  - `redrawAndroidWidget(name?: string): Promise<void>` and `placedAndroidWidgets(name?: string): Promise<WidgetInfo[]>` (default `ANDROID_WIDGET_NAME`)
  - `writePrayerSnapshot(json: string): Promise<void>`, `hasPlacedPrayerWidget(): Promise<boolean>` (widgetSink.ts); `clearSnapshot()` now also stores `lockedPrayerSnapshot()` under `PRAYER_WIDGET_SNAPSHOT_KEY` on Android and redraws `SakinaPrayer`.

- [ ] **Step 1: Failing tests**
  - taskHandler: `draws the prayer widget for SakinaPrayer` → `props.widgetInfo.widgetName = 'SakinaPrayer'`, stored prayer snapshot → rendered element type is `SakinaPrayerWidget` with the entry in force; `draws Your path for SakinaPath` unchanged; `nothing stored draws no times` → prayer widget with nothing stored renders state `{ kind: 'noTimes', … }`; the handler still touches no DB/Supabase/RevenueCat/WidgetService (existing exploding mocks).
  - widgetSink: iOS → `hasPlacedPrayerWidget()` is `false`, `writePrayerSnapshot` writes nothing; Android → stores under `@widget_prayer_snapshot` and redraws with name `SakinaPrayer`; `clearSnapshot` stores the locked state under both keys.
  - nativeGate: on an app built without the widget, `hasPlacedPrayerWidget()` resolves `false` and `writePrayerSnapshot` resolves.
- [ ] **Step 2: Run** `npx jest taskHandler widgetSink nativeGate --coverage=false` — Expected: FAIL on the new tests only.
- [ ] **Step 3: Implement.** The handler dispatches on `props.widgetInfo.widgetName`. Keep every library load in the sink behind `hasAndroidWidgetModule()` and the lazy `require`.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** · `git add src/widget-android/constants.ts src/widget-android/taskHandler.tsx src/widget-android/redraw.tsx src/services/widget/widgetSink.ts src/widget-android/__tests__/taskHandler.test.tsx src/services/widget/__tests__/widgetSink.test.ts src/widget-android/__tests__/nativeGate.test.ts` · `git commit -m "feat(prayer-widget): draw, redraw and store the prayer widget on Android"`

---

### Task 5: WidgetService writes it; both writers and the settings feed it

**Files:**
- Modify: `src/services/widget/widgetService.ts`, `src/hooks/useHomeData.ts:177`, `src/services/notificationTopUpTask.ts:74`, `src/screens/SettingsScreen.tsx` (`handleToggleHanafiAsr`), `src/context/AppContext.tsx` (`setTimeFormat`), `src/components/LocationCompass.tsx` (`completeLocation`, after `saveUserLocation`)
- Test: `src/services/widget/__tests__/widgetService.test.ts`, `src/services/widget/__tests__/widgetWiring.test.ts`, `src/services/__tests__/notificationTopUpTask.test.ts`

**Interfaces:**
- Consumes: Task 1 (`loadWidgetTimings`, `WidgetTimings`), Task 2 (`buildPrayerSnapshot`, `lockedPrayerSnapshot`), Task 4 (`writePrayerSnapshot`, `hasPlacedPrayerWidget`), `readTimeFormat`, `PreferencesService.getInstance().getPreferences().asrMadhab`, `buildSchedule`.
- Produces:
  - `setTimings(weekly: PrayerTimings[], meta: { realDays: number; located: boolean }): Promise<void>` (stored in `@widget_timings` as `{ firstDay, weekly, realDays, located }`)
  - `refreshTimings(): Promise<void>` — queued; `loadWidgetTimings()` then store and write; if the loader throws, log, keep what is stored, and still write.

- [ ] **Step 1: Failing tests** in `widgetService.test.ts` (extend the `../widgetSink` mock with `writePrayerSnapshot`, `hasPlacedPrayerWidget`; mock `../../schedulingTimings` `loadWidgetTimings` and `readTimeFormat`; mock `../../preferencesService`):
  - `prayer widget only: writes the prayer timeline, not Your path` (and the reverse; and both).
  - `not Pro or forgotten: the prayer widget is locked` → `writePrayerSnapshot(JSON.stringify(lockedPrayerSnapshot()))`.
  - `old stored timings count as no real days` → stored `{ firstDay, weekly }` with no `realDays` → the written prayer timeline's state now is `noTimes`.
  - `not located: the location line` → `located: false` → `noLocation`.
  - `Hanafi setting draws the longer shadow` → `asrMadhab: 'hanafi'` → prayer states carry `asrShadow: 2`.
  - `12-hour setting prints 3:22 PM` → `readTimeFormat` resolves `'12h'`.
  - `refreshTimings stores what the loader returns`; `a failing loader keeps the stored days and still writes`.
  - `nothing is written on iPhone for the prayer widget` → `hasPlacedPrayerWidget` false → `writePrayerSnapshot` never called.
- [ ] **Step 2: Failing wiring tests** — `widgetWiring.test.ts`: `useHomeData.ts` and `notificationTopUpTask.ts` contain `WidgetService.getInstance().refreshTimings()`; `SettingsScreen.tsx` calls it after `setAsrMadhab`; `LocationCompass.tsx` calls it after `saveUserLocation`; `AppContext.tsx` calls `WidgetService.getInstance().refresh()` after the time-format `setItem` resolves. `notificationTopUpTask.test.ts`: `refreshTimings` replaces `setTimings` in its two expectations.
- [ ] **Step 3: Run** `npx jest widgetService widgetWiring notificationTopUpTask --coverage=false` — Expected: FAIL on the new tests.
- [ ] **Step 4: Implement.** `write()` asks both `hasPlacedWidget()` and `hasPlacedPrayerWidget()`; returns when neither; keeps the subscription-loaded wait; the locked branch writes each placed widget's locked state; otherwise "Your path" exactly as today when placed, and the prayer timeline when placed, from `buildSchedule(weekly.slice(0, realDays ?? 0), firstDay, timeZone)`.
- [ ] **Step 5: Run** the same command — Expected: PASS. Then `npx tsc --noEmit -p tsconfig.json` — Expected: no errors.
- [ ] **Step 6: Commit** · `git add src/services/widget/widgetService.ts src/hooks/useHomeData.ts src/services/notificationTopUpTask.ts src/screens/SettingsScreen.tsx src/context/AppContext.tsx src/components/LocationCompass.tsx src/services/widget/__tests__/widgetService.test.ts src/services/widget/__tests__/widgetWiring.test.ts src/services/__tests__/notificationTopUpTask.test.ts` · `git commit -m "feat(prayer-widget): keep the prayer widget current from the app"`

---

### Task 6: Declare it, its preview, and the data note

**Files:**
- Modify: `app.json` (CRLF), `src/widget-android/__tests__/pluginConfig.test.ts`, `src/widget-android/__tests__/assets.test.ts`, `CLAUDE.md` (Account Deletion section, the Home Screen widget bullet)
- Create: `scripts/build-android-prayer-widget-preview.mjs`, `assets/widget/prayer-preview.png`

- [ ] **Step 1: Failing tests** — pluginConfig: `widgets` has exactly two entries; the second is `{ name: 'SakinaPrayer', label: 'Sakina prayer', description: 'The next prayer and its time.', minWidth: '110dp', minHeight: '110dp', targetCellWidth: 2, targetCellHeight: 2, resizeMode: 'none', widgetCategory: 'home_screen|not_keyguard', updatePeriodMillis: 1800000, previewImage: './assets/widget/prayer-preview.png' }`. assets: `prayer-preview.png` is a PNG, 510 × 510.
- [ ] **Step 2: Run** `npx jest pluginConfig assets --coverage=false` — Expected: FAIL.
- [ ] **Step 3: Implement.** Add the entry to `app.json` and re-assert zero bare LFs (`node scratchpad/to-crlf.mjs app.json`). The preview script draws the Dhuhr scene with "Dhuhr  12:08" at 170 dp × 3 with sharp, duplicating the scene geometry with a header comment naming `src/widget-android/minaret.ts` as the source (as the existing preview script does for the mandala). Run it once and commit the PNG. CLAUDE.md: add `@widget_prayer_snapshot` to the widget's local state, and that `WidgetService.forget()` overwrites it with the locked state.
- [ ] **Step 4: Run** `npx jest pluginConfig assets --coverage=false` — Expected: PASS. **Look at** `assets/widget/prayer-preview.png`.
- [ ] **Step 5: Commit** `git add app.json scripts/build-android-prayer-widget-preview.mjs assets/widget/prayer-preview.png src/widget-android/__tests__/pluginConfig.test.ts src/widget-android/__tests__/assets.test.ts CLAUDE.md` · `git commit -m "feat(prayer-widget): declare the widget and its picker preview"`

---

### Task 7: Whole-suite check and Ahmed's phone checks

- [ ] **Step 1:** `npx tsc --noEmit -p tsconfig.json` — Expected: no errors.
- [ ] **Step 2:** `npx jest --coverage=false` — Expected: all pass except failures already present before this plan (record them; SupportSakinaScreen needs the externally deleted `assets/icon.png`).
- [ ] **Step 3:** `node scripts/verify-render-hazards.mjs` and `RH_INJECT=1 node scripts/verify-render-hazards.mjs` — Expected: both exit 0.
- [ ] **Step 4:** Ahmed's phone checks (the spec's "Phone checks" list) need an Android build, which is started only when Ahmed asks.
