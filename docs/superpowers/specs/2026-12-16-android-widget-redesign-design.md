# Android Home Screen Widget Redesign ("Lantern row") — Design

Date: 2026-12-16 · Status: draft, awaiting Ahmed's approval (his four open decisions answered the same day, see "Decisions")

**Supersedes** `2026-11-27-android-widget-design.md` ("Your path") and
`2026-11-27-android-prayer-widget-design.md` ("The minaret's shadow") for
Android. Both are kept for their reasoning (fit rules, data path, account
wipe); where this document and they disagree, this one wins. The iPhone
widget (`2026-11-11-square-widget-design.md`) is untouched.

Mockups (static HTML, both load Noto fonts from Google Fonts):
`docs/superpowers/previews/android-widget/lantern-row.html` (the chosen design,
4×2 and 2×2, Asr and Isha) and `three-directions.html` (the whole-widget
options that were shown and not chosen). Published copy:
https://claude.ai/artifact/W43p8fZwsS7cVNHPSXmTgD, board "The widget: Lantern row".

## Intent

Ahmed looked at the two Android widgets on a Samsung Home Screen and said the
prayer widget looked "very sloppy, generic, no creativeness" and that
"showing prayer timings was not it". The content was wrong, not only the
drawing: a widget that shows the next prayer and nothing else leaves out the
app, and "Your path" shows no prayer time at all. His brief, in his words:

> prayer time needs to be there because no one likes to open an app just to
> see next prayer. we do need a way to show our main features on the widget.

So: **one widget** that answers "when is the next prayer?" at a glance and
puts the app's main features one tap away.

## What Ahmed decided (2026-12-16)

- One widget carries both: the next prayer and its time, plus the main
  features as tappable buttons (Check in, Journey, Verse; Reflect in the
  evening).
- The mandala behind it must look like the one on the Home screen.
- "Too many webs": the lines-and-dots strip was reviewed and one web is
  enough. Three strips were shown (A "Between two prayers", B "Lantern row",
  C "Segmented day"); **he chose B, the lantern row.**
- "Inactive lanterns must look consistent": the first drawing used a soft
  filled lantern for passed prayers and an outline for upcoming ones, so
  Maghrib and Isha looked like a different icon from Fajr and Dhuhr. Every
  lantern that is not next is now the same glyph.
- "Remove the text 'in about…'": **no countdown or time-left text anywhere.**
  This matches the earlier ruling for the iPhone card and the first Android
  prayer widget.

What he did **not** choose: of the three whole-widget compositions
(1 Lantern path, 2 Mihrab, 3 Sky dial) he picked none; he picked strip B, which
is shown on the original horizontal layout (name and time on top, strip,
buttons). That layout is what this document specifies. Mihrab and Sky dial are
dropped, not deferred.

Answers to the four open decisions (2026-12-16):

- **Everything stays Pro-only**, as both old widgets were. Free users see the
  locked state. (The cost is noted under "What is given up".)
- **The verse stays on the widget, but only on tall placements**: from about
  360 dp tall (and 250 dp wide). He first chose "keep the verse on the 4×2"; it does not fit
  there (see "Verse block"), and he then chose "only when resized taller". The
  Verse button is on every size.
