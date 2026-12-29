# Next-Prayer Widget on Android ("The minaret's shadow") — Design

> **Superseded 2026-12-16** by `2026-12-16-android-widget-redesign-design.md`: one widget replaced the two described here.

Date: 2026-11-27, revised 2026-11-29 (builder check, audit, self-review) ·
Status: draft, awaiting Ahmed's approval

Companion to `2026-11-27-android-widget-design.md` (the square "Your path"
widget on Android) and `2026-11-11-square-widget-design.md` (its iPhone
original). Read the Android one first: this widget reuses its library, its
data path and its drawing rules, and this document only says what is new.

## Intent

Ahmed asked "what about prayer timing and the count down?" after seeing the
Samsung "Your path" widget. On iPhone the day's prayer times live on the
prayer card (Dynamic Island and Lock Screen). Android has no prayer card, so a
Samsung user has nothing on the Home Screen that shows when the next prayer is.

This is a second Sakina widget, separate from "Your path", that shows **only
the prayer coming up and its time**, drawn so it is beautiful and recognisably
Sakina's, not a table of times.

## What Ahmed decided (2026-11-27)

- A **square** widget; it shows **only the upcoming prayer**, not all five
  ("for the square we dont need to show all the timing. just the upcoming
  prayer. with creative visuals").
- It must **not look generic or AI-made**. The first four mockups were redrawn
  for this reason; each direction now comes from a real object.
- Direction **A · The minaret's shadow** (mockups:
  `docs/superpowers/previews/live-activity/prayer-widget.html`, published at
  https://claude.ai/artifact/WS3XbJ8jM7Z98avQ7J5p9C).
- Built **the same way as "Your path"** (approach 1 below).
- **No countdown numbers.** This was already settled for the iPhone card
  ("Light the lantern": no countdown anywhere), and a widget drawn as a picture
  every 30 minutes could not tick anyway.

## Approaches considered

1. **The same library and data path as "Your path"** (chosen).
   `react-native-android-widget`, a second widget in its plugin config, drawn
   in TypeScript from the week of prayer times the app already saves. Cost:
   the switch to the next prayer can come up to ~30 minutes late, the same
   limit Ahmed accepted for "Your path". Everything is testable under Jest on
   the development PC.
2. **A native Kotlin widget** (RemoteViews / Glance). Could switch exactly on
   time and run a live clock. Rejected: separate code that cannot be compiled
   or run here (only after an EAS build), and its rules would drift from the
   shared TypeScript ones.
3. **Folding the next prayer into "Your path".** Rejected: Ahmed asked for the
   next prayer on its own square, and "Your path" has its own job.

## What it shows

The widget is a small scene: a night-blue sky, a horizon two-thirds of the
way down, a minaret with a low domed building beside it in dark silhouette,
the sun's daily path as a faint dotted arc, and the sun where it will stand at
the next prayer. The minaret's shadow is laid on the ground as a thin gold
rule, the way a mosque sundial marks the hours. On the ground, in words: the
prayer's name (left) and its time in gold (right). Nothing else.

| Shown | Upcoming prayer | Sky and sun | Shadow (gold rule) |
|---|---|---|---|
| After Isha until Fajr | Fajr | Night, faint stars; a thin band of first light lying along the eastern (left) horizon | None |
| Fajr until Dhuhr | Dhuhr | Day sky; the sun at the top of its arc | A short mark at the minaret's foot |
| Dhuhr until Asr | Asr | Day sky; the sun lower in the west (right) | Laid east (left): the **noon shadow plus one minaret length** for the standard Asr, **plus two lengths** for a user whose Asr setting is Hanafi, with a small end tick |
| Asr until Maghrib | Maghrib | Dusk; the sun half below the western horizon | Running off the left edge, fading |
| Maghrib until Isha | Isha | Night, more stars, no sun | None |

The two day skies were first drawn in deep navy and read as night. On 2026-11-30
Ahmed picked **"B · Bright day"**: Dhuhr `#3a76ad` → `#9cc4e2`, and Asr `#3c6c98` →
`#8fb0c8` → `#e0c393`, a warm hint low in the afternoon sky
(`2026-11-30-city-times-and-day-sky-design.md`).

- **The scene is the sky of the coming prayer, not the sky outside.** At 13:00
  the widget already shows the low western sun of Asr. That is the idea of the
  design (the picture says when the next prayer comes), and it is decided, not
  an accident of the late redraw.
- The sun's position is **illustrative**, keyed to the prayer, not computed
  from the real solar position. The Asr shadow is the one place the drawing
  follows a rule, and it is the rule the app's own times are calculated with:
  `adhan`'s `SolarTime.afternoon` takes `shadowLength` (1 standard, 2 Hanafi,
  `Madhab.js`) plus the noon shadow, and the city path sends the same choice to
  Aladhan as `school`. It follows the user's own Asr setting (`PreferencesService`
  `asrMadhab`). Read 2026-11-29 in `node_modules/adhan/lib/cjs`. If the Hanafi
  shadow will not fit the widget's width, it runs off the left edge like
  Maghrib's, with no end tick.
