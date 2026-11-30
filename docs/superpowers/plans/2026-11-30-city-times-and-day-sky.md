# Real City Times for the Card and Notifications, and a Day Sky — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The prayer card and prayer notifications use the same real week of times as the widgets, and the prayer widget's Dhuhr and Asr skies read as daytime.

**Architecture:** `loadSchedulingTimings()` becomes a thin wrapper over `loadWidgetTimings()` (real calendar days for city users, padded to 7), so its callers (background top-up, prayer-card switch) follow automatically. Home stops building its own copied week for the card and notifications and calls the same loader, falling back to the day it already fetched. The skies are two entries in `SKIES`.

**Tech Stack:** Expo SDK 54 / RN 0.81, TypeScript, Jest, sharp (preview script).

**Spec:** `docs/superpowers/specs/2026-11-30-city-times-and-day-sky-design.md` (approved by Ahmed 2026-11-30).

## Global Constraints

- GPS users unchanged (7 computed days); no saved location still means Dubai for the card and notifications.
- Fewer than 7 real days → filled with the last real day (no notification lost).
- The times Home shows on screen are unchanged.
- Dhuhr sky `#3a76ad` → `#9cc4e2`; Asr sky `#3c6c98` → `#8fb0c8` at 0.65 → `#e0c393`. Fajr, Maghrib, Isha unchanged.
- No EAS build and no push without Ahmed's word. CRLF files keep zero bare LFs.

## Review Focus

1. **The background top-up for a Hanafi city user**: the card and notifications get Hanafi Asr times (preferences loaded by `loadWidgetTimings`). → Task 1 test `top-up schedules the real calendar days`.
2. **Home offline with nothing cached**: notifications are still scheduled from the day Home fetched. → Task 1 wiring test `Home falls back to the day it fetched`.
3. **A city user at month end**: the card's week crosses into next month (covered by `loadWidgetTimings`' own tests; Task 1 asserts `loadSchedulingTimings` returns that week unchanged).
4. **The no-location user**: the card and notifications still get Dubai's day, not nothing. → Task 1 test `no saved location keeps Dubai`.
5. **The preview picture** matches the new Dhuhr sky. → Task 2 checks the script's stops equal `minaret.ts`'.

---

### Task 1: One real week for the card and notifications

**Files:**
- Modify: `src/services/schedulingTimings.ts` (`loadSchedulingTimings`), `src/hooks/useHomeData.ts` (the `schedulingTimings` block, ~lines 150–176)
- Test: `src/services/__tests__/widgetTimings.test.ts` (new `describe('loadSchedulingTimings')`), `src/services/widget/__tests__/widgetWiring.test.ts`, `src/services/__tests__/notificationTopUpTask.test.ts`

**Interfaces:**
- Produces: `loadSchedulingTimings(): Promise<PrayerTimings[]>` (always 7 days, = `loadWidgetTimings().weekly`)

- [ ] **Step 1: Failing tests**
  - `loadSchedulingTimings` · `city users get the real calendar week` → city location, Nov calendar 1–30, now 2026-11-20 → result equals `loadWidgetTimings`' weekly (`[0]` = 20th, `[6]` = 26th).
  - `loadSchedulingTimings` · `no saved location keeps Dubai` → result = Dubai day ×7.
  - widgetWiring: `useHomeData.ts` contains `await loadSchedulingTimings()`, no longer contains `: data.timings;` as the scheduling source, and contains a `catch` falling back to `data.timings` (name: `Home falls back to the day it fetched`).
  - notificationTopUpTask: `top-up schedules the real calendar days` → city user; the week passed to `schedulePrayerNotifications` and `LiveActivityService.sync` has distinct day 1 and day 2 timings from the calendar mock.
- [ ] **Step 2: Run** `npx jest widgetTimings widgetWiring notificationTopUpTask --coverage=false` — Expected: FAIL on the new tests.
- [ ] **Step 3: Implement.** `loadSchedulingTimings` returns `(await loadWidgetTimings()).weekly`; update its header comment. In `useHomeData`, `schedulingTimings` = `await loadSchedulingTimings()` inside try/catch, falling back to `getWeeklyLocalTimings` for GPS or `data.timings` for city; keep `toWeeklyTimings` for the card call.
- [ ] **Step 4: Run** the same command, then `npx tsc --noEmit -p tsconfig.json` — Expected: PASS, no errors.
- [ ] **Step 5: Commit** `git add src/services/schedulingTimings.ts src/hooks/useHomeData.ts src/services/__tests__/widgetTimings.test.ts src/services/widget/__tests__/widgetWiring.test.ts src/services/__tests__/notificationTopUpTask.test.ts` · `git commit -m "fix(prayer-times): real calendar days for the prayer card and notifications"`

### Task 2: Bright day sky for Dhuhr and Asr

**Files:**
- Modify: `src/widget-android/minaret.ts` (`SKIES`), `scripts/build-android-prayer-widget-preview.mjs` (sky stops), `assets/widget/prayer-preview.png` (re-run), `docs/superpowers/previews/live-activity/prayer-widget.html` (`skies` table), `docs/superpowers/specs/2026-11-27-android-prayer-widget-design.md` (note the 2026-11-30 sky)
- Test: `src/widget-android/__tests__/minaret.test.ts`

- [ ] **Step 1: Failing tests** in `minaret.test.ts`:
  - `Dhuhr and Asr are daytime skies` → Dhuhr output contains `stop-color="#3a76ad"` and `stop-color="#9cc4e2"`; Asr contains `#3c6c98`, `#8fb0c8`, `#e0c393`; Isha still contains `#03070d`.
  - `the picker preview uses the widget's Dhuhr sky` → the preview script's source contains `#3a76ad` and `#9cc4e2`.
- [ ] **Step 2: Run** `npx jest minaret --coverage=false` — Expected: FAIL on those two.
- [ ] **Step 3: Implement** the stops; re-run `node scripts/build-android-prayer-widget-preview.mjs`; **look at** the PNG.
- [ ] **Step 4: Run** `npx jest minaret SakinaPrayerWidget assets --coverage=false` — Expected: PASS.
- [ ] **Step 5: Commit** the five files and the test · `git commit -m "feat(prayer-widget): a daytime sky for Dhuhr and Asr"`

### Task 3: Whole-suite check

- [ ] `npx tsc --noEmit -p tsconfig.json`; `npx jest --coverage=false` (only the 3 known `assets/icon.png` failures); then one fresh reviewer over the range.
