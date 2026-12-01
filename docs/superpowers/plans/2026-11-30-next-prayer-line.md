# One "Next Prayer" Line on iPhone and Android — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Both phones show the same thin "next prayer" line, filling from the previous prayer to the next.

**Architecture:** Prayer rows in the Android timeline gain `from`/`at` epoch seconds. A pure `lineFill` works out the fill when the widget is drawn, and `SakinaPrayerWidget` draws a 30 × 3 dp track with a gold fill under the time. On iPhone, the "previous prayer unknown" branch becomes the same Apple `ProgressView` at zero.

**Tech Stack:** TypeScript, react-native-android-widget 0.26.0, Jest; SwiftUI (cannot be compiled here).

**Spec:** `docs/superpowers/specs/2026-11-30-next-prayer-line-design.md` (approved 2026-11-30).

## Global Constraints

- Bar: 30 × 3 dp, rounded ends (radius 1.5), track `rgba(245, 237, 227, 0.14)`, fill `#D4AF37`; 2 dp gap above it.
- Fill = clamp((now − from) ÷ (at − from), 0, 1); `from` null, missing, or not before `at` → 0.
- No bar on the locked, no-times or no-location states. The screen-reader label is unchanged.
- Snapshot stays version 1; no place data added.

## Review Focus

1. **Rows stored before this change** (no `from`/`at`): an empty bar, never a crash. → Task 1 `old rows draw an empty bar`.
2. **The first row after a write before the day's first prayer** (no previous prayer in the schedule): `from` null, so an empty bar. → Task 1 `the first prayer after the write has no previous before the schedule starts`.
3. **The smallest box, stacked "Maghrib / 10:58 PM"**: the bar still fits. → Task 2 `every prayer and time fits every size` with the bar's 5 dp.
4. **A redraw exactly at the prayer**: full, not over-full. → Task 1 `fill is clamped to 0–1`.
5. **The iPhone fallback**: the same `ProgressView`, not a `Capsule`. → Task 3 source check.

---

### Task 1: Prayer rows carry their times; `lineFill`

**Files:** `src/services/widget/prayerTimeline.ts`; tests `src/services/widget/__tests__/prayerTimeline.test.ts`, `src/services/widget/__tests__/widgetService.test.ts` (exact-object assertions become `toMatchObject`).

**Interfaces — produces:** the prayer state gains `from: number | null; at: number`. `lineFill(state: PrayerWidgetState, nowSec: number): number`.

- [ ] Tests:
  - `prayer rows carry the previous and next prayer` → at 13:40 the first row's state has `at` = Asr's instant and `from` = Dhuhr's; the row starting at Asr has `from` = Asr and `at` = Maghrib.
  - `the first prayer after the write has no previous before the schedule starts` → now = before day 1's Fajr gives `from: null`.
  - `lineFill`: 0 at `from`, 0.5 halfway, 1 at `at`; `fill is clamped to 0–1` (before `from` → 0, after `at` → 1); `from` null → 0; `old rows draw an empty bar` (a prayer state without `from`/`at` → 0); a message state → 0.
- [ ] Run `npx jest prayerTimeline --coverage=false` → FAIL. Implement. Run `npx jest prayerTimeline widgetService --coverage=false` → PASS. Commit.

### Task 2: Draw the bar on Android and fit it

**Files:** `src/widget-android/prayerFit.ts` (`LINE = { width: 30, height: 3, gap: 2 }`; stacked check adds `gap + height`), `src/widget-android/SakinaPrayerWidget.tsx` (prop `nowSec: number`), `src/widget-android/taskHandler.tsx`, `src/widget-android/redraw.tsx` (pass `nowSec`); tests `SakinaPrayerWidget.test.tsx`, `taskHandler.test.tsx`.

**Interfaces — consumes:** `lineFill` (Task 1).

- [ ] Tests (SakinaPrayerWidget):
  - `draws the next-prayer bar under the time` → a prayer state has a FlexWidget track `width 30, height 3, borderRadius 1.5, backgroundColor 'rgba(245, 237, 227, 0.14)'`, holding a gold fill of width `Math.round(30 * fill)`; at fill 0 there's no fill child.
  - `no bar on messages` → locked, noTimes and noLocation have no 30 × 3 track.
  - Fit: stacked `nameSize × 1.15 + timeSize × 1.25 + 5 ≤ h − 28` for every name × time × box.
  - Every state still converts with `buildWidgetTree`.
  - taskHandler: `passes the time it draws at` → the rendered element's `nowSec` equals the faked now.
- [ ] Run → FAIL. Implement (one line: the time and the bar in a right-aligned column; stacked: the bar under the time, left-aligned). Run `npx jest SakinaPrayerWidget taskHandler minaret --coverage=false` → PASS; `npx tsc --noEmit -p tsconfig.json` clean. Commit.

### Task 3: The iPhone fallback is the same Apple bar

**Files:** `targets/live-activity/SakinaLiveActivity.swift` (`NextPrayerLine` else-branch → `ProgressView(value: 0)`, `.progressViewStyle(.linear)`, `.tint(Palette.gold)`; update its comment); test `src/services/liveActivity/__tests__/nextPrayerLine.test.ts` (new, a source check).

- [ ] Test `the line is always Apple's bar` → `NextPrayerLine`'s body contains `ProgressView(value: 0` and no `Capsule()`. Run → FAIL. Edit. Run → PASS. Commit.

### Task 4: Whole suite, review

- [ ] `npx tsc --noEmit -p tsconfig.json`; `npx jest --coverage=false` (only the 3 known `assets/icon.png` failures); a fresh reviewer over the range.
