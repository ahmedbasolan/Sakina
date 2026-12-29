# Prayer Time Accuracy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One on-device prayer time calculation for every location, fitted per country, that the user can adjust.

**Architecture:** A pure module in `src/services/prayer/` turns (date, coordinates, method, madhab, adjustments) into six instants. `PrayerTimesService` keeps its public shapes and calls it; manual cities get coordinates and a time zone from `cityData.ts`. Aladhan stays only for the Hijri date.

**Tech Stack:** Expo / React Native, `adhan` 4.4.4, Jest, `expo-sqlite`.

**Spec:** `docs/superpowers/specs/2026-12-29-prayer-time-accuracy-design.md`

## Global Constraints

- Release before 8 February 2027 (1 Ramadan 1448).
- No new npm dependencies.
- Fitted formulas copied from github.com/ahmedabdelhadyit-bit/official-prayer-methods keep its MIT notice.
- GeoNames data is CC BY 4.0 and credited in the app's Sources & Attribution.
- Minute adjustments: whole numbers, -30 to +30, default 0.
- Method default `'auto'`. Asr default stays `'standard'`.
- StyleSheet + `DesignSystem.ts` tokens only; 44 pt touch targets; no circle containers round icons.
- CLAUDE.md "Account Deletion & Local Data Ownership" applies: widget and Live Activity state rules are unchanged.
- Commits end with `Co-Authored-By: Weave Router <router@weaveos.com>`.

## Review Focus

1. An old saved manual location with different casing matches; one that is not in the list asks the user to pick again, never shows another city's times (Task 1, 5).
2. A manual city whose date differs from the phone's gets the city's date (Task 5).
3. Oslo in June returns six valid times (Task 2).
4. An adjustment that crosses midnight formats as `00:xx` (Task 2).
5. London on 28 March 2027 (clock change) shows local summer time (Task 5).

## Downloads this plan needs

- `cities15000.zip` from download.geonames.org (a few MB, estimate), into the session scratchpad.
- Three small fixture text files from the MIT repo above, into `src/services/prayer/__tests__/fixtures/`.

---

### Task 1: City coordinates

**Files:** Create `scripts/build-city-coords.mjs`. Modify `src/data/cityData.ts`. Test `src/data/__tests__/cityData.test.ts`.

**Produces:** `interface City { city: string; country: string; lat: number; lon: number; timeZone: string }`; `findCity(city: string, country: string): City | undefined` (case- and space-insensitive).

- [ ] Write tests: `every city has coordinates and a time zone` (331 entries, `|lat|<=90`, `|lon|<=180`, `Intl.DateTimeFormat(undefined,{timeZone})` does not throw); `findCity ignores case` (`findCity('sarajevo','Bosnia And Herzegovina')` defined); `unknown city is undefined`; spot values: Dubai within 0.3° of 25.20/55.27 with `Asia/Dubai`, London `Europe/London`.
- [ ] Run `npx jest cityData`: FAIL.
- [ ] Script: takes the path of the unzipped `cities15000.txt`, matches each entry by name or alternate name plus ISO country, picks the highest population, and fails listing every unmatched or ambiguous entry. Hand overrides live in a map in the script. It rewrites `cityData.ts`.
- [ ] Read the diff for the 8 popular cities and every override.
- [ ] Run `npx jest cityData`: PASS. Commit.

### Task 2: The calculation

**Files:** Create `src/services/prayer/methods.ts`, `src/services/prayer/computeTimes.ts`. Test `src/services/prayer/__tests__/computeTimes.test.ts` + `fixtures/`. Modify `src/types/index.ts`.

**Produces:**
```ts
type PrayerName = 'Fajr'|'Sunrise'|'Dhuhr'|'Asr'|'Maghrib'|'Isha';
type MethodId = 'uae'|'oman'|'morocco'|'jordan'|'tunisia'|'algeria'|'france'|'russia'|'mwl'|'umm_al_qura'|'gulf'|'kuwait'|'qatar'|'egypt'|'karachi'|'turkey'|'singapore'|'isna';
type MethodChoice = 'auto' | MethodId;
type Adjustments = Partial<Record<PrayerName, number>>;
methodForCountry(country: string): MethodId      // names and ISO-2, unknown -> 'mwl'
methodLabel(id: MethodId, country?: string): string
computePrayerDay(i: { day: {y:number;m:number;d:number}; lat: number; lon: number;
  method: MethodId; madhab: AsrMadhab; adjustments?: Adjustments }): Record<PrayerName, Date>
```

