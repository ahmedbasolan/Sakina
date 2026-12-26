# Livelier Screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The journey page, Journeys list, Surahs, Saved and Journal each get one lit feature, and the five faults seen on the phone are fixed.

**Architecture:** Everything is drawn from the two shapes the app already has, `archPath` and `JourneyCorridor`. New pieces are small components; the screens only swap their dull parts for them. The Quran reader gets a text tidier and a solid base under its controls.

**Tech Stack:** React Native `StyleSheet`, core `Animated`, `react-native-svg`, Jest with `@testing-library/react-native`. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md`, section 4.8. Look: `mockup/AliveJourney`, `AliveDone`, `AliveJourneys`, `AliveSurahs`, `AliveSaved`, `AliveJournal`, `AliveColours` (`.dc.html`).

**Build this before Part 3** (`2026-12-23-home-and-after-mood.md`), which reuses `ArchFrame`'s `sky` look from Task 1.

## Global Constraints

- One lit feature per screen. No other glow, box or arch is added.
- Quran text is never typed, edited, shrunk or clamped: no `numberOfLines` on a verse, and saved Arabic stays at its current size or larger.
- Each journey uses its own colour from `pathVisuals.ts`, everywhere it leads a screen. Never a fixed green. In rows the colour stays inside the arch. The Hope journey (`HOPE_PATH_ID`) shows no count, tick, corridor or "days done" anywhere, and always offers "Talk to someone now".
- Colours, spacing and type come from `DesignSystem.ts`, plus the tones `journeyTones` mixes from a journey's colour. Text contrast is at least 4.5:1, locked days included.
- Buttons use `PressScale`. Controls are at least 44 by 44. Nothing clips at the largest text size.
- Arches and corridor are hidden from the screen reader, except the corridor's one line. Progress is always in words too.
- No new loops or entrances. The mandala is not on the journey page.
- Long lists stay `FlatList`. Keep each file's line endings.
- Commits end with `Co-Authored-By: Weave Router <router@weaveos.com>`.

## Review Focus

1. A journey with all days done but not finished ("Ready to finish"): the page still offers its last day, not the finished message.
2. The Hope journey opened from any route: no count, no ticks, and the helpline above the first lesson.
3. Searching surahs: results come first, with no large arch pushing them down.
4. A long saved verse at the largest text size as the newest one: the arch grows and every word shows.
5. The last line of a long Context: it can be scrolled clear of the reader's controls, with a phone's button bar and with gestures.

## Not in this plan

- Al-Fatihah's full page, the Duas tab, Home and Mood history.
- Ibn Kathir's text is shortened by the app (`compactTafsir`) in ways this does not change.

---

### Task 0: Branch

- [ ] `git switch -c feat/livelier-screens feat/dua-screens`, commit the design update, mockups and both plans, and record a full green `npx jest`.

### Task 1: Shared pieces

**Files:** create `src/components/journeys/ProgressArch.tsx`, `src/components/HelplineLink.tsx`; `src/utils/journeyTones.ts`; modify `src/components/duas/ArchFrame.tsx`, `src/components/JourneyCorridor.tsx`, `src/components/journeys/FeaturedJourney.tsx`, `src/components/journeys/HopeJourneyCard.tsx`; tests beside each

**Produces:**
- `ArchFrame` prop `sky?: boolean`: almost clear, soft gold light at the tip, thin gold outline.
- `<ProgressArch done total icon color size? />`: an arch filled with that colour from the floor to `done / total`, with a cream line on top. Empty at 0, full at `total`. `clampDone` guards the numbers.
- `<HelplineLink />`: the link and its "This could not open" line, moved out of `HopeJourneyCard` unchanged.
- `journeyTones(color: string): { accent; litTop; litBottom; ahead; box; boxEnd; border; ink }`, mixing the colour into night blue at 100, 52, 28, 9, 17, 7 and 42 percent; `ink` is `Colors.background.primary`.
- `<JourneyCorridor total done color />`: `color` is required, so no caller can fall back to green. Lit arches and outlines use its tones; today's outline, the beam and the light stay cream.
- `FeaturedJourney` takes box, border, icon and button from `getPathVisual(path.id).color`. Its fixed greens are deleted.

- [ ] **Step 1: Failing tests**
  - `ProgressArch`: fill height is 0 at 0 of 7, 2/7 of the arch at 2 of 7, full at 7 of 7 and at 9 of 7. Two on one screen use different gradient and clip ids (a shared id paints every arch like the first).
  - `ArchFrame sky` draws no solid fill; existing `ArchFrame` tests still pass.
  - For every declared journey colour: `ink` on `accent` and `accent` on night blue are at least 4.5:1.
  - `FeaturedJourney` for Marriage Seeker is red (`#F87171`) and for Salah Transformation emerald (`#10B981`), in box, corridor and button. When the top journey changes, so do all three.
  - `HopeJourneyCard`'s existing tests pass untouched.
