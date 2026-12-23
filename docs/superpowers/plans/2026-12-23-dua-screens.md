# Dua Screens Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Someone can open Library, say or pick what they need, read a dua with its story, and keep it privately.

**Architecture:** The Duas tab is its own component inside `LibraryScreen`. The dua page and My duas are two root-stack screens. Kept duas live in one new SQLite table behind a small repository. All content and search rules come from Part 1 (`duaData.ts`, `duaSearch.ts`) and are not changed here.

**Tech Stack:** React Native `StyleSheet`, core `Animated`, `react-native-svg`, `expo-sqlite`, the app's `HapticsService`, Jest with `@testing-library/react-native`. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md`, sections 3.2 to 3.5, 3.7, 4.7 and 5. Look: `mockup/Duas.dc.html`, `Istikhara.dc.html`, `need-arches.png`. Where the mockup's search differs, `src/utils/duaSearch.ts` wins.

## Not in this plan

- Home's Ask Allah card, the page after a mood check-in, and the Mood history dua card. All three are Part 3; the last two share the mood-to-topic table.
- Any change to dua text, search words or helpline wording.

## Global Constraints

- **Duas stay hidden in store builds** until `DUAS_RELEASE=1 node scripts/verify-duas.mjs` exits 0. They show in development and in the preview test build.
- What someone types is never stored, logged, put in a route parameter, or sent anywhere, including error reports. The same goes for private notes: log the failure, never the text. `App.tsx` keeps PostHog's touch recording off (`captureTouches`), because it would send the words on whatever was tapped.
- Helpline cards appear at once with no motion, before any dua, and the lantern holds still.
- Results wait 450 ms after the last key. The search box takes at most 500 characters.
- Text comes from `duas.json` as it is. Never clip a dua: no `numberOfLines` on Arabic, translation or transliteration.
- Colours, spacing and type from `DesignSystem.ts`. The only new colours are the spec's approved arch colours: nine `NeedGlass` values, frame `#A88A35` and line text `#C9D2DA`. Dimmed dua words use `Colors.text.muted`.
- Buttons use the existing `PressScale`. Lanterns, stars and arch drawings are hidden from the screen reader.
- The app freezes a screen while another covers it (`freezeOnBlur`). Do not rely on a covered screen redrawing; reload when it comes back into focus.
- No mandala and no bottom bar on the dua page or My duas.
- Every control is at least 44 by 44. Nothing clips at the largest text size. `useReduceMotion` turns all motion off.
- A settled screen holds plain style numbers, not an `Animated.Value`.
- No completion effects, counts of progress, or promises. All stars look the same.
- Lists use `FlatList`. Keep each file's line endings. Commits end with `Co-Authored-By: Weave Router <router@weaveos.com>`.

## Review Focus

1. **Leaving straight after typing a note.** The words must be saved. Pinned in Task 5.
2. **Typing fast from a harmless phrase into a dangerous one, or back.** A new card shows at once and never with the old results under it. Going back to a harmless phrase clears it after the 450 ms pause. Pinned in Task 3.
3. **Tapping the helpline link with the keyboard open.** The first tap must open it, not just close the keyboard. Pinned in Task 3.
4. **Double-tapping Keep, or keeping a dua already kept from another topic.** One entry, first topic and note untouched. Pinned in Tasks 1 and 5.
5. **A kept dua whose id or topic no longer exists after an update.** My duas still opens. Pinned in Task 3.
6. **A note that could not be read.** Never show an empty note box over a saved note, or the next save would erase it. Pinned in Task 5.
7. **Someone else picking up the phone.** Leaving the Duas tab or Library clears the search box. Pinned in Task 3.

## Files