- **The widget is added at 4×2.**
- **One or both old widgets have shipped to real users**, so removing
  `SakinaPath` would delete it from their Home Screens (see "Widget identity
  and existing installs").

Reversed from the 2026-11-27 specs: the prayer widget "shows only the upcoming
prayer" and "Your path" "by design shows no prayer times". Both are now one
widget that does both.

## Goals, non-goals, anti-goals

**Goals**

- The next prayer's name and time are the first thing read, in every size.
- The app's main features are one tap away without opening Sakina first.
- It is recognisably Sakina (Celestial Night, the lantern, the Home mandala)
  and does not look like a stock widget.
- Resizable between 2×2 and 4×2 (and anything between); complete at each.

**Non-goals**

- A ticking countdown. A widget drawn by `react-native-android-widget` is a
  picture redrawn every ~30 minutes and cannot tick, and Ahmed removed the
  countdown text anyway.
- Samsung Now Bar, Android 16 Live Updates (mostly open to delivery, ride and
  navigation apps), or any iPhone change.
- All five prayer times as a table. The lantern row shows which prayer is
  next, not five times.
- Showing the Journey's title or the reflection question on the Home Screen.
  The verse appears only on tall placements ("Verse block").

**Anti-goals** (a failure even if it technically works)

- Anything that says or implies the user missed, skipped or failed something.
  This is why passed lanterns are not drawn differently from future ones.
- Text cut off by the picture, or shortened to fit (CLAUDE.md, never truncate
  sacred text; the same rule is applied to every word here).
- A wrong time. A stale lit lantern (up to ~30 minutes late) is accepted; a
  wrong printed time is not.

## Approaches considered

1. **One resizable widget, same library and data path as today** (chosen). The
   `react-native-android-widget` 0.26.0 library, drawn in TypeScript from the
   prayer timeline and the "Your path" timeline the app already writes.
   Testable under Jest on the development PC. Cost: the lit lantern and the
   printed prayer can switch up to ~30 minutes late (the limit Ahmed already
   accepted), and no live countdown.
2. **A native Kotlin widget (RemoteViews/Glance)**, which could switch exactly
   on time and tick a countdown. Not chosen now: it cannot be compiled or run
   on the development machine (only after an EAS build), its rules would drift
   from the shared TypeScript ones, and the countdown it would buy is the thing
   Ahmed removed. Revisit only if he later wants a live countdown.
3. **Keep two widgets and add buttons to the prayer widget.** Not chosen: two
   widgets, two timelines and two layouts to keep consistent, for a user who
   asked for one thing.

## What it shows

Reference sizes, measured from Ahmed's Samsung screenshot (approximate): 2×2 is
about 168 × 186 dp, 4×2 about 357 × 186 dp. The mockups are drawn at those sizes.

### Parts, top to bottom

| Part | 4×2 | 2×2 |
|---|---|---|
| Prayer name | Noto Serif 600, 20, on the time's baseline | Noto Serif 600, 20 |
| Time | Noto Serif 600, 40, gold; "AM/PM" 14 beside it | 34, gold (38 when the box is taller) |
| Lantern row | five lanterns with an initial under each (F D A M I) | five lanterns, no initials (as in the mockup) |
| Buttons | three pills in a row, 48 dp high (the mockup draws 44) | one pill, 40–44 dp high |
| Mandala | top-right corner behind everything | same |
| Top edge | a 1.2 dp gold hairline inset 24 dp, 55% opacity | same |

The name and time sit on one line on the 4×2 (name left, time beside it) and on
two lines on the 2×2 (name above the time). The countdown slot that used to be
at the right of the name is empty; nothing replaces it.

### Lantern row

- Five lanterns in prayer order: Fajr, Dhuhr, Asr, Maghrib, Isha. Sunrise is not
  shown.
- The lantern of the prayer being shown (the state's `name`) is **lit**: gold
  body, pale window (`#FFF1C2`), drawn larger (24 dp tall to the others' 17), with
  a short gold rule under it and, on the 4×2, its initial in gold bold.
- **Every other lantern is one glyph**: the same filled cream shape at 50%
  opacity with a navy window. No outline version, no passed/upcoming
  difference. Same size, same opacity, in every state and every size.
- The lit lantern is chosen from the prayer name alone; no new data is needed.
  After Isha the shown prayer is Fajr, so Fajr is lit.
- The lantern is the brand lantern (`assets/icon.png`, `SakinaLantern`). The
  mockup uses a flat 12 × 15 glyph (finial, roof, body, window, base); the
  builder should draw the row from the same glyph, or cut it from the real icon
  with `scripts/build-lantern-assets.js` as CLAUDE.md prescribes for the app's
  own lantern. The mockup's glyph is a stand-in, not the real mark.

### Mandala

The Home screen's `AnimatedMandala` (a 12-point lattice of {12/3} and {12/4}
chord webs, an outer ring at 0.96 R, a mid ring and a hollow core at 0.18 R)
reduced to **one {12/3} web, the outer ring and the core**, because the
two-lattice version was "too many webs". It stays the whole-widget SVG that
`src/widget-android/mandala.ts` already draws: outer diameter 170 dp, centre
23 dp in from the top and right edges (so most of it is cropped by the widget,
as on iPhone), 0.6 dp gold lines. The change is to drop the inner lattice
(220/300, turned 15°) and the {12/4} chords, and to keep the {12/3} web, the
outer ring and the core. Flat, no glow, no blur.

**Strength: the mockup's**, 0.25 for the rings and 0.13 for the web. It was first
built at 0.35 × 0.32 ≈ 0.11 and could barely be seen (Ahmed, 2026-12-25).

### Buttons

Three fixed slots on the 4×2, one on the 2×2 (the primary). Each slot stays in
the same place in every state. The primary (gold fill, navy ink) is the one the
moment asks for; the others are outlined (cream hairline, 7% fill).

| Slot | Label (4×2) | Opens | Notes |
|---|---|---|---|
| 1 | **Check in** until today's check-in is done; then **Reflect** if today's check-in has a question; else **Check in** | `sakina://check-in` / `sakina://widget/reflect` | Reflect is the primary in the evening |
| 2 | **Journey** | `sakina://widget/journey` | Running Journey opens today's day; none running opens the Journeys tab (`resolveWidgetLink`) |
| 3 | **Verse** | `sakina://widget/verse` | See below |

- **2×2 primary** is the first of: Reflect (evening/night, check-in done, has a
  question); Check in (between Fajr and Dhuhr only, and only while today's
  check-in is not done, see "Check in after Dhuhr"); Journey while a Journey day
  is showing; Verse. (Corrected while building: an earlier draft listed Journey
  before Check in, which contradicted `widgetStateFor`, where an unchecked
  morning leads with the check-in.) Its label on the
  2×2 is "Journey · Day N" when the day number is shown, plain "Journey"
  otherwise. The day number follows the existing rule in `widgetStateFor`: shown
  only while a Journey day is the state in force (not at night, not after
  today's day is done), so the widget never says a day is done or not done.
- A sensitive Journey shows only "Journey" and its day number, never its title
  (`journeyPrivacy.ts`, unchanged). The reflection question is never shown, only
  the word "Reflect".
- **Verse before today's check-in:** `resolveWidgetLink('verse')` returns Home
  when there is no check-in (verified in `widgetLinks.ts`), so the button opens
  Home, not a verse. Not verified: that Home shows the verse of the day. The
  builder checks; if it does not, the Verse slot is left out before check-in and
  the other two widen. Nothing is changed in the resolver.
- No button label says or implies something is overdue (existing rule).
- **Check in after Dhuhr.** The iPhone spec (2026-11-11) rules that nothing asks
  anything of the user after Dhuhr: an unanswered check-in left up all day
  becomes "you didn't do it". A Check in button on the 4×2 in the afternoon and
  evening, for someone who has not checked in, is a standing invitation of the
  same kind, and by the primary rule above it would turn into the gold primary at
  night when no Journey day is showing. Resolution (agreed by Ahmed, 2026-12-16): **after Dhuhr Check in is never the primary.** On the 4×2 it stays as an
  outlined slot-1 button; on the 2×2 the primary after Dhuhr is the first of
  Reflect, Journey, then Verse (not Check in). Check in is the primary only
  between Fajr and Dhuhr.
- **Touch targets.** Google's widget guidance asks for 48 dp. The 4×2 buttons go
  from the mockup's 44 to **48 dp** (there is room in 186 dp). On the 2×2 the
  button stays **40–44 dp**: 48 does not fit with the name, time and lantern row
  in 186 dp, and the pill is about 140 dp wide, so the hit area is large in one
  axis. This is a recorded exception, not an oversight.

### Other states

| State | Draws | Tap |
|---|---|---|
| **Prayer** | everything above | root: `sakina://prayer-times`; buttons as above |
| **Locked** (not Pro, or signed out until a new session) | the same shell with "Sakina Pro" over "Your day with Sakina, on your Home Screen." One lit lantern beside the words (above them on the 2×2). No times, no lantern row, no buttons | `sakina://pro` |
| **No times** (none stored, nothing stored yet after a fresh add, or every stored prayer is past) | "Open Sakina to update prayer times." with the same single lantern, no lantern row; buttons stay | opens the app |
| **No saved location** | "Set your location in Sakina.", same layout as no times | opens the app |

"Nothing stored yet" is **no times**, never locked: asking a Pro user to buy
what they own was ruled out on 2026-11-27 and still holds. Copy comes from
`PRAYER_COPY` and `WIDGET_COPY`; no new fixed string asks anything of the user
(CLAUDE.md voice rules).

### Screen reader

The root's label is what it shows: "Asr, 3:14 PM." (no "next", for the same
staleness reason as above); the messages read as their text ("Sakina Pro. Your
day with Sakina, on your Home Screen.", "Open Sakina to update prayer times.").
Each button's name is its label ("Journey, day 3" for "Journey · Day 3"). The
lantern row, its initials and the mandala are decorative and hidden. The verse
block reads as its text. Contrast: the 50% cream lanterns on the navy ground come
to about 4.6 : 1 (estimated by hand), above the 3 : 1 for graphics; check the
final colours.

### Look

Celestial Night only: background gradient `#112439` → `#07111E`, cream `#F3EBDD`
for words (the app's `Colors.text.primary`; the mockup used an approximation, the
builder takes the real token), the one gold `#D4AF37`. Hairlines and flat fills; no
glow, blur or shadow. Corner radius 24 dp (follow the system radius if the library
exposes it). Noto Serif for name and time. Button labels are Noto Sans in the
mockup; **built in Noto Serif** because no static Noto Sans TTF is bundled and the
library cannot use a variable font (swap in later by adding the TTF and changing
`FONT.strong` for the labels in `SakinaWidget.tsx`). The picker preview image is
rendered from the mockup, so it shows Noto Sans.
Always dark, as before.

## Data

No new personal-data keys.

- **Prayer** from `@widget_prayer_snapshot` (`PrayerSnapshot`, version 1), as
  today. The fields only the minaret scene used are dropped from the state:
  `asrShadow`, and `from`/`at` with `lineFill` (the line under the time, replaced
  by the lantern row). Rows already stored that still carry them are read and the
  extra fields ignored; the version stays 1. The Asr setting still changes the
  *times* (they come from the schedule), so the "recompute after an Asr,
  clock-format or location change" rule from the 2026-11-27 prayer spec stays.
- **Buttons** from the "Your path" timeline `@widget_snapshot`, which already
  knows Pro, the moment of day, today's check-in and the running Journey. A new
  pure function next to `widgetStateFor` derives the button set (slot 1 kind,
  Journey day or none, primary) from the same inputs, so there is still exactly
  one place the rules live, under Jest. It is stored with each entry. The mood
  and the reflection question are never stored.
- **Both snapshots are written whenever the widget is placed.** Today each is
  written only if its own widget is placed (`hasPlacedPrayerWidget`); with one
  widget there is one check.
- **Draw**: the background task and `redrawAndroidWidget` read both snapshots,
  pick the entry in force now in each (`prayerEntryAt`, `entryAt`) and hand both
  to one `SakinaWidget` component. It decides nothing about content.
- **Redraws**: on every app write and every 30 minutes (`updatePeriodMillis`
  1800000). A tap on a button does not redraw by itself; the app does when it
  writes the changed check-in or Journey day. The lit lantern and the printed
  prayer can be up to ~30 minutes late, more if Android holds updates while the
  phone sleeps. There is deliberately no "Next prayer" label, so a late draw
  still reads as true ("Asr at 3:14 PM").
- **Personal data and wipe**: unchanged. `@widget_prayer_snapshot` and
  `@widget_snapshot` are both overwritten with the locked state by
  `WidgetService.forget()` on sign-out and account deletion. The CLAUDE.md
  "Account Deletion" bullets that name `SakinaPath` and `SakinaPrayer` as two
  widgets are updated to one.

### Widget identity and existing installs

- **Keep the provider name `SakinaPrayer`** and its snapshot key for the new
  widget, so a prayer widget already on someone's Home Screen upgrades in place.
  Label "Sakina", description "The next prayer, and your day with Sakina."
- **`SakinaPath` has shipped (Ahmed, 2026-12-16), so it must not simply be
  removed**: Android drops a widget whose provider no longer exists, silently.
  Plan: **keep `SakinaPath` in `app.json` for one release as an alias that draws
  the same new widget** (`taskHandler` already switches on the widget's name),
  so nothing vanishes and the old Home Screen widget becomes the new one. Both
  names read and redraw the same snapshots; the snapshots are written when
  either is placed. Remove the alias in a later release. **Trap:** the app today
  decides whether to keep or delete the prayer snapshot with
  `hasPlacedPrayerWidget()`, which asks only for `SakinaPrayer`
  (`widgetService.ts`: `if (!prayer) await sink.forgetPrayerSnapshot()`). A user
  who has only the `SakinaPath` alias placed would have their prayer snapshot
  deleted on every write and see "Open Sakina to update prayer times." So that
  check, and the path one, must count either name. Two cleanups to check
  on a device, both unverified here: whether the alias can be hidden from the
  picker (Android's `hide_from_picker` widget feature, minimum API level not
  checked here; the library's plugin config does not list it, so it may need a
  small config-plugin change), and the
  picker label (the alias would otherwise list a second "Sakina"). If it cannot
  be hidden, label it "Sakina (earlier version)". Whoever has "Your path" placed
  at a 2×2 gets the new 2×2 layout; the picker's `minWidth`/`minHeight` do not
  resize an already-placed widget.
- Mention the change in the release notes: "Your path" and "Sakina prayer"
  become one widget.
- Plugin options: `resizeMode: "horizontal|vertical"`, `minWidth` and
  `minHeight` 110 dp (the library has no separate min-resize option; Android
  uses them as the minimum), `targetCellWidth` 4 / `targetCellHeight` 2 (Ahmed's
  choice: the main features only show on the 4×2),
  `widgetCategory` `home_screen|not_keyguard`, new `previewImage`.

## Verse block (tall, wide placements only)

Measured with the app's own planner (`verseTier` / `planRows` in `fit.ts`, the
"Your verse today" kicker included) over the 296 Quran verses at the 4×2's
content width (325 dp). What the planner draws, by the height free for the verse:

| Free height | Arabic + English | English only | Invitation instead |
|---|---|---|---|
| 54 dp (a 4×2, lantern row removed) | 0% | 0% | **100%** |
| 90 dp | 0% | 18% | 82% |
| 124 dp | 11% | 53% | 35% |
| 160 dp | 22% | 68% | 11% |
| 200 dp | 45% | 50% | 5% |
| 250 dp | 74% | 25% | 1% |

So the 4×2 can never carry a verse, and an under-sized block mostly shows the
invitation. (An earlier draft of this table left out the kicker and said 89% fit
at 130 dp; with the kicker the real figure is 53% English plus 11% both. That
draft also set the threshold at 320 dp, which Ahmed saw; it is raised to 360 here
because at 320 dp 35% of verses would show the invitation.)

- **Rule:** a verse block is drawn between the lantern row and the buttons only
  when the box is **at least 250 dp wide and at least 360 dp tall** (a 4×4 on
  Samsung's ~93 dp rows is ~372 dp; a 4×3 is ~280 dp and does not qualify). The
  header, lantern row, buttons, padding and gaps use about 196 dp, so 360 dp
  leaves about 164 dp: 11% invitation. Below either limit there is no verse block
  and the extra height goes into the spacer.
- **Width matters:** at a narrow 2×4 (about 140 dp of content width) the same
  200 dp of free height shows the invitation for 53% of verses, and 124 dp for
  90%. That is why the rule has a width limit.
- **What it draws** is chosen by the existing planner, richest that fits: Arabic
  and English with the reference, else English with the reference, else the
  invitation "Your verse is waiting for you." (`WIDGET_COPY.verseFallback`).
  Never cut, never shortened, never `maxLines` (CLAUDE.md, "Quoting Quran Text").
- **Which verse** is the existing rule (`verseState`): today's mood verse if it
  was chosen today and is a Quran verse, else the daily verse. A mood-chosen verse
  on a Home Screen others can see hints at the mood; this was already accepted for
  "Your path" and is carried over unchanged. The mood itself is never stored.
- **Data:** the verse is stored with the entry like the buttons; entries beyond
  the 7 days of daily verses have none and draw no verse block.
- Tapping the block opens `sakina://widget/verse`, like the Verse button.

## Layout and fit

Chosen by the box the library reports, as today, and never by measuring text
(JavaScript cannot measure it; the picture would cut silently):

- Width ≥ 250 dp: the 4×2 layout. Below: the 2×2 layout.
- Extra height goes into one spacer above the buttons, never into bigger type,
  except that a box 250 dp or more wide and 360 dp or more tall also gets the verse block above.
- The same rules as before: no `maxLines`, `truncate` or `adjustsFontSizeToFit`,
  every `TextWidget` has `allowFontScaling={false}`, no fragments or components
  that return null in the tree (the library's converter crashes on them), and a
  fit estimate (`fit.ts`) picks the first candidate layout that fits with a
  safety margin.
- **What gives way, in order, as the box shrinks** (the last candidate fits
  110 × 110 dp): the mandala, then the lantern row, then "· Day N" from the
  primary label, then type steps down (time 38 → 30 → 26). Never dropped: prayer
  name, time with its AM/PM, the primary button. Never shortened: any word.
- Worst cases to plan for: "Maghrib" with "12:08 PM" in the 2×2 (the mockup is
  tight there), and "Journey · Day 14" in the primary pill.

## What is given up

- The **Journey card and the reflection invitation** that "Your path" drew are
  gone; their features remain as buttons. The **verse card** survives only on
  placements 250 dp wide and 360 dp tall or larger; on a 2×2 or 4×2 the verse is a button.
- **The minaret scene** and the Asr shadow rule. Its dead code
  (`minaret.ts`, `prayerFit.ts`, `NextPrayerLine`, `lineFill`, `asrShadow`) and
  tests are deleted, not left behind.
- **Prayer time for free users.** Everything is Pro-only (Ahmed, 2026-12-16), so
  a free user sees the locked state instead of the next prayer, which is the
  thing his brief says nobody wants to open an app for. This is his decision, not
  an oversight; the lock state is at least tappable (it opens the Pro page).
- **Urgency.** With no countdown, Asr in ten minutes looks the same as Asr in two
  hours. Reminding the user is the notification's job, not the widget's.
- **How far through the day it is.** All non-next lanterns are identical on
  purpose; only the next prayer is marked.

## Tests

All under Jest on the development PC; the Swift/Kotlin side is not involved.

- The button-set function: a table test over Pro/locked, each moment, checked-in
  or not, question or none, Journey running/none/sensitive/done today.
- Every prayer name × every 12h and 24h time × every button label fits the 4×2 and
  2×2 layouts at 110 dp and at the Samsung sizes (`fit.test.ts` pattern).
- The tree rules above (no `maxLines`, fragments, null components), for every
  state (`SakinaPrayerWidget.test.tsx` becomes `SakinaWidget.test.tsx`).
- Verse block: absent below 250 dp wide or 360 dp tall; at or above both, for every verse in
  the app, the drawn tier is whole (Arabic and English, English, or the
  invitation) and never a clipped text (the `fit.test.ts` pattern over
  `quranContent`).
- The `SakinaPath` alias draws the same tree as `SakinaPrayer`.
- Lantern row: exactly one lit lantern, the other four byte-identical, in every
  prayer and size. This is the bug Ahmed found; it gets its own test.
- `pluginConfig.test.ts` declares one widget with the agreed options;
  `taskHandler.test.tsx` and `nativeGate.test.ts` updated; the widget task still
  never calls the database, network, purchases or `WidgetService`.
- Not testable here: how it looks and whether taps land. A tree test says the
  structure is right, not that it is beautiful. Before release, check on a
  Samsung with an EAS build: the 2×2 and 4×2 fit, text is not cut at the largest
  system font, and **a tap on a button does not also fire the root tap** (nested
  `clickAction`s inside a root `clickAction` are not verified).

## Left to the builder

- The exact lantern glyph (see "Lantern row") and the button icons. The mockup's
  heart, compass, book and pencil outlines are in `lantern-row.html`.
- Whether the verse slot is kept before check-in (see "Buttons").
- The new `previewImage` PNG for the widget picker, rendered from the mockup.
- Font weights available for Noto Sans in the bundled files.
- Updating CLAUDE.md's widget bullets and marking the two 2026-11-27 specs
  "superseded by 2026-12-16-android-widget-redesign-design.md".

## Decisions (answered by Ahmed, 2026-12-16)

0. **Check in after Dhuhr:** never the primary button (agreed after review).

1. **Prayer time Pro-only?** Yes, everything stays Pro-only. Cost recorded in
   "What is given up".
2. **Verse/Journey/reflection cards.** Keep the verse; it does not fit the 4×2,
   so it appears only at 250 dp wide and 360 dp tall and above ("Verse block"). Journey and
   reflection stay buttons.
3. **Default placement size:** 4×2.
4. **Old installs:** shipped; keep a `SakinaPath` alias for one release
   ("Widget identity and existing installs").

Still open for the builder to confirm on a device: nested taps, whether the
Verse button before check-in lands somewhere useful, and whether the alias can
be hidden from the picker.

## Calls made by the author

Marked here so they can be overruled: keeping the provider
name `SakinaPrayer`; the `SakinaPath` alias for one release; the 360 dp threshold for the verse block (raised from 320 after review); buttons 48 dp on the 4×2 and 40–44 dp on the 2×2; slot-1
rule (Check in → Reflect → Check in); locked state shows no buttons and uses "Your day with Sakina, on your Home Screen." (the old "Your path" copy) rather than the prayer copy; "no times"
keeps the buttons; no-countdown wording removed from screen-reader labels too;
the shell gradient and corner radius follow the mockup, not the system.

## Built differently from the above (recorded 2026-12-16, final review)

- Button heights step down to 36 dp at the smallest sizes (the table's 40–44 is the first choice); a "no times" / "no location" message drops its buttons at the very smallest sizes; the locked state never has buttons.
- One line of text is planned at 1.44 em, the font's own line (Android's `setLineHeight` does not shrink a single line below it). It was 1.15–1.25 until 2026-12-25, which squeezed out the gap above the 2×2's button.
- `SakinaPath` stays in the picker as "Sakina (earlier version)": the config plugin has no hide option. A widget placed from that entry in this release will have to be re-added when the alias is dropped, so dropping it must be announced, not silent.

## Visual review (2026-12-25)

The built widget was drawn on the PC with Android's text rules beside the
mockup, and five differences were fixed: the 2×2's gold rule ran into its
button; the name sat about 8 dp below the time on the 4×2; the lit lantern was
only 3 dp taller than the others; every word was Noto Serif Regular (now
`NotoSerif-SemiBold.ttf`, downloaded from the same Noto site as the others, for
the name, time, AM/PM, lit initial and button labels); and the mandala was
nearly invisible. Three smaller ones followed: the locked, no-times and
no-location screens were bare (now one lit lantern, and 17 sp words on the 4×2;
the lantern goes first when the box is small); "Journey · Day 14" lost its icon
(the label now steps down to 12 first); and an ayah number could sit alone on a
line (it is drawn with a non-breaking space before it, in the widget only; the
stored Arabic is untouched).

**First look on a Samsung (2026-12-26, 4×2):** gap, baseline, lanterns, fonts and
mandala match the drawing. The three buttons came out at different widths (276,
294 and 254 px): the library turns `flex` into a weight but leaves the width at
wrap-content, so a longer label made a wider pill. Every flex child of a row now
has `width: 0`.

**2×2 on the same phone:** resizing works, nothing is cut, and Journey opens
today's day. Two small faults fixed: the 2×2 has its own, smaller mandala centred
on the corner (at the 4×2's size it crossed the "PM"), and on the 4×2 a quarter
of the spare height now goes above the lanterns (it was 19 dp above, 30 below).
Reflect, Verse and these two fixes are still unchecked on a phone.