- **No moon.** The moon's phase changes nightly; a fixed crescent would be
  wrong most nights.
- **No "Next prayer" label.** Because the switch can be up to ~30 minutes late,
  the widget may still show "Asr 15:22" at 15:40. Read as "Asr is at 15:22"
  that is still true and useful; a "Next prayer" label would make it false.
- The prayer names are the app's own: Fajr, Dhuhr, Asr, Maghrib, Isha (the app
  does not rename Dhuhr on Fridays, so neither does this).
- The time is in the user's clock format (12-hour or 24-hour): the app's own
  setting, AsyncStorage `@prayer_time_format`, read with `readTimeFormat()` in
  `src/services/schedulingTimings.ts`. **Not** the prayer card's copy
  (`LiveActivityService`'s key), which is never written on Android.

### Other states

- **Locked** (not Pro, or signed out until a new session: the `@widget_forgotten`
  latch): the same scene at night, with "Sakina Pro" and "Prayer times on your
  Home Screen." No times. Tap opens the Pro page.
- **No times to show** (none stored yet, or every stored prayer is in the past
  because the app has not been opened for a long while): the night scene with
  "Open Sakina to update prayer times." Never an old time.
- **No saved location**: the night scene with "Set your location in Sakina."
  Never Dubai's times. Tap opens the app.
- **Nothing stored yet** (the widget was just added; the app writes nothing
  while no prayer widget is placed, so the first draw finds nothing): the same
  as "no times", "Open Sakina to update prayer times." Opening the app writes
  the real timeline. Not "locked": for a Pro user that would ask them to buy
  what they own (the same ruling as "Your path", 2026-11-27).

### Look

- Celestial Night only: the night/dusk blues of the app, cream for words, the
  one gold (`#D4AF37`) for the sun, the shadow rule and the time. Engraved
  hairlines, flat fills, **no soft glows or blur** (Ahmed: not generic, not AI).
  The sun is a crisp disc with a thin ring, not a halo.
- The words use the fonts already bundled for "Your path" (Noto Serif).
- Same 2 × 2 size, 24 dp corners and 14 dp inset as "Your path", so the two
  sit together as a pair. Always dark.

### Fit

The words are short, but "Maghrib" with a 12-hour time ("5:44 PM") does not fit
on one line in the smallest box (110 dp). As with "Your path": never cut, never
`maxLines`/`truncate`/`adjustsFontSizeToFit`, `allowFontScaling={false}`, and a
planned fallback chosen by the same pessimistic estimate (`fit.ts`), as the
mockup does it:

- Sizes by box: name 21 / time 17 from 140 dp wide; 15 / 13 below that (and
  there the minaret sits 80% across instead of 61%).
- Name and time on one line when they fit; else the time on the line below;
  else both one step smaller.
- Messages (locked, no times, no location) at 15, 13 or 12, the first whose
  lines fit above the horizon; below 140 dp the minaret is left out.

A test asserts every prayer name with every 12-hour and 24-hour time, and
every message, fits at 110 dp and at the Samsung sizes.

### Tap

`sakina://prayer-times` (already allowlisted in `src/navigation/linking.ts`;
it is what tapping the iPhone prayer card opens). Locked: `sakina://pro`.
No times: opens the app.

### Screen reader

The root's label is the words it shows: "Asr, 15:22." / "Sakina Pro. Prayer
times on your Home Screen." / "Open Sakina to update prayer times." / "Set
your location in Sakina."

## Data

- **Source:** the week of prayer times the app already saves for "Your path"
  (`WidgetService.setTimings`, AsyncStorage `@widget_timings`), written from
  Home (`useHomeData`) and from the background notification top-up
  (`notificationTopUpTask`), made real for city-lookup users and withheld
  without a saved location (both: "Decided by Ahmed, 2026-11-29"). The clock format from `readTimeFormat()`; the Asr setting from
  `PreferencesService`.
- **Timeline:** a new AsyncStorage key `@widget_prayer_snapshot`, version 1:
  entries `{ at, state }` built from the schedule (`buildSchedule`). The first
  entry starts at the moment of writing and shows the first prayer after it;
  each later entry starts the moment a prayer begins and shows the one after
  it. The entry that starts at the last stored prayer shows "no times".
  **Unlike "Your path", it never fills days past the real ones** ("Your path"
  runs 30 days, only the first 7 on real times, `WIDGET_REAL_DAYS`): this widget
  prints the time, so after the last real day it says "no times". The
  background task draws the entry in force now, exactly as `entryAt` does for
  "Your path". Only finished words and the
  drawing's few parameters are stored (prayer name, formatted time, scene,
  shadow length), never coordinates or the city.
