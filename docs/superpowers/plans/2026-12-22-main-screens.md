# Main Screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give Journeys, Mood history, Journal and Library's Saved tab their approved new look, and correct the privacy wording, without changing what anyone can open or losing any data.

**Architecture:** Two small shared pieces (header, tabs) and one drawing (the arch corridor) are added first. Each screen is then restyled in place, keeping its data loading, Pro limits and navigation. New decisions (which journey is featured, the mood headline, the journal question) are pure functions with their own tests.

**Tech Stack:** Expo 54, React Native 0.81, `StyleSheet`, core `Animated`, `react-native-svg`, Jest 29 with `@testing-library/react-native` 13.

**Spec:** `docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md`, sections 4.2 to 4.7, 5 and 7 (part 4). Look: `docs/superpowers/specs/2026-12-22-duas-and-main-screens/mockup/` (`main-screens.png`, `hard-cases.png`, `NewJourneys`, `NewMood`, `NewJournal`, `NewLibrary`).

## Global Constraints

- Styling: `StyleSheet` and core `Animated` only. Spacing, type, colour and radius come from `src/theme/DesignSystem.ts`. A mockup colour with no token becomes a named constant beside its component.
- Fonts, navy, gold and the bottom bar stay as they are. Mandala on these four screens only, through `AnimatedMandala`.
- Text is never clipped at the largest system text size: no fixed heights around text, no `numberOfLines` on verses.
- Every control is at least 44 by 44 points. Tabs have `minWidth: 44` and `minHeight: 44`.
- Contrast at least 4.5:1 for text. Mood is never shown by colour alone.
- Reduce Motion (`useReduceMotion`) turns off every new motion. Press feedback is a scale to 97% over 120 ms. No new entrance animations; settled text never depends on an `Animated.Value`.
- Pro limits stay exactly as they are: `getJourneyAccess`, `isDayVisible`, `isMonthBrowsable`, `HistoryWindowNotice`, and the Pro gate on mood totals and insights.
- Privacy wording, exact: "Private to your account" (Mood history, signed in), "Stays on this phone" (Mood history for guests, and Journal).
- No Duas tab, dua card or Home change in this plan. They wait for the reviews in section 6 of the spec.
- Comments in the existing screens that explain past bugs stay with the code they explain.
- Commit messages end with `Co-Authored-By: Weave Router <router@weaveos.com>`. Nothing is pushed without the owner's yes.

## Review Focus

1. **Saving a reflection fails:** today the sheet closes and the words are lost. The sheet must stay open with the text. (Task 6)
2. **A half-written reflection, then a different prompt is tapped:** the draft must survive. (Task 6)
3. **The only active journey is Holding On to Hope:** no corridor, no count, only its own card. (Task 3)
4. **Someone who feels Guilty opens the Journal:** the sheet's mood list has no Guilty today, so it must be added. (Task 6)
5. **A free user after the streak card goes:** they still see their most common mood and days checked in, and a colour key for the calendar. (Task 5)

## File Structure

| File | Responsibility |
|---|---|
| Create `src/components/MainScreenHeader.tsx` | Gold eyebrow, serif title, optional note and right-hand control |
| Create `src/components/UnderlineTabs.tsx` | Text tabs with a count and gold underline |
| Create `src/utils/journeyCorridor.ts` | Arch geometry and state |
| Create `src/components/JourneyCorridor.tsx` | Draws the corridor |
| Create `src/utils/journeyShelf.ts` | Which journey is featured, listed, or set apart |
| Create `src/components/journeys/FeaturedJourney.tsx`, `JourneyRow.tsx`, `HopeJourneyCard.tsx` | The three ways a journey appears |
| Create `src/constants/support.ts` | `HELPLINE_URL`, shared with `CrisisResourceLine` |
| Create `src/utils/moodSummary.ts` | Mood headline and ordered totals |
| Create `src/components/mood/StreakStrip.tsx`, `MoodSky.tsx`, `MoodTotals.tsx` | The three new parts of Mood history |
| Create `src/utils/journalPrompt.ts` | Journal question and starting points |
| Modify the four screens, `moodHistoryService.ts`, `moodInsights.ts`, `staticPaths.ts`, `CrisisResourceLine.tsx` | As each task says |

