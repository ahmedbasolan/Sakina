# Home and After-Mood Dua Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Home becomes the approved calmer page with a way to Ask Allah, a mood check-in ends with one fitting dua, and the spiritual time reading survives losing its card.

**Architecture:** The timed reading moves out of `HomeScreen` into one service that the reminder and Prayer Times both use, and it stops being saved as a mood. Home is then rebuilt from small components in `components/home`. The after-mood dua is one more layer in `GuidanceScreen`, reusing Part 2's `ArchFrame`, `DuaText` and `KeptPanel`.

**Tech Stack:** React Native `StyleSheet`, core `Animated`, `react-native-svg`, Jest with `@testing-library/react-native`. Nothing new to install.

**Spec:** `docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md`, sections 3.6, 4.1, 4.3 (dua card), 4.7 and 5. Look: `mockup/HomeD.dc.html`, `AfterMood.dc.html`, `NewMood.dc.html`, `hard-cases.png`.

## Global Constraints

- **Duas stay hidden in store builds.** Ask Allah, the after-mood page and the Mood history dua card all check `DUAS_ENABLED`. Everything else here works, and looks finished, with it off.
- **A mood is saved only when someone taps a mood.** Opening a reading never saves one, moves the streak, or changes the widget or Live Activity.
- Verse, Arabic and translation are always shown in full: no `numberOfLines`, nothing under 22 px Arabic or 16 px translation. Never type or edit Quran, hadith or dua text.
- Colours, spacing and type come from `DesignSystem.ts`. One gold accent. Mood colours only on mood dots. No new colours.
- Buttons use `PressScale`. Every control is at least 44 by 44. Nothing clips at the largest text size.
- `useReduceMotion` turns entrances off. Settled content holds plain numbers, never an `Animated.Value`.
- Lantern, stars, arches and mandala are hidden from the screen reader. The mandala stays on Home, and is not on the after-mood page.
- The Hope journey (`HOPE_PATH_ID`) never shows a day count or progress, on Home or anywhere.
- The mood, the topic opened and anything typed never reach logs, routes to outside services or analytics.
- Keep each file's line endings. Commits end with `Co-Authored-By: Weave Router <router@weaveos.com>`.

## Review Focus

1. Someone who has not checked in taps the reminder: they get a reading, and Mood history still shows no check-in for today. Tapping "next verse" there must not save one either.
2. Someone reads the timed reading, then taps Peaceful in the same prayer window: the tap must still be saved as a check-in.
3. Reminder tapped with no internet, on a Friday, with Al-Kahf never downloaded: Prayer Times opens, never a blank or endless page.
4. Someone on the Hope journey opens Home beside another person: no "3 of 7 days", no "SACRED JOURNEY" progress arches.
5. The longest daily verse at the largest text size: the arch grows and every word shows.
6. A mood with no story: the after-mood page is third, not fourth, and both the header and the pager call it "Dua".
7. No location set: Home's prayer line, and the reading row on Prayer Times, still work.

## Not in this plan

- Merging or releasing, and the two human reviews. The mood-to-topic table in 3.6 is part of the religious review.
- The minor findings left from Part 2.
- Past "Peaceful" entries saved by the old card. They cannot be told apart from real ones, so they stay.

---

### Task 0: Branch

- [ ] `git switch -c feat/home-and-after-mood feat/livelier-screens`, commit this plan, and record a full green `npx jest` as the baseline.

### Task 1: Readings stop counting as moods

**Files:** modify `src/services/rotationEngine.ts`, `guidanceWindowFetch.ts`, `windowGuidanceCache.ts`; create `src/services/timedReading.ts`; tests `timedReading.test.ts`, `windowGuidanceCache.test.ts`