- **Written by `WidgetService`**, in the same queue and the same `write()` as
  "Your path", but **only if a `SakinaPrayer` widget is placed** (its own
  `getWidgetInfo` check). Either widget can be placed without the other.
- **Locked** when not Pro or forgotten, as for "Your path".
- **It is personal data**: prayer times give away roughly where someone lives.
  `WidgetService.forget()` overwrites it with the locked state; CLAUDE.md's
  "Account Deletion & Local Data Ownership" widget line gains the key.
- **Android only.** Nothing writes `@widget_prayer_snapshot` on iPhone:
  `hasPlacedWidget` answers "yes" there for "Your path" (no cheap check through
  the bridge), so the per-widget check must answer "no" for `SakinaPrayer` on
  iOS rather than inherit that.
- **Settings changes must reach it.** Changing the Asr setting
  (`SettingsScreen.handleToggleHanafiAsr`) today only saves the preference; the
  stored week keeps the old Asr until Home next reloads its prayer data. That
  is harmless for "Your path", which only switches near prayer times, but this
  widget prints the time. The builder recomputes and stores the week (and
  redraws) after an Asr change, a clock-format change (`AppContext.setTimeFormat`)
  and a location change.
- **Redraws**: on every app write (a new week of times, sign-out, Pro change,
  the settings above) and every 30 minutes (`updatePeriodMillis`). One write
  redraws each placed widget by its own name (`requestWidgetUpdate` per
  `widgetName`); today `redrawAndroidWidget` asks only for `SakinaPath`. The switch after a prayer can be
  up to ~30 minutes late, later if Android holds updates while the phone sleeps.

## Wiring

- `app.json` plugin: a second entry in `widgets[]`, name `SakinaPrayer`, label
  "Sakina prayer", description "The next prayer and its time.", the same sizes,
  `resizeMode: 'none'`, `widgetCategory: 'home_screen|not_keyguard'`,
  `updatePeriodMillis: 1800000`, and its own preview image generated by script
  (sharp), not drawn by hand.
- The task handler dispatches on `widgetInfo.widgetName` (today it draws
  "Your path" for every widget). It still only reads AsyncStorage and draws.
- Everything is loaded behind `hasAndroidWidgetModule()`, like "Your path".
- `hasPlacedWidget` becomes per widget.

## Non-goals

- A countdown of any kind, the wide five-prayer strip, exact-time switching,
  the Samsung Now Bar, an iPhone version (iPhone has the prayer card), the
  adhan or any sound, Hijri date, the moon.

## Anti-goals (it has failed if…)

- It shows a wrong prayer time, or a time from a day that has passed.
- It shows any time on a non-Pro or signed-out phone.
- It shows the user's city or anything else that says where they are.
- It looks like a generic weather or clock widget, or uses glows and gradients
  for their own sake.
- Text is cut or shrunk unreadable at any Samsung grid size.

## Left to the builder

- The exact drawing coordinates and colours, within the mockup's look (the
  mockup's `minaretWidget` is the reference) and the "no glows" rule.
- Whether the scene is drawn per entry in the app (stored as finished
  parameters) or composed in the task handler from them: the task handler must
  stay cheap and offline either way.
- The entry structure, as long as no coordinates or place names are stored.

## Mockups of every state (drawn 2026-11-29)