---

### Task 0: Branch

- [ ] **Step 1:** Run `git switch -c feat/main-screens main`. The untracked spec and plan files come along. Expected: `Switched to a new branch`.
- [ ] **Step 2:** Run `npx jest --silent` and `npx tsc --noEmit -p tsconfig.json` at the same time. Expected: both pass. (On `feat/android-lantern-widget` it was 94 suites, 1,737 tests; `main` is 11 commits behind, so its count may be lower. Record it.)
- [ ] **Step 3:** Commit `docs/superpowers/specs/2026-12-22-duas-and-main-screens*` and this plan: `docs: duas and main screens design, main screens plan`.

---

### Task 1: Shared header and tabs

**Files:** Create `src/components/MainScreenHeader.tsx`, `src/components/UnderlineTabs.tsx`. Test `src/components/__tests__/UnderlineTabs.test.tsx`.

**Interfaces, produces:**
```ts
export function MainScreenHeader(p: { eyebrow: string; title: string; note?: string; right?: React.ReactNode }): JSX.Element
export interface UnderlineTab<K extends string> { key: K; label: string; count?: number }
export function UnderlineTabs<K extends string>(p: { tabs: UnderlineTab<K>[]; active: K; onChange: (k: K) => void }): JSX.Element
```

- [ ] **Step 1: Failing test**
```tsx
const tabs = [{ key: 'saved', label: 'Saved', count: 2 }, { key: 'surahs', label: 'Surahs', count: 114 }];
it('announces name, count and selection, and is big enough to tap', () => {
  const onChange = jest.fn();
  const { getByLabelText } = render(<UnderlineTabs tabs={tabs} active="saved" onChange={onChange} />);
  expect(getByLabelText('Saved, 2').props.accessibilityState).toEqual({ selected: true });
  const surahs = getByLabelText('Surahs, 114');
  expect(StyleSheet.flatten(surahs.props.style)).toMatchObject({ minWidth: 44, minHeight: 44 });
  fireEvent.press(surahs);
  expect(onChange).toHaveBeenCalledWith('surahs');
});
it('leaves a zero count out of the label', () => {
  const { getByLabelText } = render(<UnderlineTabs tabs={[{ key: 'done', label: 'Done', count: 0 }]} active="done" onChange={() => {}} />);
  getByLabelText('Done');
});
```
- [ ] **Step 2:** `npx jest UnderlineTabs`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both. Header: eyebrow `Typography.sizes.detail`, bold, `letterSpacing` 2, `Colors.accent.primary`; title `Typography.sizes.hero`, `fonts.serif`, `accessibilityRole="header"`; note `sizes.small`, `Colors.text.secondary`. Tabs: a wrapping row, gap `Spacing.xl`, role `tab`, 2-point gold underline on the active tab, no `numberOfLines`, no sliding indicator.
- [ ] **Step 4:** `npx jest UnderlineTabs`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: shared main-screen header and tabs`.

---

### Task 2: The arch corridor

**Files:** Create `src/utils/journeyCorridor.ts`, `src/components/JourneyCorridor.tsx`. Test `src/utils/__tests__/journeyCorridor.test.ts`, `src/components/__tests__/JourneyCorridor.test.tsx`.

**Interfaces, produces:**
```ts
export type ArchState = 'done' | 'today' | 'ahead';
export interface Arch { d: string; state: ArchState; depth: number } // depth 0 (nearest) to 1
export const CORRIDOR = { width: 342, height: 250 };
export function corridorArches(total: number, done: number): Arch[];
export function JourneyCorridor(p: { total: number; done: number }): JSX.Element
```

- [ ] **Step 1: Failing tests**
```ts
it('has one arch per day: done, then today, then ahead', () => {
  expect(corridorArches(7, 5).map((a) => a.state)).toEqual(['done','done','done','done','done','today','ahead']);
  expect(corridorArches(14, 1)).toHaveLength(14);
});
it('has no today arch when every day is done', () => {
  expect(corridorArches(7, 7).every((a) => a.state === 'done')).toBe(true);
});
it('clamps impossible progress', () => {
  expect(corridorArches(7, 9)).toEqual(corridorArches(7, 7));
  expect(corridorArches(7, -1)[0].state).toBe('today');
});
it.each([1, 7, 10, 14, 30])('draws %i days without NaN', (n) => {
  corridorArches(n, 0).forEach((a) => { expect(a.d).not.toContain('NaN'); expect(a.depth).toBeLessThanOrEqual(1); });
});
```
```tsx
it('reads as one line', () => {
  render(<JourneyCorridor total={7} done={5} />).getByLabelText('5 of 7 days done');
});
```
- [ ] **Step 2:** `npx jest ourneyCorridor`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement the geometry. The scale rule is from the approved drawing and is not derivable from the tests:
```ts
const k = total <= 7 ? 0.76 : 0.872; // each arch relative to the one before
// arch i: q = k**i; width w = 318*q centred on x=171; top y = 158 - 146*q; height h = 238*q
// path, with X(u)=left+w*u, Y(v)=top+h*v:
// M X0 Y1 V Y.5 C X0 Y.24, X.3 Y.16, X.5 Y0 C X.7 Y.16, X1 Y.24, X1 Y.5 V Y1 Z
```
  Export the same path builder for the light at the end: the last arch at 0.74 of its size.
- [ ] **Step 4:** Implement `JourneyCorridor` with `react-native-svg`, `viewBox="0 0 342 250"`, `width="100%"`, `aspectRatio` 342/250. Colours, as named constants: done fill from `rgb(14,70,60)` to `rgb(40,140,108)` by depth, stroke `#8FF0CB`; today fill `#0D2C30`, stroke `#FFF1C4`; ahead fill `#0A2229`, stroke `#3B6A68`; light `#FFF1C4`. The wrapper is `accessible` with the label; the drawing itself has no labels. No animation.
- [ ] **Step 5:** `npx jest ourneyCorridor`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: journey corridor of arches`.

---

### Task 3: Journeys screen

**Files:** Create `src/utils/journeyShelf.ts`, `src/constants/support.ts`, `src/components/journeys/{FeaturedJourney,JourneyRow,HopeJourneyCard}.tsx`. Modify `src/screens/PathsScreen.tsx`, `src/data/staticPaths.ts:657`, `src/components/CrisisResourceLine.tsx:29`, `scripts/verify-render-hazards.mjs:91`. Test `src/utils/__tests__/journeyShelf.test.ts`, `src/screens/__tests__/PathsScreen.test.tsx`; replace `PathsScreen.journeyCard.test.tsx` with `src/components/journeys/__tests__/JourneyRow.test.tsx`.

**Interfaces**
- Consumes: Tasks 1 and 2; `getJourneyAccess`, `compareExploreOrder`, `getPathVisual`, `PathsService.getLastOpenedPath()` (the pointer Home uses, read on each focus).
- Produces:
```ts
export const HOPE_PATH_ID = 'path_hope_after_crisis';
export const HELPLINE_URL = 'https://findahelpline.com'; // src/constants/support.ts
export function splitShelf<P extends { id: string }>(paths: P[], progress: UserPathProgress[], opts: { feature: boolean; lastOpenedId?: string | null }):
  { featured: P | null; rows: P[]; hope: P | null };