Values: the spec's table. `gulf` is adhan `Dubai()` (Bahrain, Yemen). Malaysia and Indonesia use `singapore` and keep the labels `JAKIM (Malaysia)` and `KEMENAG (Indonesia)`. All other labels stay as in today's `prayerTimesService.ts`; `uae` is `UAE Awqaf`, `oman` `Oman Awqaf`, `morocco` `Morocco Habous`.

- [ ] Copy the three fixtures. Write tests: `UAE within 1 minute of the Abu Dhabi table` (24.4539, 54.3773, every row of both GAIAE files), `Oman within 1 minute` (Muscat 23.5841, 58.4078, 2027-01-01 Fajr 05:28, Maghrib 17:36), `Morocco within 1 minute` (the town coordinates in the source repo's test); `country mapping` for every spec row plus `'AE'`, `'ma'`, `'Germany'->'mwl'`; `Jordan Maghrib is MWL-sunset + 5`; `Oslo 2027-06-21 has six valid ordered times`; `adjustments add minutes` (Isha +30 across midnight); `Hanafi changes only Asr`.
- [ ] Run `npx jest computeTimes`: FAIL.
- [ ] Implement. Port `MODELS`, `sunDeclination`, `asrAtNoonDeclination`, `roundMinute` for `uae`/`oman`/`morocco` (default elevation). Every parameter set gets `HighLatitudeRule.recommended(coords)` and `PolarCircleResolution.AqrabBalad`. Adjustments apply after rounding.
- [ ] Run: PASS. Commit.

### Task 3: Saudi Ramadan Isha

**Files:** Create `src/services/prayer/ramadan.ts`. Modify `computeTimes.ts`. Test `ramadan.test.ts`.

**Produces:** `isRamadan(day: {y,m,d}): boolean`.

- [ ] Tests: true 2027-02-08 and 2027-03-08, false 2027-02-07 and 2027-03-09; in Riyadh with `umm_al_qura`, `Isha - Maghrib` is 120 min on 2027-02-20 and 90 on 2027-01-20; `qatar` stays 90 on 2027-02-20.
- [ ] Run: FAIL.
- [ ] Ship `[start, endExclusive]` ISO pairs for 1448–1455 AH, each date fetched from `api.aladhan.com/v1/gToH`. Add +30 to Isha only for `umm_al_qura`.
- [ ] Run: PASS. Commit.

### Task 4: Stored choices

**Files:** Modify `src/types/index.ts`, `src/database/tables.ts`, `src/database/migrations.ts`, `src/services/preferencesService.ts`, `src/hooks/useGuidanceLogic.ts`. Test `src/services/__tests__/preferencesService.test.ts`.

**Produces:** `UserPreferences.calculationMethod: MethodChoice` and `.prayerAdjustments: Adjustments`; columns `calculationMethod TEXT NOT NULL DEFAULT 'auto'`, `prayerAdjustments TEXT NOT NULL DEFAULT '{}'`; `setCalculationMethod(m)`, `setPrayerAdjustment(name, minutes)`, `resetPrayerCalculation()`. When the migration adds the column to an existing database it sets AsyncStorage `@prayer_accuracy_notice` = `'pending'` (fresh installs never get it).

- [ ] Tests: bad JSON or an unknown method loads as `'auto'`/`{}`; minutes clamp to ±30 and round; reset clears both and leaves `asrMadhab`.
- [ ] Run: FAIL. Implement. Run `npx jest preferencesService` and `node scripts/verify-local-wipe.mjs`: PASS. Commit.

### Task 5: Switch the app to it

**Files:** Modify `src/services/prayerTimesService.ts`, `src/services/schedulingTimings.ts`. Tests `prayerTimesService.test.ts`, `widgetTimings.test.ts`.

**Consumes:** Tasks 1–4.

**Produces:** Unchanged signatures for `getTimingsByCity`, `getTimingsByCoordinates`, `getWeeklyLocalTimings`, `getCurrentPrayerContext`, so screens need no edits. New `getWeeklyCityTimings(city: string, country: string): PrayerTimings[]`. Removed: `getCalendarByCity`, the city HTTP calls and their caches.

- [ ] Tests: `GPS and picked city give identical times` (Dubai, same coordinates, TZ Asia/Dubai); `no axios call except gToH`; `manual city formats in its own time zone and uses its own date` (fake clock 2027-01-01T22:00Z, Jakarta → 2 January); `London 2027-03-28 is in summer time`; `unknown city rejects with "Unknown city"`; `preferences method and adjustments apply`; `loadWidgetTimings gives seven real days for a manual city`; `no saved location is still located:false, realDays 0`.
- [ ] Run: FAIL.
- [ ] Implement. City methods look up `findCity`, then compute. Method = preference, else `methodForCountry(country)`. `meta.method.name` is `methodLabel`. Delete the old `MethodConfig` table and tests of removed behaviour. An unknown city leaves `loadWidgetTimings` returning `located: false`.
- [ ] Run `npx jest` and `npx tsc --noEmit -p tsconfig.json`: PASS. Commit.

### Task 6: Prayer calculation screen

**Files:** Create `src/components/SettingsRows.tsx` (move `SettingRow`, `SectionHeader` and their styles out of `SettingsScreen.tsx`, no visual change), `src/screens/PrayerCalculationScreen.tsx`. Modify `SettingsScreen.tsx`, `PrayerTimesScreen.tsx`, `navigation/types.ts`, `MainNavigator.tsx`. Test `src/screens/__tests__/PrayerCalculationScreen.test.tsx`.

**Produces:** route `PrayerCalculation: undefined`.

UI checklist (from the Settings family):
- Header: same back chevron, serif `h1` title and hairline as `SettingsScreen`; safe-area insets.
- `ScrollView` of bordered `section` cards with `SectionHeader`: `METHOD`, `ADJUST MINUTES`.
- Rows are `SettingRow`; Method row's `value` is `Automatic (<label>)` or the label. Tapping it expands the method rows in place, a checkmark on the current one.
- `Hanafi Asr Timing` moves here; Settings gets one row `Prayer calculation` in its place.
- Minute rows: bare `remove`/`add` Ionicons with `hitSlop` 12, labels `Fajr earlier`/`Fajr later`; disabled at ±30 by opacity.
- Last row `Reset to automatic`.
- On Prayer Times, the method line becomes pressable with a `chevron-forward`, label `Change prayer calculation`, and the screen reloads on focus.

- [ ] Tests: shows `Automatic (UAE Awqaf)` for a UAE location; `+` calls `setPrayerAdjustment('Fajr', 1)`; `+` disabled at 30; picking a method and reset call the service; existing Settings and Prayer Times tests still pass.
- [ ] Run: FAIL. Implement. Run `npx jest` + `tsc`: PASS. Commit.

### Task 7: Apply changes, notice, credit

**Files:** Modify `notificationTopUpTask.ts`, `PrayerCalculationScreen.tsx`, `PrayerTimesScreen.tsx`, `SettingsScreen.tsx` (`handleSources`).

- [ ] Tests: any change on the screen calls `topUpScheduledNotifications()` once (it reschedules alerts and refreshes widgets and Live Activity); widgets refresh even when all reminders are off (call `WidgetService.refreshTimings()` when it returns false); notice shows when the flag is `'pending'`, and never after dismiss.
- [ ] Run: FAIL.
- [ ] Implement. Notice copy, exactly: `We improved prayer time accuracy. Compare with your local mosque and adjust if needed.` Credit line: `• City locations: GeoNames (CC BY 4.0)` and `• Prayer formulas: adhan, official-prayer-methods (MIT)`.
- [ ] Run: PASS. Commit.

### Task 8: Release check

- [ ] `npx jest`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, `node scripts/verify-render-hazards.mjs`: all pass.
- [ ] Ahmed compares Dubai and Abu Dhabi on three days with Dulook DXB and Awqaf.
- [ ] Ahmed checks alerts and widgets on Android and iPhone. No EAS build until Ahmed asks.
- [ ] Open the PR; Ahmed merges.