| File | Job |
|---|---|
| `src/constants/features.ts` (new) | `duasEnabled`, `DUAS_ENABLED` |
| `src/services/keptDuasRepository.ts` (new) | Read and write `kept_duas` |
| `src/components/duas/ArchFrame.tsx`, `src/utils/archPath.ts` (new) | The arch that grows with its content |
| `src/components/duas/CareCard.tsx`, `HelpRow.tsx` (new) | Helpline card and the row above results |
| `src/components/duas/DuasTab.tsx`, `NeedGrid.tsx`, `TopicCard.tsx` (new) | The Duas tab |
| `src/components/duas/DuaText.tsx`, `DuaWindows.tsx`, `KeptPanel.tsx` (new) | Parts of the dua page |
| `src/screens/DuaScreen.tsx`, `MyDuasScreen.tsx` (new) | The two screens |
| `src/utils/duaPage.ts` (new) | `splitRemarks`, `starSpots`, `resolveKept` |
| `LibraryScreen.tsx`, `MainNavigator.tsx`, `navigation/types.ts`, `tables.ts`, `operations.ts`, `DesignSystem.ts`, `eas.json`, `verify-local-wipe.mjs`, `CLAUDE.md` | Small edits |

---

### Task 0: Branch

- [ ] `git switch -c feat/dua-screens feat/dua-content`, then commit this plan. Record the starting `npx jest`, `tsc` and lint results.

### Task 1: Keep duas on the phone

**Files:** `tables.ts`, `operations.ts`, `keptDuasRepository.ts`, `verify-local-wipe.mjs`, `CLAUDE.md`; test `src/services/__tests__/keptDuasRepository.test.ts`

**Produces:**
```ts
export interface KeptDua { duaId: string; topicId: string; note: string; answered: boolean; keptAt: number }
export function getKeptDuas(): Promise<KeptDua[]>            // newest first
export function keepDua(duaId: string, topicId: string): Promise<void>
export function removeKeptDua(duaId: string): Promise<void>
export function setDuaNote(duaId: string, note: string): Promise<void>
export function setDuaAnswered(duaId: string, answered: boolean): Promise<void>
```

- [ ] **Step 1: Failing repository tests,** on a real in-memory database (`node:sqlite`, as in `contentStory.test.ts`), because a mock would not prove "keep twice, one row": kept duas come back newest first; keeping `musa` from `work`, adding a note, then keeping it from `debt` leaves one row with topic `work` and the note; `answered` returns as a boolean; removing deletes the row; a database error rejects and its logged text does not contain the note.
- [ ] **Step 2:** `localDataOwnership.test.ts` already proves a different account triggers the wipe and the same account does not, but it replaces the wipe with a stand-in. So the proof that `kept_duas` is emptied is the script in Step 3, and that file needs no change.
- [ ] **Step 3:** Add the table to `tables.ts`, which creates missing tables at every start, so no version bump. Add `'kept_duas'` to `PERSONAL` in `verify-local-wipe.mjs`, but not to the wipe yet. Run it. Expected: exit 1, naming `kept_duas` as still holding a row and absent from the wipe.
```sql
CREATE TABLE IF NOT EXISTS kept_duas (
  duaId TEXT PRIMARY KEY, topicId TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  answered INTEGER NOT NULL DEFAULT 0, keptAt INTEGER NOT NULL
);
```
- [ ] **Step 4:** Add it to `clearAllLocalUserData`. Write the repository with `dbQuery`; `keepDua` uses `INSERT OR IGNORE`.
- [ ] **Step 5:** Run the repository and ownership tests, `node scripts/verify-local-wipe.mjs` and `NO_WIPE=1 node scripts/verify-local-wipe.mjs`. Expected: all pass, both exit 0.
- [ ] **Step 6:** In `CLAUDE.md`, "seven personal tables" becomes eight. Commit `feat: store kept duas on the phone`.

### Task 2: Arch, glass colours and helpline pieces

**Files:** `features.ts`, `eas.json`, `DesignSystem.ts`, `archPath.ts`, `ArchFrame.tsx`, `CareCard.tsx`, `HelpRow.tsx`; tests beside each

**Produces:**
```ts
export function duasEnabled(dev: boolean, flag: string | undefined): boolean
export const DUAS_ENABLED: boolean
export const NeedGlass: Record<string, string>               // keyed by need id
export const NeedArch: { frame: '#A88A35'; line: '#C9D2DA' }
export function archPath(width: number, height: number): string
<ArchFrame glass?: string  lit?: boolean  style?>children</ArchFrame>
<CareCard kind={CareKind} />   <HelpRow />
```