export function journeyProgressLine(done: number, total: number, isCompleted: boolean): string;
```

- [ ] **Step 1: Failing tests for the rules**
```ts
it('features the journey last opened, else the newest started, as Home does', () => {
  const two = [prog('a', 100), prog('b', 200)];
  const pick = (lastOpenedId: string | null) => splitShelf([{ id: 'a' }, { id: 'b' }], two, { feature: true, lastOpenedId });
  expect(pick('a').featured?.id).toBe('a');
  expect(pick('gone').featured?.id).toBe('b');
  expect(pick(null).rows.map((r) => r.id)).toEqual(['a']);
});
it('never features or lists Holding On to Hope', () => {
  const s = splitShelf([{ id: HOPE_PATH_ID }], [prog(HOPE_PATH_ID, 300)], { feature: true });
  expect(s).toEqual({ featured: null, rows: [], hope: { id: HOPE_PATH_ID } });
});
it('features nothing when asked not to, and keeps the given order', () => {
  expect(splitShelf([{ id: 'b' }, { id: 'a' }], [], { feature: false }).rows.map((r) => r.id)).toEqual(['b', 'a']);
});
it('words progress plainly', () => {
  expect(journeyProgressLine(4, 7, false)).toBe('4 of 7 days done');
  expect(journeyProgressLine(14, 14, false)).toBe('All 14 days done. Ready to finish');
  expect(journeyProgressLine(7, 7, true)).toBe('All 7 days done');
});
```
  `prog(id, startDate)` is a local helper returning a `UserPathProgress`.
- [ ] **Step 2: Failing tests for the pieces.** `JourneyRow` keeps the two PREMIUM-badge tests from the old file, with its props (`path, isLocked, statusLabel, proLocked, userProgress, onPress`), and adds: a locked row's label contains `locked, free from nov 12` when `statusLabel` is `Free from Nov 12`. `HopeJourneyCard`:
```tsx
it('shows no count and reaches a person in one tap', () => {
  const { queryByText, getByText, getByRole } = render(<HopeJourneyCard onOpen={onOpen} />);
  getByText('Holding On to Hope'); getByText('For when life feels too heavy. Go at any pace.');
  expect(queryByText(/of 7|day/i)).toBeNull();
  fireEvent.press(getByRole('link', { name: 'Talk to someone now' }));
  expect(Linking.openURL).toHaveBeenCalledWith(HELPLINE_URL);
  expect(onOpen).not.toHaveBeenCalled();
});
```
- [ ] **Step 3: Failing screen tests** in `PathsScreen.test.tsx`, reusing the old test's mocks but with `getAllPaths`/`getAllProgress` returning fixtures and `useFocusEffect` running its callback in an effect: opens on Active when a journey is under way and on Explore when none is; Active shows the first 3 rows and `Show 2 more` when 5 are listed, and pressing it shows all 5; a search shows every match with no "Show more"; pressing a Pro-locked row navigates to `Support` and a "Coming soon" row does not navigate.
- [ ] **Step 4:** `npx jest journeyShelf JourneyRow HopeJourneyCard PathsScreen`. Expected: FAIL, modules not found.
- [ ] **Step 5:** Implement `journeyShelf.ts`, `support.ts` (and import it in `CrisisResourceLine`), then the three components. `FeaturedJourney`: green box (border `#1F5A50`, gradient `#0C2C30` to `#0A2128`), corridor on top, icon and `path.title`, next undone day's title below it, `journeyProgressLine`, and a "Continue" button. `JourneyRow`: bare icon in the journey's colour, serif title, one line (progress; or `path.target || path.theme` when not started; or `statusLabel` when locked), chevron only when it opens, hairline between rows. An unlocked "Pro early access" row keeps that label.
- [ ] **Step 6:** Rework `PathsScreen`. Tabs in the order Active, Explore, Done. The first progress load sets the opening tab once; later focus reloads never move it. Header holds a search icon that opens the existing search field. Keep `FlatList` and its bounds, `accessFor`, `onPathSelected`, `tabFilteredPaths`, the counts and the empty states. The featured journey is the list header on Active only, and only when not searching; the hope card is the list footer of whichever tab holds that journey. Delete `JourneyCard`, its entrance animation, `FilterBar` and the uppercase titles. Replace the header stars and per-card mandalas with one `AnimatedMandala`.
- [ ] **Step 7:** In `staticPaths.ts` (CRLF, one line) set `title: 'Holding On to Hope'`. Keep the id. Paths are read from this file, not the database, so no `SEED_VERSION` bump. Remove the `JourneyCard-entrance` entry from `verify-render-hazards.mjs`.
- [ ] **Step 8:** Run together: `npx jest journeyShelf JourneyRow HopeJourneyCard PathsScreen widgetService`, `npx tsc --noEmit -p tsconfig.json`, `node scripts/verify-render-hazards.mjs`. Expected: all pass, and `grep -rn "Suicidal Thoughts" src` prints nothing.
- [ ] **Step 9:** Commit `feat: Journeys as a corridor of arches`.

