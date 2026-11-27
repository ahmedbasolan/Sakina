# Square Home Screen Widget on Android — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The iPhone "Your path" square widget on Android (Samsung first), driven by the same TypeScript rules and 30-day timeline.

**Architecture:** `WidgetService` already builds the timeline. On Android it stores it in AsyncStorage and asks the widget to redraw; a headless widget task (react-native-android-widget) picks the entry in force now and draws it. Text fit is chosen in TypeScript from the widget's real size with a pessimistic estimate, because the library renders to an image and cannot measure text.

**Tech Stack:** Expo SDK 54 / RN 0.81, TypeScript, Jest, `react-native-android-widget@0.26.0` (config plugin, `FlexWidget` / `TextWidget` / `SvgWidget`), AsyncStorage.

**Spec:** `docs/superpowers/specs/2026-11-27-android-widget-design.md`, read together with `docs/superpowers/specs/2026-11-11-square-widget-design.md` (the iPhone design it extends).

## Global Constraints

- Every product rule of the iPhone spec holds. In particular: Pro only; sensitive Journeys unnamed; no question after Dhuhr; the evening state is the invitation; complete text or none; nothing judges.
- **No `maxLines`, `truncate`, or `adjustsFontSizeToFit` on any `TextWidget`; `allowFontScaling={false}` on every one.** (`adjustsFontSizeToFit` shrinks to 1 sp.)
- The widget task reads AsyncStorage and draws. It imports nothing that opens the database, the network, RevenueCat or Supabase.
- `widgetCategory: 'home_screen|not_keyguard'` — on the Home Screen, never on the Lock Screen (flags; `not_keyguard` alone hides the widget from the picker).
- The mood and the reflection question never enter `@widget_snapshot` (the existing `widgetState.ts` already guarantees this; keep it so).
- Ask Ahmed before downloading the Noto Serif font files (Task 6) and before any EAS build.
- Typecheck `npx tsc --noEmit -p tsconfig.json`; tests `npx jest <pattern> --coverage=false`; full `npx jest`. Scripts in files, never `node -e`.

## Review Focus

1. **A long verse on a small Samsung grid.** The pessimistic estimate must choose English-only or the fallback rather than draw past the edge. (Task 3: the longest verse in `quranData.ts` at 110 × 110 dp picks the fallback.)
2. **The widget task runs with the app closed and no network.** It must draw from AsyncStorage alone and draw Locked when nothing is stored. (Task 5.)
3. **Stale snapshot after days without opening the app.** The entry in force must still be correct for "now", and past day 30 it shows the closing gentle line. (Task 2.)
4. **Sign-out with the widget on the Home Screen.** `@widget_snapshot` removed and the widget redrawn Locked. (Task 6.)
5. **A tap with the app killed.** `OPEN_URI` `sakina://…` must cold-start into the right screen with Home underneath — already true for the links; Task 4 pins that the widget uses exactly `WIDGET_URLS`.
6. **No widget placed.** Most Android users never add one; the app must not gather Journey progress on every foreground for nothing. (Task 6: `hasPlacedWidget` guard.)

## File Structure

| File | Responsibility |
|---|---|
| `src/services/widget/widgetTimeline.ts` | + `entryAt(snapshot, nowSec)` (pure) |
| `src/widget-android/fit.ts` (new) | Pessimistic text-fit choices for a widget size |
| `src/widget-android/mandala.ts` (new) | The mandala as an SVG string (same geometry as `MandalaShape`) |
| `src/widget-android/SakinaPathWidget.tsx` (new) | `(state, size) → JSX` with the library's primitives |
| `src/widget-android/taskHandler.tsx` (new) | Reads `@widget_snapshot`, picks the entry, renders |
| `src/services/widget/widgetSink.ts` (new) | Where a snapshot goes: App Group (iOS) or AsyncStorage + redraw (Android) |
| `index.ts`, `app.json`, `package.json` | Register the task; plugin config; dependency |
| `assets/widget/` (new) | Bundled fonts, generated preview PNG |

---

### Task 1: Dependency and plugin config

**Files:** Modify `package.json`, `app.json`. Test: `src/widget-android/__tests__/pluginConfig.test.ts`.

- [ ] **Step 1: Test** reads `app.json` and asserts a `react-native-android-widget` plugin entry whose options contain exactly one widget: `{ name: 'SakinaPath', label: 'Sakina', description: 'Your day with Sakina: check-in, Journey and reflection.', minWidth: '110dp', minHeight: '110dp', targetCellWidth: 2, targetCellHeight: 2, resizeMode: 'none', widgetCategory: 'home_screen|not_keyguard', updatePeriodMillis: 1800000, previewImage: './assets/widget/preview.png' }`, and `fonts` listing the three font files of Task 6. Also asserts `package.json` pins `"react-native-android-widget": "0.26.0"` (exact).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3:** `npx expo install react-native-android-widget@0.26.0` then pin it exact; add the plugin entry (fonts list may point at files Task 6 adds; the test for their existence lives in Task 6).
- [ ] **Step 4: Run** — PASS; `npx tsc` clean.
- [ ] **Step 5: Commit** `feat(android-widget): add react-native-android-widget and its plugin config`.