**Produces:**
- `RotationEngine.getGuidance(mood: Mood, options?: { record?: boolean })`, default `record: true`.
- `fetchWindowGuidance(engine, mood, options?: { reading?: boolean })`. A reading is not recorded, and is cached under its own `'reading'` key in the **same** window entry. The cache holds one window only, so a second window key would wipe the moods.
- `buildTimedReading(engine: RotationEngine, now?: Date): Promise<GuidanceParams | null>`, where `GuidanceParams = RootStackParamList['Guidance']`. Friday returns Al-Kahf with its `kahfQueue`, mood `Calm`, term "The Day of Light". Otherwise it uses today's checked-in mood, or `Calm`, with `getSpiritualWindowName(await getCurrentPrayerContext())`. Both set `reading: true`. It never rejects, and returns null after 10 seconds.
- `reading?: true` on `Guidance` in `navigation/types.ts`.

- [ ] **Step 1: Failing tests**
  - `getGuidance('Calm', { record: false })` does not call `recordHistory`; without the option it does.
  - A reading, then `fetchWindowGuidance(engine, 'Calm')` in the same window: `recordHistory` is called once, for the tap.
  - Two readings in one window return the same verse for a free user. A mood cached earlier in the window is still there afterwards.
  - `buildTimedReading` with no check-in today uses `Calm`; checked in as Sad uses `Sad`; checked in yesterday only uses `Calm`.
  - Friday gives verse 1 and a queue of 9. A Friday failure returns null, not a Calm reading.
  - A fetch that never settles gives null after 10 seconds. A rejected check-in lookup still gives a `Calm` reading.
- [ ] **Step 2:** Run `npx jest --coverage=false timedReading windowGuidanceCache`. Expected: FAIL.
- [ ] **Step 3:** Implement, moving the Friday and timed logic out of `HomeScreen.navigateToTimedGuidance`; Home calls `buildTimedReading` until Task 4 removes the card. Run. Expected: PASS.
- [ ] **Step 4:** Commit `fix: a timed reading is not a mood check-in`.

### Task 2: New ways into the reading

**Files:** create `src/screens/ReadingScreen.tsx`; modify `notificationRouter.ts`, `MainNavigator.tsx`, `navigation/types.ts`, `PrayerTimesScreen.tsx`, `GuidanceScreen.tsx`, `deepLinkAfterOnboarding.test.tsx` (stand-in); tests `ReadingScreen.test.tsx`, `notificationRouter.test.ts`, `PrayerTimesScreen.test.tsx`, `GuidanceScreen.reading.test.tsx`

**Consumes:** `buildTimedReading`. **Produces:** route `Reading: undefined`, registered with `animation: 'none'` like `WidgetLink`.

- [ ] **Step 1: Failing tests**
  - A `spiritual_window` tap navigates to `Reading`. Other actions are unchanged.
  - `ReadingScreen` shows "Opening your reading…", then **replaces** itself with `Guidance`, so Back does not return to it. On null it replaces itself with `PrayerTimes`. Leaving first means no later navigation.
  - Prayer Times has a row "A reading for this time" with the window's name under it. On Friday it is "Surah Al-Kahf" with "The first ten verses, for Friday". It shows while loading, with no location, and when timings fail.
  - Tapping the row twice opens one reading. A null result shows "This reading could not open. Please try again." and the row works again.
  - In `GuidanceScreen` with `reading: true`: "next verse" and the fallback fetch do not record; `WidgetService.onCheckIn` and `LiveActivityService.onVerseShown` are not called. Without it, all four behave as today.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Move Home's Friday Al-Kahf warm-up to Prayer Times. Run. Expected: PASS.
- [ ] **Step 4:** Commit `feat: open the timed reading from its reminder and Prayer Times`.

### Task 3: Home's new pieces

**Files:** create in `src/components/home/`: `PrayerLine.tsx`, `VerseArch.tsx`, `HeartSection.tsx`, `AskAllahCard.tsx`, `HomeJourneyCard.tsx`; modify `useHomeData.ts`; one test file each in `src/components/home/__tests__/`

**Consumes:** `ArchFrame sky` from `2026-12-23-livelier-screens.md`.