- [ ] **Step 1: Failing tests**
  - `duasEnabled(false, undefined)` is false; `(true, undefined)` and `(false, 'preview')` are true.
  - `NeedGlass` has a colour for each id in `NEEDS` and no other, with the spec 3.2 values.
  - `archPath(100, 99)` and `archPath(300, 900)` have the same tip height rule, `min(0.36 × width, 64)`, so a tall arch is not stretched. Zero width returns `''`.
  - `CareCard` shows the title and body from `CARE_MESSAGES` for each kind, has a link "Find someone to talk to", and announces its title once.
  - If `Linking.openURL` rejects, both the card and the row show `findahelpline.com` as text.
  - `App.tsx` does not turn on `captureTouches`, and does not pass `autocapture` as plain `true`.
  - `HelpRow` reads "Carrying something heavy? Talk to someone, free and in confidence." and is at least 48 high.
- [ ] **Step 2:** Run them. Expected: FAIL, modules missing.
- [ ] **Step 3:** Implement. `DUAS_ENABLED = duasEnabled(__DEV__, process.env.EXPO_PUBLIC_DUAS)`. In `eas.json` add `"EXPO_PUBLIC_DUAS": "preview"` to the **preview** profile's `env` only. `ArchFrame` measures itself with `onLayout`, draws one SVG path behind its children, and pads the top by the tip height. Frame `NeedArch.frame`; glass fades from the tip to `Colors.background.secondary` as in spec 3.2.
- [ ] **Step 4:** Run the tests and `verify-render-hazards.mjs`. Expected: PASS, exit 0. Commit `feat: arch frame, need glass and helpline pieces`.

### Task 3: The Duas tab

**Files:** `duaPage.ts`, `DuasTab.tsx`, `NeedGrid.tsx`, `TopicCard.tsx`, `LibraryScreen.tsx`, `navigation/types.ts`; tests `duaPage.test.ts`, `DuasTab.test.tsx`, `LibraryScreen.test.tsx`

**Consumes:** Task 1 `getKeptDuas`; Task 2 pieces; `careFor`, `searchDuas`, `NO_MATCH_TOPIC_ID`, `NEEDS`, `topicsForNeed`.
**Produces:** routes `Dua: { topicId: string; duaId?: string }` and `MyDuas: undefined`; `<DuasTab kept={ResolvedDua[]} onOpenTopic={(topicId, duaId?) => void} onOpenMyDuas={() => void} header?={ReactNode} />`. `header` is Library's own header, passed in when large text makes it scroll with the page (`useHeaderPinned`).

Also in `src/utils/duaPage.ts`, because the tab's "last kept" and its number need it:
```ts
export interface ResolvedDua { kept: KeptDua; dua: Dua; topic: Topic }
export function resolveKept(rows: KeptDua[]): ResolvedDua[]
```

Top to bottom: lantern, "What is on your heart?", search box with placeholder "Say it your way: a job, debt relief…", the last kept dua with "My duas (n)" when any are kept, then the nine arches.