### Task 2: The entry in force now

**Files:** Modify `src/services/widget/widgetTimeline.ts`. Test: add to `widgetTimeline.test.ts`.

**Produces:** `export function entryAt(snapshot: WidgetSnapshot | null, nowSec: number): WidgetState` — the last entry with `at <= nowSec`; `LOCKED_STATE` when the snapshot is null, its `version` is not 1, or no entry qualifies. (Mirrors `WidgetSnapshotStore.upcoming` in Swift.)

- [ ] **Step 1: Tests:** null → locked; `version: 2` → locked; before the first entry → locked; exactly at an entry's `at` → that entry; between two → the earlier; after the last (day 31+) → the closing gentle line; unsorted entries still resolve correctly.
- [ ] **Steps 2–5:** run FAIL → implement → PASS → commit `feat(android-widget): pick the widget entry in force now`.

### Task 3: Pessimistic text fit

**Files:** Create `src/widget-android/fit.ts`. Test: `src/widget-android/__tests__/fit.test.ts`.

**Produces:**
```ts
export interface WidgetBox { width: number; height: number }        // dp, from widgetInfo
export const FIT = { inset: 14, latinCharWidth: 0.62, arabicCharWidth: 0.7, latinLineHeight: 1.45, arabicLineHeight: 2.0 } as const;
export function linesNeeded(text: string, fontSize: number, widthDp: number, charWidth: number): number;
export function textHeight(text: string, fontSize: number, widthDp: number, kind: 'latin' | 'arabic'): number;
export function verseTier(state: { arabic: string; english: string }, box: WidgetBox): 'both' | 'english' | 'fallback';
export function titleSize(title: string, box: WidgetBox): 19 | 17 | 15;
```
`linesNeeded` wraps word by word at `floor(widthDp / (fontSize * charWidth))` characters per line (a word longer than a line counts as its own lines). Fixed rows reserved: kicker 2 lines at 11.5, reference 2 lines at 11, gaps 6 + 5. These constants are deliberately pessimistic; Task 8's phone check re-measures and may relax them.

- [ ] **Step 1: Tests:**
  - the longest Quran entry in `src/data/quranData.ts` (find it by `arabicText.length + englishTranslation.length`, read with a small loader in the test) at 110 × 110 → `'fallback'`;
  - Ad-Duha 93:4 as stored at 160 × 160 → `'both'`;
  - a 130-character English, 120-character Arabic verse at 160 × 160 → not `'both'`;
  - every tier choice is monotone: shrinking the box never moves to a *richer* tier;
  - `titleSize('The First Takbir That Changes Everything', {160,160})` is a number in {19,17,15}, and for an 80-character title at 110 × 110 is 15;
  - `linesNeeded` of an empty string is 0, of one 40-character word at a 10-character line is 4.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat(android-widget): choose text versions without measuring`.

### Task 4: The widget layout

**Files:** Create `src/widget-android/mandala.ts`, `src/widget-android/SakinaPathWidget.tsx`. Test: `src/widget-android/__tests__/SakinaPathWidget.test.tsx`.

**Consumes:** `WidgetState`, `WIDGET_URLS`, `WIDGET_COPY` (widgetState.ts), Task 3.
**Produces:** `export function mandalaSvg(size: number): string`; `export function SakinaPathWidget(props: { state: WidgetState; box: WidgetBox }): React.JSX.Element`.

Layout follows the iPhone table ("What each state looks like"): kicker italic 11.5; headline 19 / 17; day label 12 bold gold; reference italic 11; marks row only when `of <= 14`. Root `FlexWidget`: `backgroundGradient { from: '#07111E', to: '#0F1F30', orientation: 'TOP_BOTTOM' }`, `borderRadius: 24`, padding 14, `accessibilityLabel` = the state's visible text; `clickAction: 'OPEN_URI'` with `{ uri: state.url }` when the state has a url, else `'OPEN_APP'`. Fonts by file name: `'AmiriQuran-Regular'`, `'NotoSerif-Regular'`, `'NotoSerif-Italic'`.

- [ ] **Step 1: Tests** (walk the returned element tree; no renderer needed):
  - **no** element anywhere has `maxLines`, `truncate` or `adjustsFontSizeToFit`, and every `TextWidget` has `allowFontScaling === false` — for every state kind, at 110 × 110 and 180 × 180;
  - the root's click URI equals `WIDGET_URLS[...]` for each kind; gentle uses `OPEN_APP`;
  - a sensitive Journey state (from `widgetStateFor`) renders "Your Journey" and no Journey name;
  - the reflection state renders exactly "A question is waiting for you.";
  - the verse state renders the Arabic and English **unchanged** when `verseTier` says `'both'`, only the English when `'english'`, and the fallback line when `'fallback'`;
  - `mandalaSvg(170)` is a string starting `<svg` containing 24 line segments (two webs × 12) and 3 circles × 2 lattices.
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat(android-widget): the widget layout`.

### Task 5: The widget task