---

### Task 4: Mood history data

**Files:** Create `src/utils/moodSummary.ts`. Modify `src/services/moodHistoryService.ts` (`MoodStats`, `computeStats`), `src/services/moodInsights.ts:298`. Test `src/utils/__tests__/moodSummary.test.ts`, and the existing `moodHistoryService.test.ts` and `moodInsights.test.ts`.

**Interfaces, produces:**
```ts
// added to MoodStats: Sunday to Saturday of the current local week
loggedThisWeek: boolean[];
export function orderedMoodTotals(counts: Record<string, number>): { mood: string; label: string; days: number }[];
export function moodHeadline(counts: Record<string, number>): string | null;
```

- [ ] **Step 1: Failing tests**
```ts
expect(moodHeadline({ Hopeful: 16, Calm: 14, Sad: 5 })).toBe('Mostly hopeful, then peaceful');
expect(moodHeadline({ Hopeful: 4 })).toBe('Mostly hopeful');
expect(moodHeadline({ Sad: 5, Hopeful: 5 })).toBe('Mostly hopeful and sad'); // a tie is not ranked; A to Z
expect(moodHeadline({ Sad: 2, Hopeful: 2, Calm: 2 })).toBe('A mix of feelings');
expect(moodHeadline({ Sad: 5, Calm: 2, Tired: 2 })).toBe('Mostly sad'); // tied second place is left out
expect(moodHeadline({})).toBeNull();
expect(orderedMoodTotals({ Calm: 1, Hopeful: 3 })[0]).toEqual({ mood: 'Hopeful', label: 'Hopeful', days: 3 });
```
  In `moodHistoryService.test.ts`: with `now` a Tuesday and check-ins on that Tuesday, the Monday and the Saturday before, `loggedThisWeek` is `[false, true, true, false, false, false, false]`; the empty-stats expectation gains seven `false`. In `moodInsights.test.ts` replace every `Shukr Champion` with `Days of Gratitude`.