- [ ] **Step 1: Failing tests, with fake timers**
  - `resolveKept` skips an unknown dua, and uses the first topic holding the dua when the saved topic is unknown or no longer holds it. "My duas (n)" counts only what it returns.
  - Typing "job" shows no topics at 449 ms and Work at 450 ms, with the help row above it.
  - Every `crisis` and `unsafe` phrase in `search-phrases.json` shows its card with no timer advanced. Test this through one mounted tab, changing the text, so it stays fast.
  - From "job" results, typing "i want to die" removes Work at once and shows the crisis card first. The card is followed by "And when you are ready, these words are here too." and Worry, also at once. Deleting back to "job" keeps the card until the pause ends, then Work replaces it.
  - While a card shows, `SakinaLantern` gets `animated={false}`.
  - A troubled phrase with no match shows the Heavy card only after 450 ms. One rule for every card: it stays until the next results are ready, so it never blinks while someone types.
  - The help row shows as soon as there is text and no card, before any results. Emptying the box removes the card, row and results at once.
  - The scroll view has `keyboardShouldPersistTaps="handled"`.
  - Focusing the search box scrolls it to the top, so a card is not hidden behind the keyboard on a small phone.
  - No match shows "We don’t have duas matched to those words yet. You can still ask Allah in your own words, in any language.", the help row, and "Read a dua for any need", which opens `NO_MATCH_TOPIC_ID`.
  - Text pasted beyond 500 characters is cut to 500.
  - Family opens a list of Children and Parents with "All needs" to go back, and the Android back button does the same, but only while Library is the screen in front. Forgiveness opens its topic directly.
  - Leaving Library or changing to Saved or Surahs clears the search text. Opening a dua and coming back keeps it.
  - Opening a topic passes only `topicId` and `duaId`.
  - Need arches: three columns at text scale 1, two from 1.3, one from 1.8.
  - On the Duas tab, Library's header has no "Search surahs" icon. With large text the header scrolls with the tab.
  - Library shows the Duas tab when `DUAS_ENABLED`, and only Saved and Surahs when not. The existing test "has Saved and Surahs tabs with counts, and no Duas yet" becomes the switched-off case; every other existing Library test passes unchanged except for a stand-in for `keptDuasRepository`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run `careFor` on every change. If it finds something, call `searchDuas` at once; otherwise call it in a 450 ms timer that is cleared on each change and on unmount. The back button listener is added and removed with `useFocusEffect`. Clear the text in `useFocusEffect`'s cleanup, which runs when Library loses focus, and cancel the timer there too. A ref set just before opening a dua skips that clear, and is reset when focus returns. The box sets `autoComplete="off"` and `importantForAutofill="no"`. Announce the number of results, or the card's title, to the screen reader. Library loads kept duas every time it comes into focus; if that fails, it shows a plain "My duas" link with no number. The page ends with `Layout.tabBarClearance`. `UnderlineTabs` already keeps tabs at least 44 wide.
- [ ] **Step 4:** Run both files. Expected: PASS. Commit `feat: add the Duas tab to Library`.

### Task 4: The dua page

**Files:** `duaPage.ts`, `DuaText.tsx`, `DuaWindows.tsx`, `DuaScreen.tsx`, `MainNavigator.tsx`; tests `duaPage.test.ts`, `DuaScreen.test.tsx`

**Produces:** `splitRemarks(text: string, lang: 'ar' | 'en'): { text: string; dim: boolean }[]`

Order: back, small still lantern with need and topic, three windows, why this dua fits, steps if any, the dua in an `ArchFrame`, Keep, "Read another: {label}", "The story behind it", then "Sakina grouped these three by meaning. It is not a set or an order from the Sunnah."

- [ ] **Step 1: Failing tests**
  - `splitRemarks` on Istikhara dims exactly three Arabic parts (between `ـ` marks) and three English parts (in round brackets, not `[that]`). Joining the parts gives back the original text exactly.
  - Only a dua with `steps` is split. `anas` also has round brackets, and its words stay undimmed.
  - The page shows `arPre` and `enPre` dimmed but present, the full `ar` and `en`, source, grade and transliteration with none of them limited in lines.
  - `transliteration: null` shows no empty label. Empty `after` or `note` shows no heading.
  - Istikhara shows "How to pray it" and its three steps before the Arabic. Its English is 18 or larger.
  - From text scale 1.3 the three windows stack in one column.
  - The open window is announced as selected. Changing window shows the other dua and scrolls to the top.
  - "Read another" goes round all three. Opening with a `duaId` starts on that dua. An unknown `duaId` starts on the first; an unknown `topicId` goes back.
  - Arabic carries `accessibilityLanguage="ar"`.
  - With Reduce Motion, the new dua is fully visible at once. Tapping two windows quickly ends on the second at opacity 1.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Register `Dua` in `MainNavigator`, and add a stand-in for the new screen to `deepLinkAfterOnboarding.test.tsx`, which lists every screen. Window light 300 ms and text fade 200 ms; stop a running animation before starting another, and use plain opacity once finished.
- [ ] **Step 4:** Run. Expected: PASS. Commit `feat: add the dua page`.

### Task 5: Keep, note and answered

**Files:** `KeptPanel.tsx`, `DuaScreen.tsx`; test `KeptPanel.test.tsx`

**Consumes:** Task 1's repository.
**Produces:** `<KeptPanel duaId topicId />`