- [ ] **Step 2:** Run `npx jest --coverage=false ProgressArch ArchFrame HopeJourneyCard journeyTones JourneyCorridor FeaturedJourney`. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS.
- [ ] **Step 4:** Commit `feat: the top journey takes its own colour`.

### Task 2: The journey page

**Files:** create `src/components/journeys/DayPath.tsx`; modify `src/screens/PathDetailScreen.tsx`; test `src/screens/__tests__/PathDetailScreen.test.tsx`, `DayPath.test.tsx`

**Consumes:** `JourneyCorridor({ total, done, color })`, `journeyTones`, `HelplineLink`, `journeyProgressLine`, `HOPE_PATH_ID`.
**Produces:** `<DayPath steps completedDays currentDay showProgress phases? onOpen />`: one small arch per day on a single line. Done: the journey's colour with a tick. Current: cream outline and number. Not open yet: number, muted title.

- [ ] **Step 1: Failing tests**
  - The corridor, button and day path use the journey's own colour, the same one as its card on Journeys.
  - Top to bottom: back, corridor, title, `path.target`, "1 of 14 days done", the next-lesson card (day, title, focus, one button), then the days.
  - The button says Begin at 0 days, Continue after that, and Finish when every day is done but `isCompleted` is false. It opens the same day as today.
  - Completed: "All 7 days done", "Every arch is open to you now. Come back to any day you need.", "Find another journey" (goes to Journeys), and nothing containing "remaining" or "current". Every day opens.
  - A day not open yet cannot be tapped, and its label says "not open yet". Focus text shows only on the next-lesson card.
  - `HOPE_PATH_ID`, at 0, 3 and 7 days: no corridor, no tick, no "days", and `HelplineLink` comes before the next-lesson card.
  - Kept: phase headings, "Leading: … · Change" and its sheet, the retry alert, and the refresh when returning from a lesson.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement: delete the ring, dots and lesson boxes. Run. Expected: PASS.
- [ ] **Step 4:** Commit `feat: the journey page is one lit path`.

### Task 3: The Journeys list

**Files:** modify `src/components/journeys/JourneyRow.tsx`, `src/utils/journeyShelf.ts`; tests `JourneyRow.test.tsx`, `journeyShelf.test.ts`, `PathsScreen.test.tsx`

- [ ] **Step 1: Failing tests**
  - A started row shows `ProgressArch` with its own numbers and colour; its text stays cream. `journeyProgressLine(0, 7, false)` is "Not begun yet"; 2 of 7, "Ready to finish" and "All 7 days done" are unchanged. The featured card at 0 days shows "Not begun yet" and its button says Begin.
  - Explore rows show an empty arch and keep their own line. Locked rows keep the lock and stay disabled. Premium and early-access labels are unchanged.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `feat: journey rows fill with light`.

### Task 4: Surahs

**Files:** create `src/components/library/ReadingArch.tsx`; modify `src/screens/LibraryScreen.tsx`; tests `ReadingArch.test.tsx`, `LibraryScreen.test.tsx`