**Files:** Create `src/widget-android/taskHandler.tsx`; modify `index.ts`. Test: `src/widget-android/__tests__/taskHandler.test.tsx`.

**Produces:** `export const ANDROID_WIDGET_NAME = 'SakinaPath'`; `export const WIDGET_ANDROID_SNAPSHOT_KEY = '@widget_snapshot'`; `export async function widgetTaskHandler(props: WidgetTaskHandlerProps): Promise<void>`.

On `WIDGET_ADDED`, `WIDGET_UPDATE`, `WIDGET_RESIZED`: read the key, `JSON.parse` in a try, `entryAt(snapshot, now)`, `renderWidget(<SakinaPathWidget state box={{ width, height }} />)`. `WIDGET_DELETED`: nothing. `WIDGET_CLICK`: nothing (all taps are `OPEN_URI`/`OPEN_APP`). In `index.ts`, `if (Platform.OS === 'android') registerWidgetTaskHandler(widgetTaskHandler)` before `registerRootComponent`.

- [ ] **Step 1: Tests** (mock AsyncStorage; `renderWidget = jest.fn()`):
  - nothing stored → renders the locked state;
  - corrupt JSON → renders locked, does not throw;
  - a stored snapshot → renders the entry in force at a faked `Date.now()`;
  - `WIDGET_DELETED` renders nothing;
  - **the handler calls nothing but AsyncStorage:** with `../../database/connection`, `../../services/supabaseDataService`, `../../services/revenueCatService` and `../../services/widget/widgetService` mocked so that every exported function throws when *called*, all three draw events still render. (A background launch loads the whole bundle through `index.ts → App`, so an import test would prove nothing; the rule is about calls.)
  - `index.ts` contains `registerWidgetTaskHandler(widgetTaskHandler)` under an Android check (source text test, with its "does not prove it runs" note).
- [ ] **Steps 2–5:** FAIL → implement → PASS → commit `feat(android-widget): headless task that draws the widget`.

### Task 6: Where the snapshot goes, fonts and preview

**Files:** Create `src/services/widget/widgetSink.ts`, `scripts/build-android-widget-preview.mjs`, `assets/widget/*`; modify `widgetService.ts`, `CLAUDE.md`. Tests: `widgetSink.test.ts`, additions to `widgetService.test.ts`, a fonts/preview existence test.

**Produces:** `export function writeSnapshot(json: string): void` and `export function clearSnapshot(): void` — iOS: the existing `native.writeWidgetSnapshot` / `clearWidgetSnapshot`; Android: `AsyncStorage.setItem/removeItem(WIDGET_ANDROID_SNAPSHOT_KEY)` then `requestWidgetUpdate({ widgetName: ANDROID_WIDGET_NAME, renderWidget: (info) => <SakinaPathWidget …/> })`, swallowing every error. `WidgetService` calls the sink instead of `native` directly.

Also produces `export async function hasPlacedWidget(): Promise<boolean>` — iOS: `true` (WidgetKit offers no cheap check through our bridge); Android: `(await getWidgetInfo('SakinaPath')).length > 0`, `false` on error. `WidgetService.write()` returns before gathering anything when it is `false`; `forget()` still clears the key regardless.

- [ ] **Step 1: Tests:** on Android the sink writes the key and requests one update with the entry in force; on iOS it calls the native functions and never touches the key; `forget()` on Android removes the key and redraws Locked; **on Android with no placed widget, `refresh()` calls neither `PathsService` nor `getDailyVerse`**; the existing iOS `widgetService` tests still pass unchanged.
- [ ] **Step 2:** FAIL. **Step 3:** implement.
- [ ] **Step 4: Fonts — ask Ahmed first.** Copy Amiri Quran from `node_modules/@expo-google-fonts/amiri-quran` into `assets/widget/fonts/AmiriQuran-Regular.ttf`. Download Noto Serif Regular and Italic (SIL OFL) from Google Fonts' official repository into `assets/widget/fonts/`; record URL and licence in the commit message.
- [ ] **Step 5: Preview:** `scripts/build-android-widget-preview.mjs` renders the check-in state to `assets/widget/preview.png` (sharp from an SVG built with `mandalaSvg`). A test asserts the three fonts and the preview exist.
- [ ] **Step 6:** CLAUDE.md's widget data line gains `@widget_snapshot` (Android) and that `forget()` clears it.
- [ ] **Step 7: Run** `npx jest widget --coverage=false` and `npx tsc` — PASS. **Commit** `feat(android-widget): write the timeline for Android and bundle fonts`.

### Task 7: Full check and review

- [ ] `npx tsc --noEmit -p tsconfig.json`, `npx jest` (coverage on, as CI) — all green; record counts.
- [ ] Fresh whole-branch review on the most capable model with this plan's Review Focus; fix Critical/Important by TDD.
- [ ] Update the spec's status line; commit.

### Task 8: Phone check (Ahmed)

- [ ] Ask Ahmed before starting an Android EAS build (Play internal testing). Give him the "Phone checks" list from the spec; write the measured fit numbers back into `fit.ts`'s constants only after seeing them on a phone.