- [ ] **Step 1: Failing tests**
  - "Keep this dua" becomes "Kept in My duas", with "In your own words (private)" and "Mark as answered" directly under it, plus one light haptic through `HapticsService`. Two quick taps call `keepDua` once.
  - Until the saved state has been read, the button is disabled. If reading fails, the page says "Your saved duas could not be opened." with Try again, and shows no note box.
  - If keeping fails, the button returns to "Keep this dua" with "This could not be saved. Please try again."
  - A note saves 600 ms after typing stops, and at once when the page closes, the window changes or the app goes to the background, under the dua it was written for.
  - If a note fails to save, the words stay in the box with "Not saved yet" and a Try again button.
  - "Mark as answered" becomes "Answered, alhamdulillah" and can be undone. If that fails to save, the label goes back and the same "could not be saved" line shows.
  - Removing a dua cancels a waiting note save.
  - Tapping "Kept in My duas" with no note removes it. With a note, saved or still being typed, it asks "Remove this dua? Your private note will be deleted too." with Keep it and Remove.
  - With Reduce Motion there is no star animation. Without it, one star settles in 400 ms.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement, then run. Expected: PASS. The page uses `KeyboardAvoidingView` and `keyboardShouldPersistTaps="handled"`, as `ReflectionLayer` does. Commit `feat: keep a dua with a private note`.

### Task 6: My duas

**Files:** `duaPage.ts`, `MyDuasScreen.tsx`, `MainNavigator.tsx`; tests `duaPage.test.ts`, `MyDuasScreen.test.tsx`

**Produces:** `starSpots(count: number, width: number): { x: number; y: number }[]`. **Consumes:** `resolveKept` from Task 3.

- [ ] **Step 1: Failing tests**
  - `starSpots` returns at most 10, always the same for the same input, each at least 44 apart at a width of 272 (a 320-wide phone).
  - 12 kept duas show 10 stars and 12 list rows. All stars have the same style, answered or not. The stars are hidden from the screen reader.
  - A star and its row both open the dua in the topic it was kept from. A row shows the title, the full note, "Kept from Work" and, if answered, "· Answered".
  - Empty: "Your sky is waiting. Open a dua and tap Keep this dua."
  - A failed load says "Your duas could not be opened. Please try again." with a button. It never shows the empty message.
  - The page says "Private, on this phone only."
  - The list reloads each time the page comes into focus, so a dua removed on its own page is gone.
  - Only a dua kept since My duas was last open, in the same run of the app, fades in over 400 ms. Nothing fades with Reduce Motion or after a restart.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement and register `MyDuas`, with its stand-in in `deepLinkAfterOnboarding.test.tsx`. Run. Expected: PASS. Commit `feat: add My duas`.

### Task 7: Check everything

- [ ] **Step 1:** Run together: `npx jest`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, `verify-duas.mjs`, `verify-local-wipe.mjs` and `verify-render-hazards.mjs`, each verifier in both modes. Expected: all pass.
- [ ] **Step 2:** Confirm a store build hides duas: export the bundle with `EXPO_PUBLIC_DUAS` unset and with `preview`, using `npx expo export --clear --no-bytecode --platform android --output-dir <scratch>` (without `--clear` a cached copy of the first setting could be reused, and bytecode cannot be read), and compare what `DUAS_ENABLED` became. Expected: false, then true.
- [ ] **Step 3:** In the spec, record that duas are hidden by `DUAS_ENABLED`, and that the Mood history dua card moves to Part 3.
- [ ] **Step 4:** One independent review of the branch, one fix pass, then rerun Step 1.
- [ ] **Step 5:** Ask before making a new Android test build.

**Turning duas on for everyone, later:** once the release check exits 0, remove the switch in its own commit. An over-the-air update sent to the preview channel needs `EXPO_PUBLIC_DUAS=preview` set where it is made, or the tab disappears from the test build.

**On a real phone, not covered by tests:** largest text size on all three screens; TalkBack through a search, a card and a dua; Reduce Motion; the two longest duas (Istikhara and 2:286); writing a note with the keyboard open; scrolling the nine arches on an older Android; the helpline link with no internet.