The mockup page's section "The minaret: every other state" draws the locked,
no-times and no-location states (at the Samsung size and at 110 dp), the
standard and Hanafi Asr shadows side by side, and all five prayers in 12-hour
time at 110 dp and at the Samsung 4 × 5 size. Two things the drawing settled:

- **The messages are short enough for 110 dp**: "Open Sakina to update prayer
  times." and "Set your location in Sakina." (shortened from the wording first
  proposed, which needed six lines at the smallest size). At 110 dp the
  message states hide the minaret, so the words never reach it.
- **At the smallest size the minaret moves right** (80% across instead of 61%)
  and the words drop to 15/13, stacking the time below the name when the two
  do not fit on one line.

## Decided by Ahmed, 2026-11-29 (after the builder check)

1. **City-lookup users get a real month.** A user who picked a city instead of
   sharing GPS gets one real day of times today; the app copies it into the
   other six days of the "week" (`toWeeklyTimings`), and this widget prints the
   time, so days 2–7 would be a few minutes off (more in far-north cities in
   winter). Decision: **fetch real times for the city** from the service the
   app already uses (Aladhan `calendarByCity`, checked 2026-11-29:
   `/v1/calendarByCity/2026/11?city=Dubai&country=UAE&method=8&school=0`
   returned the 30 days of November), with the same method and Asr `school` as
   today's request, cached like today's. Rejected: today only, then "Open
   Sakina"; accepting the drift.

   How (self-review, 2026-11-29): that endpoint returns a **calendar** month,
   so on 29 November it holds only two days still to come. The app fetches the
   current month and, when fewer than 7 of its days remain, the next month too
   (at most two requests, both cached), and keeps at least the next 7 real days.
   **Both** writers must get it: Home and the background top-up. The top-up
   today refetches one day and copies it across the week (`toWeeklyTimings`), so
   fixing Home alone would be undone overnight. Planning found Home does not go
   through `loadSchedulingTimings` (it builds its own week in `useHomeData`), so
   the widget gets **its own loader** (`loadWidgetTimings` in
   `schedulingTimings.ts`), and both writers call `WidgetService.refreshTimings()`,
   which uses it. The stored timings record how many of their days are real; the
   widget never prints a copied day.

   Also found in planning: offline, the city lookup can return the cross-day
   fallback, an earlier day's times, as today's. The widget never relies on it:
   its days come only from the dated calendar months, cached per month, so a
   day is real only if the calendar says it is that day.

   Notifications and the iPhone prayer card keep their own loading unchanged
   (smaller change; their copied days are a separate, older matter). "Your path"
   reads the same stored week as before.
2. **No saved location: ask, never Dubai.** Skipping the location step saves
   nothing (`LocationScreen.handleSkip`) and the app then uses Dubai. The widget
   shows no city, so Dubai's times on a phone elsewhere would look right and be
   wrong. Decision: the widget shows **"Set your location in Sakina to see
   prayer times."** until a location is saved (shortened on the widget to
   "Set your location in Sakina." so it fits the smallest size; see
   "Mockups of every state"); a tap opens the app. No new record is needed:
   `getUserLocation()` (`locationStorage.ts`) returns nothing when the step was
   skipped, and the Dubai fallback happens only later, inside
   `loadSchedulingTimings`. The widget asks that first. Rejected: Dubai's
   times. (The app's own Home screen is unchanged; this is the widget only.)

## Builder's calls (Ahmed may override)

- **Pro only**, as the iPhone prayer card. Proposed 2026-11-27; not objected to.
- The locked and no-times wording above.
- Tapping opens the Prayer Times screen.

## Phone checks (Samsung)

- It appears in the picker as "Sakina prayer" with its preview, beside
  "Sakina".
- Each of the five scenes looks right, and the Asr shadow is one length longer
  for a Hanafi setting.
- Switching the Asr setting or the clock format changes the widget at once.
- The prayer switches within about 30 minutes; it never shows a past day's
  time; with the app unopened for over a week it shows the "Open Sakina" line.
- Just added, before the app is opened: the "Open Sakina" line, never "Sakina
  Pro" for a Pro user.
- A city-lookup user near the end of a month (the 28th or later) still sees
  correct times into the next month.
- Both widgets placed: both update; removing one leaves the other working.
- Sign-out locks it; a non-Pro account sees it locked.
- A city-lookup user (location typed, GPS refused) still sees correct times
  on day 5; a user who skipped the location step sees the "Set your location"
  line, not Dubai's times.
- 12-hour time fits at the densest grid.