- [ ] **Step 2:** `npx jest moodSummary moodHistoryService moodInsights`. Expected: FAIL on the new expectations only.
- [ ] **Step 3:** Implement. Ties sort A to Z by label (`moodLabel`). Build the week from local dates with `formatDateYMD`. Rename the insight title and the two comments that name it; its text and ranking stay.
- [ ] **Step 4:** Same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat: mood headline, week dots data, calmer insight title`.

---

### Task 5: Mood history screen

**Files:** Create `src/components/mood/{StreakStrip,MoodSky,MoodTotals}.tsx`. Modify `src/screens/MoodHistoryCalendarScreen.tsx`. Test `src/components/mood/__tests__/MoodSky.test.tsx`, `src/screens/__tests__/MoodHistoryCalendarScreen.test.tsx`.

**Interfaces**
- Consumes: Tasks 1 and 4; `useAuth()` (`user`, `isGuest`).
- Produces:
```ts
export function StreakStrip(p: { streak: number; loggedThisWeek: boolean[] }): JSX.Element
export function MoodSky(p: { year: number; month: number; entries: Record<string, MoodDayEntry>; today: string;
  windowDays: number; selected: string | null; onSelect: (date: string) => void }): JSX.Element
export function MoodTotals(p: { counts: Record<string, number> }): JSX.Element
```

- [ ] **Step 1: Failing `MoodSky` tests:** a day with a Calm entry has label `December 4, Peaceful`; today with an entry ends `, today`; a day outside `windowDays` says `December 1, locked — needs Sakina Pro`, is disabled, shows no mood in its label even when it has an entry, and does not call `onSelect`; a day with no entry is disabled.
- [ ] **Step 2: Failing screen tests**, with services mocked: signed in shows `Private to your account`, a guest shows `Stays on this phone`, and neither shows `Encrypted`; the title is `Your heart in December` and follows the month arrows; `2-day streak` shows and `Finding Rhythm`, `Top Mood` and `%` do not; a free user sees `Mostly hopeful, then peaceful`, `Across the 67 days you have checked in`, a mood key and the Pro card, but no per-mood day counts; a Pro user sees `16 days` for Hopeful and no separate key; with zero days the existing "start reflecting" invitation shows and no headline; `Read again` opens today's detail.
- [ ] **Step 3:** `npx jest MoodSky MoodHistoryCalendarScreen`. Expected: FAIL.
- [ ] **Step 4:** Implement the three components. `StreakStrip`: green box, moon icon, `N-day streak` (at 0: `Check in today to begin`), seven Sunday-first dots; read as one line, `2-day streak, checked in 2 days this week`. `MoodSky`: seven columns, a four-point star in `MoodColors[mood].accent` over the date, a small dot for empty days, a lock look for locked days, a cream ring for the selected day. `MoodTotals`: one bar split by `flex: days`, hidden from the screen reader, then a wrapping two-column list of name and `16 days` or `1 day`.
- [ ] **Step 5:** Rework the screen in this order: back button, header (note: `8 days checked in, one star each.` plus the privacy line; one star is one day, however many check-ins), `StreakStrip`, month arrows with `MoodSky`, `HistoryWindowNotice`, today's row, day detail, headline, `MoodTotals` or the Pro card, insights. Keep `loadData`, the focus refresh, pull to refresh, every window check and the whole day-detail card. Insights become plain text rows without boxes. Delete `ProgressRing`, `getStreakInfo`, the hero card with its quote, the local `TwinklingStar`, and the header and content fade-ins. In the Pro card change `Comprehensive Mood Distribution` to `How often you feel each mood`.
- [ ] **Step 6:** Run `npx jest MoodSky MoodHistoryCalendarScreen deepLinkAfterOnboarding`, `npx tsc --noEmit -p tsconfig.json` and `node scripts/verify-render-hazards.mjs` together. Expected: PASS.
- [ ] **Step 7:** Commit `feat: Mood history as a night sky`.

---

### Task 6: Journal

**Files:** Create `src/utils/journalPrompt.ts`. Modify `src/screens/ReflectionHistoryScreen.tsx`. Test `src/utils/__tests__/journalPrompt.test.ts`, `src/screens/__tests__/ReflectionHistoryScreen.test.tsx`.

**Interfaces**
- Consumes: `MainScreenHeader`; `moodHistoryService.getMoodCalendar(year, month)`.
- Produces:
```ts
export function journalQuestion(todayMood: Mood | null): string;
export interface JournalStart { key: 'grateful' | 'asking' | 'blank'; label: string; title: string }
export const JOURNAL_STARTS: JournalStart[];
```

- [ ] **Step 1: Failing tests for the wording**
```ts
expect(journalQuestion('Lonely')).toBe('You felt lonely today. What would you like to tell Allah about it?');
expect(journalQuestion('Calm')).toBe('You felt peaceful today. What would you like to tell Allah about it?');
expect(journalQuestion(null)).toBe('What would you like to tell Allah today?');
expect(JOURNAL_STARTS.map((s) => [s.label, s.title])).toEqual([
  ['Something I am grateful for', 'Something I am grateful for'],
  ['Something I am asking for', 'Something I am asking for'],
  ['A blank page', '']]);