**Produces:** `<ReadingArch surah={SurahEntry} verse={number | null} onPress />`. With a verse: "You stopped at verse 10 of 110", "Continue reading". With null: Al-Fatihah, "The Opening", "Start reading".

- [ ] **Step 1: Failing tests**
  - With saved progress the arch names that surah and verse (`verseIndex + 1`) and opens it. Without, it offers Al-Fatihah. It does not show until progress has loaded, so it never flips from one to the other.
  - With anything typed in the search box, no arch. Clearing the box brings it back.
  - Rows: number in a small arch, name in title case ("Al-Fatihah"), Arabic at 22. The last-read row still says "Last read".
  - **Fault:** a name with a space ("آل عمران", read from `SURAH_LIST`) is drawn with a non-breaking space and the simple break strategy, while search still finds it by the original text.
  - The download banner still shows, above the arch.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `feat: a lit way back into the Quran`.

The cut name is Android wrapping the second word onto a hidden line. That is the likely cause from the screenshot, not a proven one, so it stays on the phone checklist.

### Task 5: Saved verses

**Files:** modify `src/screens/LibraryScreen.tsx`; test `LibraryScreen.test.tsx`

- [ ] **Step 1: Failing tests**
  - Only the newest verse is inside `ArchFrame sky`; the others have a thin gold line at the side and no divider. One saved verse shows only the arch.
  - The longest verse in the app renders whole in the arch, with no `numberOfLines`.
  - A verse with no Arabic, only a translation, still looks right in the arch. The empty state is unchanged.
  - Saving a new verse and coming back moves the arch to it.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `feat: the newest saved verse sits in the light`.

### Task 6: Journal

**Files:** create `src/components/journal/JournalPage.tsx`; modify `src/screens/ReflectionHistoryScreen.tsx`; test `ReflectionHistoryScreen.test.tsx`

**Produces:** `<JournalPage question onStart starts onBegin />`: the lit arch with the question and "Start writing", then three small arches, each with an icon and its label.

- [ ] **Step 1: Failing tests**
  - No ruled lines. The question and button are inside the arch, and the whole arch still opens the editor.
  - The three starters keep their labels, order and titles. They stand in one row of three, and stack as full-width rows when `fontScale` is above 1.3 or the window is under 340 wide.
  - Past reflections, the history notice and every saving test from before still pass untouched.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `feat: the journal page is lit`.

### Task 7: The Quran reader's faults

**Files:** create `src/utils/tidyTafsir.ts`; modify `src/screens/SurahReaderScreen.tsx`; test `tidyTafsir.test.ts`, `SurahReaderScreen.controls.test.tsx`

**Produces:** `tidyTafsir(text: string): string`, applied after the HTML is stripped and before sentences are split. It changes marks and spaces only, never a word.

- [ ] **Step 1: Failing tests**, on the real quran.com entry for 1:1 saved as a fixture
  - "(the Cure).It is" becomes "(the Cure). It is". Backticks become apostrophes ("Abu Sa'id", "'All praise").
  - "3.5", "33:1-3", "e.g.", "..." and "ﷺ" are untouched. Removing all spaces, backticks and apostrophes from input and output gives the same text.
  - Two paragraphs with nothing between them do not join into one word.
  - The controls sit on a solid base that fades at its top edge, and the page's bottom space is the controls' measured height plus `Spacing.xl`, not a fixed 180.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `fix: the reader's context text and controls`.

### Task 8: Check everything

- [ ] **Step 1:** `npx jest`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, `verify-render-hazards` (both modes), `verify-journey-selftest`. Expected: all pass.
- [ ] **Step 2:** One independent review of the branch, one fix pass, then rerun Step 1.
- [ ] **Step 3:** Ask before making a new Android test build.

**On a real phone, not covered by tests:** Al-Imran's name in the list; the end of a long Context; scrolling Journeys with its filling arches on an older Android; largest text on all five screens; TalkBack on the journey page.