**Produces:**
- `<PrayerLine next city timeFormat onPress />`: "Asr in 52 minutes · 3:17 PM, Sharjah". With no timings: "See prayer times". The whole line is one button.
- `<VerseArch verse={DailyVerse} />` and `verseSizes(arabicLength: number): { arabic: number; translation: number }`: 29/18 up to 75 characters, 26/17 up to 180, then 22/16. Line heights 2.05 and 1.55. Below: "Verse of the day · Al-Qamar 54:17", from the verse's own reference.
- `<HeartSection moods selected loading lastCheckin now onPick banner />`: heading "How is your heart?", nine wrapping pills, each a coloured dot and a label. The line under the heading:
  - checked in today: "You said lonely this morning. Has it changed?" (morning before 12, afternoon before 17, then evening, by the check-in's own time)
  - otherwise: today's "Tap your mood — and let the Quran meet you there"
- `<AskAllahCard onPress />`: lantern (still), "Ask Allah", "Find a dua for what you need".
- `<HomeJourneyCard path onOpen />`: icon, step title, focus, Continue, one row of small arches, "5 of 7 days done". Box, arches and button use `journeyTones` of the journey's own colour, not a fixed green.
- `ActivePath` gains `doneDays: number`, from `completedDays.length`, not from `currentDay`.

- [ ] **Step 1: Failing tests**
  - Every verse in the daily pool, the 347-character one included, renders whole with no `numberOfLines`, and `verseSizes` never goes under 22 or 16.
  - `PrayerLine` in both time formats, with and without timings. Its press area is at least 44 high.
  - All nine moods show `moodLabel` names ("Peaceful", never "Calm"). The chosen pill is announced as selected, a loading one as busy, and no other pill can be tapped while one loads.
  - The heart line for 08:00, 14:00 and 20:00 today, for yesterday, and for never.
  - Arches: 5 of 7 lights 5 and outlines the 6th; 14 days stay in one row at 272 wide; the screen reader hears one line, "5 of 7 days done". Days done out of order still count correctly.
  - `HOPE_PATH_ID` renders `HopeJourneyCard`, with no digits anywhere in it.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run, with `ArchFrame`'s existing tests. Expected: PASS.
- [ ] **Step 4:** Commit `feat: the new Home pieces`.

### Task 4: Put Home together

**Files:** modify `HomeScreen.tsx`, `HeroHeader.tsx` (a `prayerLine` slot under the greeting), `components/home/index.ts`, `LibraryScreen.tsx`, `navigation/types.ts` (`Library: { tab?: 'duas' } | undefined`), `CLAUDE.md`; delete `StreakBar.tsx`, `SpiritualWindowBanner.tsx`, `SmartMoodGrid.tsx`, `VerseOfTheDay.tsx` and `getSpiritualActionText`; tests `HomeScreen.test.tsx`, `LibraryScreen.test.tsx`

- [ ] **Step 1: Failing tests**
  - Order: greeting, prayer line, bismillah, verse, milestone banner when there is one, heart, Ask Allah, journey.
  - Gone: streak card, spiritual time card, Prayer Times and Journal tiles.
  - Kept: check-in banner, mood pop-up (including `openCheckIn` from a reminder), milestone banner, pull to refresh, the "start a journey" invitation.
  - With `DUAS_ENABLED` off there is no Ask Allah, and nothing empty in its place.
  - Ask Allah opens Library on Duas. Library already open on Surahs also switches. Choosing Saved, leaving and coming back does not jump to Duas again. With duas off, a `duas` param is ignored.
  - Tapping a mood opens Guidance without `reading`. A mood fetch that fails puts the old selection back.
  - Under Reduce Motion, content is at full opacity on first render. Otherwise it is a plain 1 once the entrance ends.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Update the lines in `CLAUDE.md` and the comments in `moodData.ts`, `prayerContext.ts` and `types/index.ts` that name deleted files. Run, then `grep` that nothing imports a deleted file. Expected: PASS, no matches.
- [ ] **Step 4:** Commit `feat: the new Home`.

### Task 5: The dua after a mood check-in

**Files:** create `src/constants/moodTopics.ts`, `src/components/duas/MoodDuaLayer.tsx`; modify `GuidanceScreen.tsx`, `GuidanceHeader.tsx`, `KeptPanel.tsx`; tests `moodTopics.test.ts`, `MoodDuaLayer.test.tsx`, `KeptPanel.test.tsx`, `guidanceLayers.test.ts`

**Produces:**
- `MOOD_TOPICS: Record<Mood, string>`: Lonely `lonely`; Overwhelmed and Sad `worry`; Guilty `forgive`; Tired `tired`; Angry `anger`; Grateful, Hopeful and Calm `thanks`.
- `KeptPanel` prop `compact?: boolean`: only the keep button and its errors. The note and "Mark as answered" stay on the dua page. Typing a note here would fight the swipe to the next verse.
- `GuidanceHeader` prop `label: string`, replacing its fixed list.
- `<MoodDuaLayer mood topInset onOpenTopic />`: "You felt lonely today", "Words for a heart like yours", the topic's first dua in an arch, its `note` if it has one, `<KeptPanel compact />`, then "Two more duas go with this one".

- [ ] **Step 1: Failing tests**
  - Every `Mood` maps to a topic that exists and has three duas.
  - The layer is appended last, only for a mood check-in: not with `reading`, not with any `kahfQueue` (even an empty one), and not with duas off.
  - Header and pager show the same name for every layer, with and without context and story. (**Today the header calls the Story page "Practice"**; this fixes it.)
  - The dua, its translation and its note are shown whole. The page scrolls, and starts at the top.
  - `compact` keeps the dua under the mood's topic. Removing one that has a note still asks first.
  - "Two more duas" opens `Dua` with that topic.
  - "Next verse" from the dua page returns to the verse, as it does from the last page today. `startLayer: 'context'` still opens Context.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement, copying `StoryLayer`'s scrolling so it works inside `LayerContainer`'s swipe. Run. Expected: PASS.
- [ ] **Step 4:** Commit `feat: a dua after a mood check-in`.

### Task 6: The Mood history dua card

**Files:** modify `moodHistoryService.ts` (`getStatsAndInsights` also returns `duaMood`), `MoodHistoryCalendarScreen.tsx`; create `src/components/mood/MoodDuaCard.tsx`; tests `moodHistoryService.test.ts`, `MoodHistoryCalendarScreen.test.tsx`

**Produces:** `moodForDua(rows, now?: Date): { mood: Mood; days: number } | null`.

- [ ] **Step 1: Failing tests**
  - Counts **days**, last mood of the day, like the totals do. Eight refreshes on one day are one day.
  - Only the last 30 days. Only Lonely, Overwhelmed, Sad, Guilty, Tired and Angry. Two days is null, three is a result. A tie goes to the most recent mood.
  - Card: "Lonely on 8 of the last 30 days", then the first dua's title and source. It opens the topic. Free and Pro both see it. It sits after the totals and before the insights.
  - No card when null, when duas are off, or when history fails to load.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Run. Expected: PASS. Commit `feat: a dua for the mood someone feels most`.

### Task 7: Check everything

- [ ] **Step 1:** In parallel where they do not compete: `npx jest`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`, then `verify-duas`, `verify-local-wipe`, `verify-render-hazards` and `verify-citations`, each in both modes where it has two. Expected: all pass.
- [ ] **Step 2:** Update the spec: the reading is not a mood, `compact` keeping, the Hope journey on Home, days rather than check-ins in 4.3.
- [ ] **Step 3:** One independent review of the branch, one fix pass, then rerun Step 1.
- [ ] **Step 4:** Ask before making a new Android test build.

**On a real phone, not covered by tests:** a real reminder tapped with the app closed, open and offline; Friday; the longest verse at the largest text size; TalkBack through Home; the after-mood page's scroll against the swipe; the arch's light on an older Android.
