# Android "Lantern row" Widget Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Sakina's two Android widgets ("Your path", "Sakina prayer") with one resizable widget that shows the next prayer, a lantern row and feature buttons.

**Architecture:** One new `SakinaWidget` draws two stored timelines: the prayer timeline (`@widget_prayer_snapshot`, name/time/locked states) and the "Your path" timeline (`@widget_snapshot`), which now also carries each entry's button set and the day's verse. A pure planner (`widgetLayout.ts`) picks sizes and what to drop for the box; the component only renders the plan. The old widgets' files are deleted once the new one is wired; `SakinaPath` stays in `app.json` as an alias that draws the same widget.

**Tech Stack:** React Native / Expo, TypeScript, `react-native-android-widget` 0.26.0 (draws a picture; no ticking), Jest.

**Spec:** `docs/superpowers/specs/2026-12-16-android-widget-redesign-design.md` (mockup: `docs/superpowers/previews/android-widget/lantern-row.html`). Read it first; the older `2026-11-27-android-*.md` specs are superseded.

## Global Constraints

- Branch off `main`: `git switch -c feat/android-lantern-widget`. Commit messages end with `Co-Authored-By: Weave Router <router@weaveos.com>`.
- No countdown or time-left text anywhere, including screen-reader labels. No "Next prayer" label.
- Never cut or shorten text: no `maxLines`, `truncate` or `adjustsFontSizeToFit`; every `TextWidget` has `allowFontScaling={false}`; no fragments and no component returning `null` in the tree (the library's converter crashes on both). Verse text passes through unchanged (CLAUDE.md "Quoting Quran Text").
- Every lantern that is not lit is byte-identical, in every state and size.
- The reflection question and the mood are never stored. Verse text, check-in state, Journey day are the only new stored data, in the existing keys; no new storage key.
- The iPhone snapshot (`sakina.widget.snapshot.v1`) must not change: `buttons` are written on Android only.
- Colours: ground `#112439` → `#07111E`, cream `#F3EBDD` (replace with the real `Colors.text.primary` if it differs), gold `#D4AF37`, lit window `#FFF1C2`; corner radius 24; flat, no glow/blur/shadow.
- Sizes: wide layout when `box.width >= 250`; reference boxes 168×186 (2×2) and 357×186 (4×2); minimum box 110×110. 4×2 buttons 48 dp high; 2×2 button 44 dp (40 below 170 dp tall). Verse block only when `width >= 250 && height >= 360`.
- Primary button (gold fill, navy ink); the others outlined (cream hairline, 7% fill).
- Deep links (already allowlisted): `WIDGET_URLS` in `widgetState.ts`; prayer tap `sakina://prayer-times`; locked `sakina://pro`.
- Verify with `npx tsc --noEmit -p tsconfig.json` and `npx jest`; a green run does not show how it looks (see Task 10).

## Review Focus

Each line has its test in the task named.

1. A snapshot stored **before** the upgrade (entries with no `buttons`; prayer rows with `asrShadow`/`from`/`at`) draws without a crash and with safe defaults. (Tasks 2, 7)
2. A user who has **only the `SakinaPath` alias** placed keeps both snapshots (the prayer one is not forgotten) and both providers redraw. (Task 8)
3. The longest prayer name × every 12h/24h time × every button label, at 110×110 and the Samsung sizes, estimates to fit; the primary button and the name/time are never dropped. (Task 5)
4. At 360 dp tall and wider than 250, no verse in the app is clipped: the drawn tier is whole, or the invitation. (Task 5)
5. After sign-out or account deletion no verse text, check-in state or Journey day remains in either widget key. (Task 8)
6. The stored button set never contains the reflection question or mood. (Task 1)

---

## File Structure

- Modify `src/services/widget/widgetState.ts`: `WidgetButtons`, `widgetButtonsFor`, `todaysVerse` (extracted from `verseState`).
- Modify `src/services/widget/widgetTimeline.ts`: `WidgetEntry.buttons`, `buttonsAt`, `buildWidgetSnapshot` option.
- Modify `src/services/widget/prayerTimeline.ts`: drop `asrShadow`, `from`, `at`, `lineFill`.
- Create `src/widget-android/lantern.ts`: lantern glyph SVG and lit index.
- Modify `src/widget-android/mandala.ts`: one {12/3} web.
- Create `src/widget-android/widgetLayout.ts`: `planWidget` (sizes, what to drop, buttons, verse block).
- Create `src/widget-android/SakinaWidget.tsx`: renders the plan. Create `src/widget-android/__tests__/walkTree.ts`: test helper.
- Modify `src/widget-android/taskHandler.tsx`, `redraw.tsx`: draw `SakinaWidget` for both provider names.
- Modify `src/services/widget/widgetSink.ts`, `widgetService.ts`: placed-check counts either name, buttons on Android only.
- Delete `SakinaPathWidget.tsx`, `SakinaPrayerWidget.tsx`, `minaret.ts`, `prayerFit.ts` and their tests.
- Modify `app.json`, `assets/widget/*`, the plugin/assets tests; `CLAUDE.md` and the two 2026-11-27 specs.

---

### Task 1: The button set

**Files:**
- Modify: `src/services/widget/widgetState.ts`
- Test: `src/services/widget/__tests__/widgetState.test.ts`

**Interfaces:**
- Consumes: `WidgetInputs`, `Moment`, `CardVerse` (existing).
- Produces:
  ```ts
  export interface WidgetVerse { arabic: string; english: string; ref: string; fallback: string } // ref is the finished "— 93:4" line
  export type PrimaryButton = 'checkIn' | 'reflect' | 'journey' | 'verse';
  export interface WidgetButtons { first: 'checkIn' | 'reflect'; journeyDay: number | null; primary: PrimaryButton; verse: WidgetVerse | null }
  export const DEFAULT_BUTTONS: WidgetButtons; // { first: 'checkIn', journeyDay: null, primary: 'journey', verse: null }
  export function todaysVerse(inputs: WidgetInputs, dateKey: string): CardVerse | null; // verseState's rule, extracted
  export function widgetButtonsFor(inputs: WidgetInputs, dateKey: string, moment: Moment): WidgetButtons;
  ```

- [ ] **Step 1: Write the failing tests** in `widgetState.test.ts`, a `describe('widgetButtonsFor')` table over (checked in?, has question?, moment, journey none/running/done today/sensitive). Assertions, with `night` meaning moment `evening` or `night`:
  - not checked in, `morning`, Journey running → `primary: 'checkIn'`, `first: 'checkIn'`, `journeyDay: 3` (day shown even though Check in leads). **This is a deliberate fix of the spec's primary order**: morning unchecked is Check in, matching `widgetStateFor` row 2.
  - not checked in, `afternoon`, no Journey → `primary: 'verse'`, `first: 'checkIn'` (never `'checkIn'` primary after Dhuhr).
  - not checked in, `evening`, Journey running → `primary: 'verse'`, `journeyDay: null` (hidden at night).
  - checked in with a question, `evening` → `first: 'reflect'`, `primary: 'reflect'`; same at `night`.
  - checked in with a question, `afternoon`, Journey running → `first: 'reflect'`, `primary: 'journey'`.
  - checked in, `question: null`, `afternoon`, no Journey → `first: 'checkIn'`, `primary: 'verse'`.
  - Journey `doneOn === dateKey` → `journeyDay: null`.
  - sensitive Journey (`title: null`) → `journeyDay` still the number (existing behaviour), and `JSON.stringify(result)` contains neither the question text nor any mood string (Review Focus 6).
  - `verse` equals `{ arabic, english, ref: '— ' + ref, fallback: WIDGET_COPY.verseFallback }` for today's mood verse when chosen today, else the daily verse for `dateKey`, else `null`.

- [ ] **Step 2: Run** `npx jest src/services/widget/__tests__/widgetState.test.ts` → FAIL (`widgetButtonsFor` not exported).

- [ ] **Step 3: Implement** the interfaces above in `widgetState.ts`. Extract the verse choice from `verseState` into `todaysVerse` and make `verseState` call it (its output unchanged). Rules for `widgetButtonsFor`: `first = checkedIn && checkIn.question !== null ? 'reflect' : 'checkIn'`; `journeyDay = inputs.journey && inputs.journey.doneOn !== dateKey && !night ? inputs.journey.day : null`; `primary` = `'reflect'` if `night && first === 'reflect'`, else `'checkIn'` if `!checkedIn && moment === 'morning'`, else `'journey'` if `journeyDay !== null`, else `'verse'`.

- [ ] **Step 4: Run** the same command → PASS; also `npx jest src/services/widget` (existing `widgetStateFor` tests must still pass).

- [ ] **Step 5: Commit** (first create the branch; include the spec and previews):
  ```bash
  git switch -c feat/android-lantern-widget
  git add docs/superpowers src/services/widget/widgetState.ts src/services/widget/__tests__/widgetState.test.ts
  git commit -m "feat(widget): button set and shared verse choice for the Android widget"
  ```

### Task 2: The timeline carries the buttons

**Files:**
- Modify: `src/services/widget/widgetTimeline.ts`
- Test: `src/services/widget/__tests__/widgetTimeline.test.ts`

**Interfaces:**
- Consumes: `widgetButtonsFor`, `DEFAULT_BUTTONS`, `WidgetButtons` (Task 1).
- Produces:
  ```ts
  export interface WidgetEntry { at: number; state: WidgetState; buttons?: WidgetButtons }
  export function buttonsAt(snapshot: WidgetSnapshot | null, nowSec: number): WidgetButtons; // DEFAULT_BUTTONS for null, unknown version, no entry, or an entry without buttons
  export function buildWidgetSnapshot(inputs: WidgetInputs, todayKey: string, real: Map<string, DayTimes>, options?: { buttons?: boolean }): WidgetSnapshot;
  ```

- [ ] **Step 1: Write failing tests:** (a) with `{ buttons: true }` every entry except the closing one has `buttons` equal to `widgetButtonsFor(dayInputs, dateKey, moment)` for its day/moment, and entries beyond day 7 have `verse: null` and `journeyDay: null`; (b) without the option, `JSON.stringify` of the snapshot is byte-identical to today's output (iPhone unchanged); (c) `buttonsAt` returns `DEFAULT_BUTTONS` for `null`, for `{version: 2}` and for a snapshot whose entry has no `buttons` (a pre-upgrade snapshot, Review Focus 1), and the entry in force otherwise; (d) the locked snapshot has no `buttons`.

- [ ] **Step 2: Run** `npx jest src/services/widget/__tests__/widgetTimeline.test.ts` → FAIL.

- [ ] **Step 3: Implement.** Factor the "last entry at or before `nowSec`" scan out of `entryAt` into a private `entryIn(snapshot, nowSec): WidgetEntry | null` used by both `entryAt` and `buttonsAt`. In `buildWidgetSnapshot` add `buttons: widgetButtonsFor(dayInputs, dateKey, moment)` to each boundary entry only when `options.buttons` is true.

- [ ] **Step 4: Run** `npx jest src/services/widget` → PASS.

- [ ] **Step 5: Commit** `feat(widget): carry the button set in the Your-path timeline (Android only)`.

### Task 3: The lantern glyph

**Files:**
- Create: `src/widget-android/lantern.ts`
- Test: `src/widget-android/__tests__/lantern.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const LANTERN_ORDER: readonly Salah[]; // Fajr, Dhuhr, Asr, Maghrib, Isha (Salah from supabase/functions/_shared/liveActivityPlan)
  export const LANTERN_INITIALS: Record<Salah, string>; // F D A M I
  export const LANTERN_ASPECT = 12 / 15;
  export function litIndex(name: Salah): number;
  export function lanternSvg(lit: boolean): string; // a complete <svg> with viewBox "0 0 12 15"
  ```

- [ ] **Step 1: Write failing tests:** `litIndex('Fajr')` is 0 and `litIndex('Isha')` is 4; `lanternSvg(false)` called twice returns identical strings; `lanternSvg(true) !== lanternSvg(false)`; the lit one contains `#FFF1C2`, the resting one does not; the resting one has cream at 50% opacity (`fill-opacity="0.5"`) and no outline-only shapes (`fill="none"` absent); neither contains `NaN`.

- [ ] **Step 2: Run** → FAIL (module missing).

- [ ] **Step 3: Implement** `lantern.ts`. Port the glyph from the lantern function in `docs/superpowers/previews/android-widget/lantern-row.html` (finial circle, roof triangle, body rounded rect, base, window rect): lit = gold body + `#FFF1C2` window; resting = cream body at 0.5 opacity + navy window. The glyph is a stand-in for the brand mark; do not hand-draw a new one.

- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `feat(widget): the lantern glyph for the prayer row`.

### Task 4: One web in the mandala

**Files:**
- Modify: `src/widget-android/mandala.ts`
- Test: `src/widget-android/__tests__/mandala.test.ts`

- [ ] **Step 1: Write failing tests** on `mandalaSvg({ width: 168, height: 186 })`: exactly 12 chord segments (12 `M ` commands in the web path); contains the outer ring, mid ring and core circle `r` values for one lattice (three `<circle`); no `rotate(` transform; the stroke opacity is `0.112` (0.35 × 0.32); centre is `w − 23` from the left and `23` from the top.
- [ ] **Step 2: Run** `npx jest src/widget-android/__tests__/mandala.test.ts` → FAIL.
- [ ] **Step 3: Implement:** in `mandalaSvg` draw one `lattice` only, with only the `web(3)` chords and the three rings; delete the 220/300 inner call, `web(4)` and the rotation parameter. Update the file's header comment (one web, spec 2026-12-16).
- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `feat(widget): single-web mandala`.

### Task 5: The layout planner

**Files:**
- Create: `src/widget-android/widgetLayout.ts`
- Test: `src/widget-android/__tests__/widgetLayout.test.ts`

**Interfaces:**
- Consumes: `PrayerWidgetState` (`prayerTimeline.ts`), `WidgetButtons`, `WIDGET_URLS`, `WIDGET_COPY` (`widgetState.ts`), `FIT`, `linesNeeded`, `planRows`, `Row`, `WidgetBox` (`fit.ts`).
- Produces:
  ```ts
  export type ButtonId = 'checkIn' | 'reflect' | 'journey' | 'verse';
  export interface ButtonSpec { id: ButtonId; label: string; url: string; primary: boolean }
  export type WidgetPlan =
    | { kind: 'prayer'; layout: 'wide' | 'small'; nameSize: number; timeSize: number; stacked: boolean;
        mandala: boolean; lanterns: boolean; buttons: ButtonSpec[]; buttonHeight: number; verse: Row[] | null }
    | { kind: 'message'; kicker: string | null; text: string; size: number; mandala: boolean; buttons: ButtonSpec[]; buttonHeight: number };
  export const VERSE_MIN: { width: 250; height: 360 };
  export function planWidget(state: PrayerWidgetState, buttons: WidgetButtons, box: WidgetBox): WidgetPlan;
  ```
  Buttons: wide = three specs in slot order `[first, journey, verse]` (primary flagged from `buttons.primary`; labels `Check in`/`Reflect`, `Journey`, `Verse`); small = one spec, the one `buttons.primary` names, labelled `Journey · Day N` only if `journeyDay !== null` and the estimated label width (`FIT.latinCharWidth` × 13.5 sp, plus 36 dp for icon and padding) fits, else `Journey`. `locked` → `buttons: []`. `noTimes` / `noLocation` → message plan that keeps the buttons and sets no lanterns. `url` comes from `WIDGET_URLS`.

- [ ] **Step 1: Write failing tests** (box helper as in `SakinaPrayerWidget.test.tsx`: 110×110, 128×150, 168×186, 357×186, 357×372):
  - width ≥ 250 → `layout: 'wide'` with 3 buttons of `buttonHeight` 48; below → `'small'` with 1 button, height 44 (40 when `box.height < 170`).
  - Review Focus 3: for every `Salah` × times `['05:01','12:08','15:22','23:59','12:08 PM','10:58 PM','5:44 PM']` × every button label, at every box, the estimated height of name + time + primary button is ≤ box height − 2·`FIT.inset` − `FIT.safety`, and the plan always contains name size, time size and the primary button; `stacked` is true whenever name and time do not fit one line (`estimate = chars × FIT.latinCharWidth × size`).
  - Order of giving way at 110×110: `mandala` false first (below 140 wide), then `lanterns` false, then the "· Day N" label, then `timeSize` steps `38 → 30 → 26`; assert `lanterns` is true at 168×186 and false at 110×110.
  - Verse (Review Focus 4): `verse` is `null` for 357×186, 168×372 (too narrow) and 357×340; for 357×372 and every verse in `quranContent` it is non-null; `planRows` never returns an arabic row together with an invitation row; the drawn English/Arabic text equals the input exactly (no slicing).
  - `locked` → no buttons, `kind: 'message'` with kicker `Sakina Pro`; `noTimes` keeps 3 buttons at 357×186.
- [ ] **Step 2: Run** `npx jest src/widget-android/__tests__/widgetLayout.test.ts` → FAIL.
- [ ] **Step 3: Implement `planWidget`.** Choose candidates richest first (full → no mandala → no lanterns → smaller time size → shorter primary label) and take the first whose estimated height fits, as `planRows` does. The verse block is the `planRows` result for a `verse` state, called with `{ width: contentWidth + 2·FIT.inset, height: freeHeight + 2·FIT.inset }` because `planRows` removes the inset itself; `freeHeight = box.height − 196` (the other parts' height in spec "Verse block").
- [ ] **Step 4: Run** → PASS. **Step 5: Commit** `feat(widget): layout planner for the lantern-row widget`.

### Task 6: The widget component

**Files:**
- Create: `src/widget-android/SakinaWidget.tsx`, `src/widget-android/__tests__/walkTree.ts`
- Test: `src/widget-android/__tests__/SakinaWidget.test.tsx`

**Interfaces:**
- Consumes: `planWidget`, `ButtonSpec` (Task 5); `lanternSvg`, `LANTERN_ORDER`, `LANTERN_INITIALS`, `litIndex` (Task 3); `mandalaSvg` (Task 4); `PrayerWidgetState`, `WidgetButtons`.
- Produces: `export function SakinaWidget(props: { prayer: PrayerWidgetState; buttons: WidgetButtons; box: WidgetBox }): React.JSX.Element`. `walkTree.ts` exports `walk(node): El[]` and `typeName(el)` copied from `SakinaPrayerWidget.test.tsx` (the old test is deleted in Task 7).

- [ ] **Step 1: Write failing tests** by walking the tree (pattern: `SakinaPrayerWidget.test.tsx`), for every prayer state × boxes of Task 5:
  - no `TextWidget` has `maxLines`, `truncate` or `adjustsFontSizeToFit`; every one has `allowFontScaling === false`; the tree contains no `Fragment` and `buildWidgetTree` (as in the old test) does not throw.
  - Lantern row (Review Focus: the bug Ahmed found): exactly five lantern `SvgWidget`s; exactly one has the lit SVG (the one at `litIndex(prayer.name)`); the other four `svg` strings are identical; five initials `F D A M I`.
  - Root: `clickAction 'OPEN_URI'` with `uri` `sakina://prayer-times`; locked → `sakina://pro`; no-times/no-location → `OPEN_APP`. Each button element has `clickAction 'OPEN_URI'` with its spec `url`.
  - `accessibilityLabel` of the root: `"Asr, 3:14 PM."` for a prayer (no "next", no countdown words: `/in about|left|next/i` does not match anywhere in the tree's strings); locked: `"Sakina Pro. Your day with Sakina, on your Home Screen."`; messages read as their text. Lantern row, initials and mandala have no accessibility label.
  - A 12-hour time such as `3:14 PM` renders as two `TextWidget`s (`3:14` at the plan's `timeSize`, `PM` smaller, both gold); a 24-hour time renders as one.
  - Exactly one button is primary: gold `backgroundColor`; the others have a transparent-cream fill and a border.
- [ ] **Step 2: Run** `npx jest src/widget-android/__tests__/SakinaWidget.test.tsx` → FAIL.
- [ ] **Step 3: Implement `SakinaWidget`** as an `OverlapWidget` root (`borderRadius: 24`, `style.backgroundGradient` for the `#112439 → #07111E` ground — the library supports it, see `node_modules/react-native-android-widget/src/widgets/utils/style.props.ts`; keep `backgroundColor: '#07111E'` as the fallback), then the mandala `SvgWidget` when `plan.mandala`, then a 1.2 dp gold hairline (55% opacity, inset 24 dp from each side) along the top edge, then a column: name/time row (the time's trailing `AM`/`PM` is split off and drawn smaller, 14 sp on the 4×2, beside the digits) (`stacked` → two lines), lantern row (five equal-flex columns: `SvgWidget` of the lantern + initial `TextWidget`), the verse block rows when `plan.verse`, a flex spacer, the buttons row. Button = `FlexWidget` with `clickAction`, an icon `SvgWidget` (port the heart, pencil, compass, book outlines from `lantern-row.html`) and a `TextWidget`. **Fonts:** all text in `NotoSerif-Regular` (and `AmiriQuran-Regular` for the verse's Arabic) — a deviation from the spec's Noto Sans for button labels, because no static Noto Sans TTF is bundled; see Task 10. Cream is `#F3EBDD`.
- [ ] **Step 4: Run** → PASS; `npx tsc --noEmit -p tsconfig.json` → no errors. **Step 5: Commit** `feat(widget): SakinaWidget draws the lantern-row design`.

### Task 7: Switch over and delete the old widgets

**Files:**
- Modify: `src/widget-android/taskHandler.tsx`, `src/widget-android/redraw.tsx`, `src/services/widget/prayerTimeline.ts`, `src/services/widget/widgetService.ts` (the `prayerTimeline()` method)
- Delete: `src/widget-android/SakinaPathWidget.tsx`, `SakinaPrayerWidget.tsx`, `minaret.ts`, `prayerFit.ts` and their tests (`SakinaPathWidget.test.tsx`, `SakinaPrayerWidget.test.tsx`, `minaret.test.ts`)
- Test: `src/widget-android/__tests__/taskHandler.test.tsx`, `src/services/widget/__tests__/prayerTimeline.test.ts`, `widgetService.test.ts`

**Interfaces:**
- Consumes: `SakinaWidget`, `buttonsAt`, `prayerEntryAt`.
- Produces: `buildPrayerSnapshot(input: { schedule: ScheduledPrayer[]; nowSec: number; timeFormat: '12h' | '24h'; located: boolean; timeZone: string }): PrayerSnapshot` (no `asrShadow`); `PrayerWidgetState` prayer variant is `{ kind: 'prayer'; name: Salah; time: string; url: string }`.

- [ ] **Step 1: Write/adjust failing tests.** `taskHandler.test.tsx`: for `widgetName` `SakinaPrayer` **and** `SakinaPath`, `renderWidget` receives a `SakinaWidget` whose `prayer` comes from `@widget_prayer_snapshot` and `buttons` from `@widget_snapshot`; with nothing stored it draws the `noTimes` state with `DEFAULT_BUTTONS`; a pre-upgrade prayer row `{ kind:'prayer', name:'Asr', time:'3:14 PM', asrShadow:2, from:1, at:2, url }` draws "Asr, 3:14 PM." without throwing (Review Focus 1); the task still never calls the database, network, purchases or `WidgetService` (existing mocks stay). `prayerTimeline.test.ts` / `widgetService.test.ts`: drop `asrShadow`, `from`, `at`, `lineFill` expectations; prayer states have exactly `kind,name,time,url`.
- [ ] **Step 2: Run** `npx jest src/widget-android src/services/widget` → FAIL.
- [ ] **Step 3: Implement.** `taskHandler.tsx`: one branch for both names calling `props.renderWidget(<SakinaWidget prayer={prayerEntryAt(await readPrayerSnapshot(), nowSec)} buttons={buttonsAt(await readAndroidSnapshot(), nowSec)} box={box} />)`; delete `stateToDraw` and `NOTHING_STORED` (and their imports in `redraw.tsx`). `redraw.tsx`: `redrawAndroidWidget()` calls `requestWidgetUpdate` for **both** `ANDROID_PRAYER_WIDGET_NAME` and `ANDROID_WIDGET_NAME` with the same render function; keep the optional `name` parameter ignored so `widgetSink` need not change signature. `prayerTimeline.ts`: remove the fields and `lineFill`; `show()` no longer takes `from`. `widgetService.prayerTimeline()`: delete the `PreferencesService` / `asrShadow` block (the Asr setting still reaches the times through `refreshTimings`, which `SettingsScreen.handleToggleHanafiAsr` already calls). Delete the four source files and three tests.
- [ ] **Step 4: Run** `npx tsc --noEmit -p tsconfig.json` and `npx jest src/widget-android src/services/widget` → PASS (no dangling imports).
- [ ] **Step 5: Commit** `refactor(widget): one Android widget; remove the minaret and Your-path layouts`.

### Task 8: Placed checks, writes and the wipe

**Files:**
- Modify: `src/services/widget/widgetSink.ts`, `src/services/widget/widgetService.ts`
- Test: `src/services/widget/__tests__/widgetSink.test.ts`, `widgetService.test.ts`, `widgetWiring.test.ts`

**Interfaces:**
- Produces: `hasPlacedWidget()` and `hasPlacedPrayerWidget()` on Android both resolve `true` when either `SakinaPath` or `SakinaPrayer` is placed (iPhone unchanged: `true` / `false`); `export function wantsButtons(): boolean` (`Platform.OS === 'android'`).

- [ ] **Step 1: Write failing tests** (Review Focus 2 and 5):
  - sink: with only `SakinaPath` placed, `hasPlacedPrayerWidget()` is `true`; with only `SakinaPrayer`, `hasPlacedWidget()` is `true`; with neither, both `false`; on iOS `hasPlacedWidget()` `true`, `hasPlacedPrayerWidget()` `false`.
  - service: with only the alias placed, a write calls `writeSnapshot` **and** `writePrayerSnapshot` and does not call `forgetPrayerSnapshot`; on Android the stored path snapshot entries carry `buttons`; with `wantsButtons()` false they do not.
  - wipe: after `WidgetService.forget()` (via `clearSnapshot`), both stored values parse to the locked snapshots and `JSON.stringify` of both contains no verse text, no `journeyDay` and no `buttons` key.
- [ ] **Step 2: Run** `npx jest src/services/widget` → FAIL.
- [ ] **Step 3: Implement** the sink functions (`isPlaced` for both names, OR-ed) and pass `{ buttons: sink.wantsButtons() }` as the new `buildWidgetSnapshot` argument in `widgetService.write()`.
- [ ] **Step 4: Run** `npx jest src/services/widget` → PASS. **Step 5: Commit** `fix(widget): either provider name counts as placed; buttons on Android only`.

### Task 9: Widget declaration, preview and assets

**Files:**
- Modify: `app.json` (the `react-native-android-widget` entry), `src/widget-android/__tests__/pluginConfig.test.ts`, `__tests__/assets.test.ts`
- Create: `assets/widget/widget-preview.png`; Delete: `assets/widget/preview.png`, `assets/widget/prayer-preview.png`

- [ ] **Step 1: Write failing tests.** `pluginConfig.test.ts`: widgets are `['SakinaPrayer', 'SakinaPath']`; `SakinaPrayer` equals `{ name:'SakinaPrayer', label:'Sakina', description:'The next prayer, and your day with Sakina.', minWidth:'110dp', minHeight:'110dp', targetCellWidth:4, targetCellHeight:2, resizeMode:'horizontal|vertical', widgetCategory:'home_screen|not_keyguard', updatePeriodMillis:1800000, previewImage:'./assets/widget/widget-preview.png' }`; `SakinaPath` is the same object with `name:'SakinaPath'` and `label:'Sakina (earlier version)'`. `assets.test.ts`: both `previewImage`s exist as PNGs and the preview is 1071 × 558 (357×186 dp at 3×); the font-names test now reads `SakinaWidget.tsx`.
- [ ] **Step 2: Run** `npx jest src/widget-android/__tests__/pluginConfig.test.ts src/widget-android/__tests__/assets.test.ts` → FAIL.
- [ ] **Step 3: Implement.** Edit `app.json` accordingly. Render the preview: open `docs/superpowers/previews/android-widget/lantern-row.html` in the Browser pane, screenshot the Asr 4×2 widget (357×186 dp, 2× in the page), and convert it to a 1071×558 PNG with `sharp` (already a repo dependency for `scripts/`). Delete the two old previews.
- [ ] **Step 4: Run** the two tests → PASS. **Step 5: Commit** `feat(widget): declare the single resizable widget and its picker preview`.

### Task 10: Docs, full check and the phone checklist

**Files:**
- Modify: `CLAUDE.md` (Account Deletion bullets about the Home Screen widget and `SakinaPrayer`), `docs/superpowers/specs/2026-11-27-android-widget-design.md`, `2026-11-27-android-prayer-widget-design.md` (add a first line `Superseded by 2026-12-16-android-widget-redesign-design.md`), `docs/superpowers/specs/2026-12-16-android-widget-redesign-design.md` (Look: button font; Buttons: primary order)

- [ ] **Step 1: Edit the docs.** `CLAUDE.md`: the Android widget is one widget with two provider names; `@widget_snapshot` now also holds each entry's buttons and verse (Android only); `@widget_prayer_snapshot` no longer holds `asrShadow`/`from`/`at`. Spec: record that button labels use Noto Serif until a static Noto Sans TTF is bundled, and that on a morning without a check-in Check in leads (the primary order in "Buttons").
- [ ] **Step 2: Run the whole suite:** `npx tsc --noEmit -p tsconfig.json` (no errors) and `npx jest` (all pass); `node scripts/verify-local-wipe.mjs` and `NO_WIPE=1 node scripts/verify-local-wipe.mjs` both exit 0.
- [ ] **Step 3: Commit** `docs: Android widget redesign — claude.md, superseded specs`.
- [ ] **Step 4: Hand over the phone checklist** (cannot be done here; needs an EAS build on a Samsung): 2×2 and 4×2 both fit and nothing is cut at the largest system font; a button tap opens its screen **without** also firing the root tap; the Verse button before check-in lands somewhere useful (Home shows the verse of the day?); the lantern row looks right and the lit lantern moves at the next prayer (up to ~30 min late); a 4×4 shows the verse block; the `SakinaPath` alias can be hidden from the picker (`hide_from_picker`) or is acceptably labelled; sign-out locks the widget; the preview image shows in the picker.