```
- [ ] **Step 2: Failing screen tests:** shows `Stays on this phone` and not `Encrypted`; with today's mood Guilty, `Start writing` opens the sheet with `GUILTY` selected; if the mood lookup rejects, the general question shows and past entries still load; coming back to the tab reloads the question; when `insertFreeformReflection` rejects, the sheet stays open, keeps the text and shows `This could not be saved. Your words are still here. Please try again.`; closing the sheet with text and then pressing `Something I am asking for` keeps the first text and title; with no entries the old "Your journal is empty" is gone and the lit page is the empty state.
- [ ] **Step 3:** `npx jest journalPrompt ReflectionHistoryScreen`. Expected: FAIL.
- [ ] **Step 4:** Implement `journalPrompt.ts`, then the screen:
  - The list header is the lit page (question in serif, two decorative ruled lines, gold `Start writing` button; the page itself opens the sheet too), then `Or begin with` and the three rows.
  - `NewReflectionModal` gains `start: { title: string; mood?: Mood }`. It applies `start` on opening only when title and body are both empty.
  - `onSave` returns `Promise<boolean>`. The sheet clears and closes only on `true`; while saving, the button is disabled so a double tap cannot save twice.
  - `SHEET_MOODS` gains `{ id: 'Guilty', label: 'GUILTY' }`.
  - Load on every focus, not only on mount. Today's mood loads separately from the entries, so one failing cannot hide the other.
  - Entries keep their data, order, detail view and `HistoryWindowNotice`. They become quiet rows (title, date, up to three lines, source) with hairlines, no tinted boxes and no entrance animation.
  - Purple `COMPOSE_ACCENT` goes: its only reason was the old card. The sheet's default colour becomes gold; a chosen mood still colours it.
- [ ] **Step 5:** Run `npx jest journalPrompt ReflectionHistoryScreen` and `npx tsc --noEmit -p tsconfig.json` together. Expected: PASS.
- [ ] **Step 6:** Commit `feat: Journal opens with a question, and never loses unsaved words`.

---

### Task 7: Library, Saved tab

**Files:** Modify `src/screens/LibraryScreen.tsx`. Test `src/screens/__tests__/LibraryScreen.test.tsx`.

**Interfaces:** Consumes Task 1.

- [ ] **Step 1: Failing tests**, with repositories mocked:
  - A saved verse of 2,000 characters renders its Arabic and translation with `numberOfLines` undefined, without a tap.
  - Arabic text has `accessibilityLanguage="ar"` and `writingDirection: 'rtl'`.
  - An entry with empty Arabic renders its translation and no empty Arabic line.
  - A verse saved in an earlier year shows the year (`Saved 23 Sep 2025`); one from this year does not (`Saved 11 Dec`).
  - Tabs read `Saved, 2` and `Surahs, 114`, and there is no `Duas` tab.
  - The header's search button opens Surahs with the search field shown; the field is not on the Saved tab.
  - With nothing saved, `Browse All Surahs` still opens the Surahs tab.
- [ ] **Step 2:** `npx jest LibraryScreen`. Expected: FAIL.
- [ ] **Step 3:** Implement. Header `YOUR LIBRARY` / `Sacred Words` with a search icon, `UnderlineTabs` pinned, then the lists. `SavedVerseCard` becomes `SavedVerse`: no box, no tap, no animation; centred `Typography.fonts.arabic` at size 28 with line height 56, serif translation at `sizes.body`, gold source, `Saved 11 Dec`, and a thin rule with a small star between verses. Keep both sources, the merge order, focus reload and `FlatList`; add `initialNumToRender={6}`, `windowSize={7}`. The Surahs list, download banner and Continue Reading stay as they are. Remove the tab spring and header fade.
- [ ] **Step 4:** Run `npx jest LibraryScreen` and `npx tsc --noEmit -p tsconfig.json` together. Expected: PASS.
- [ ] **Step 5:** Commit `feat: Library shows saved verses in full`.

---

### Task 8: Check the whole change

- [ ] **Step 1:** Run together: `npx jest --silent`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, `node scripts/verify-render-hazards.mjs`, `RH_INJECT=1 node scripts/verify-render-hazards.mjs`. Expected: all exit 0, no fewer suites than Task 0 apart from the replaced one.
- [ ] **Step 2:** `grep -rnE "Encrypted|Never shared" src/screens`. Expected: no line on Mood history or Journal.
- [ ] **Step 3:** On a phone, compare each screen with `mockup/main-screens.png`, then check: a small phone and an older Android phone, largest text size, Reduce Motion on, screen reader on the tabs, corridor and calendar, a guest, a free account with locked days, a Pro account, a 14-day journey, a very long saved verse, and an empty journal. Record what was and was not checked.
- [ ] **Step 4:** Fix what that finds, each with a test where a test can catch it. Commit.

## Calls made in this plan

- **Pro limits do not move.** The mockup shows mood totals to everyone; today they are Pro. Free users get the headline and days checked in, which replaces the free "Top Mood" and "Total Days". "Positive %" goes for everyone.
- **The Bukhari 39 quote** leaves with the streak card.
- **Both weeks start on Sunday.** The mockup's streak dots start on Monday and its calendar on Sunday.
- **"8 days checked in"**, not "8 check-ins", because the calendar shows one star per day.
- **Month arrows stay**, although the mockup leaves them out.
- **The featured title is the journey's name,** with the next day's title below it.
- **Overlap:** the separate "Quicken slow reveals and honour Reduce Motion" task touches these same screens. Run it after this, and leave these four out of it.
