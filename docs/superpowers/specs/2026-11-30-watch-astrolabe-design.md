# Next Prayer on the Watch ("The astrolabe") — Design

Date: 2026-11-30 · Status: **parked, not approved.** Ahmed (2026-11-30):
"this feature will come later not now." Nothing is built. Before any build,
answer "Open when this resumes" below and get Ahmed's approval · Branch:
`docs/watch-astrolabe-design` (from `feat/live-activity` at 67ec583, because
everything this builds on lives on that branch, PR #20).

## Intent

Ahmed (2026-11-30): "The astrolabe would look good for those using Apple
Watch or Android watches." Direction D of the next-prayer mockups
(`docs/superpowers/previews/live-activity/prayer-widget.html`,
`astrolabeWidget`) was not chosen for the Android Home Screen widget (the
minaret was), but it is a natural fit for a watch: a round dial, read at a
glance, and the only one of the four that gives a sense of how long is left
**without a number**.

The dial, as drawn on that page: engraved every quarter hour, noon at the top,
the hours 12, 18, 0 and 6 in Arabic numerals (١٢ ١٨ ٠ ٦), the night shaded as a
band inside the rim from sunset round to sunrise, the five prayers as notches on
the rim (the next one filled gold), a cream rule pointing at now, and a gold arc
from the rule to the next prayer's notch. The arc is the time left.

## What Ahmed decided (2026-11-30)

1. **Direction D, the astrolabe**, for watches.
2. **Both places: on the watch face, and one swipe away. Face first.**
3. **Apple Watch first; Android watches (Wear OS) later, as their own project.**
   This document designs the Apple Watch in full (Phase 1) and records what is
   known about Wear OS (Phase 2) so that project starts from facts, not from
   scratch. Phase 2 gets its own spec and its own approval before anything is
   built.

## Approaches considered

| | What | Cost | Verdict |
|---|---|---|---|
| 1 | **Apple Watch first, Wear OS later.** A small Sakina watch app with face spots (complications), fed a week of times by the iPhone. | One new watch app + one watch widget extension, both Swift/SwiftUI like the existing prayer card; one new phone-to-watch link in the existing native module. | **Chosen.** Reuses the iPhone card's language, tools and rules. Keeps the costly unknown (Wear OS) from holding Apple up. |
| 2 | Both watches together. | Everything in 1, plus a separate Kotlin watch app, our own Expo plugin to add it (Expo has none), a second phone-to-watch link, a separate Play upload and Wear OS review. Roughly twice the work and risk at once. | Rejected: one side stalling holds both. |
| 3 | Only the shortcut: draw the astrolabe in the prayer card's watch view (Live Activities appear on Apple Watch by themselves since watchOS 11). | A small change inside `targets/live-activity`. | Rejected as the main route: never reaches the watch face, only shows while a Pro user's card is running. Kept as an optional extra (see "Optional: the prayer card on the watch"). |

## Phase 1 — Apple Watch

### Where it appears

Apple Watch complications are WidgetKit accessory widgets (verified, Apple:
"Creating accessory widgets and watch complications"). One watch widget
extension serves every spot:

| Spot | Family | Shows |
|---|---|---|
| Round spot on the face | `accessoryCircular` (watchOS 9+) | The dial only: rim, the five notches, the rule at now, the gold arc to the next prayer. No words, no hour numerals, no quarter-hour ticks (too small to read). The noon tick at the top stays, so the dial has an up. |
| Corner of the face | `accessoryCorner` (watchOS 9+, watch only) | The gold arc and the next prayer's name and time. How Apple splits the corner between the small round content and the curved label is the builder's to fit (see "Left to the builder"). |
| Wide spot on the face, and the Smart Stack (one swipe of the crown) | `accessoryRectangular` | A small dial on the left (as the round spot); the prayer's name and its time on the right, as on the phone mockup. |
| The watch app's own screen (tap any spot) | — | The full astrolabe as on the mockup page: quarter-hour engraving, Arabic hour numerals, night band, notches, rule, arc, with the name and time in the centre. |

Text sketches (12:40, before Asr at 15:22):

```
 round            wide (face or Smart Stack)
  .-^-.            .-^-.
 /  |  \          /  |  \    Asr
|   ·)  |        |   ·)  |   15:22
 \     /          \     /
  '---'            '---'
 (gold arc from the rule round to Asr's notch)
```

Not offered: `accessoryInline` (a single line of text above the time on some
faces). It cannot draw the dial, and a bare "Asr 15:22" is generic. Can be added
later if asked.

### What every state shows

| State | When | Round | Corner / wide | Watch app | Tap |
|---|---|---|---|---|---|
| **Prayer** | Pro, located, a real day stored for now | Dial with arc | Dial (or arc) + "Asr" / "15:22" | Full astrolabe | Opens the watch app |
| **Locked** | Not Pro, or signed out (the `forget()` latch) | Empty dial: rim and noon tick only, no notches, no arc | "Sakina Pro" / "Prayer times on your watch." | "Prayer times on your watch come with Sakina Pro. Open Sakina on your iPhone." | Opens the watch app |
| **No times** | The stored days have run out, or nothing has arrived yet | Empty dial | "Open Sakina on your iPhone." | Same sentence | Opens the watch app |
| **No location** | No location was ever saved on the phone | Empty dial | "Set your location in Sakina." | Same sentence | Opens the watch app |

Rules carried over from the Android prayer widget spec
(`2026-11-27-android-prayer-widget-design.md`):

- **Nothing stored is "No times", never "Locked"** — locked would ask a Pro user
  to buy what they own, and the watch draws before the phone has sent anything.
- **Never Dubai's times** when no location was saved.
- **Only real days.** City users get a day only if Aladhan's calendar says it is
  that day (`loadWidgetTimings`); the watch never repeats one day's times across
  the week. It prints times, so it may only show a day whose own times are known.
- **No buying, signing in or settings on the watch.** Every locked or empty
  state sends the user to the iPhone.

### Never judge the user

- A prayer that has passed looks exactly like one that has not come yet: the
  five notches are identical outlines except the **next** one, filled gold.
  Nothing is ever "unlit", crossed, dimmed or red for a past prayer.
- The arc only ever runs forward from now to the next prayer. There is no arc,
  mark or colour for time since a prayer.
- No number counts down. No "in 23 min", no seconds, no `Text(timerInterval:)`.
  The arc is the only sense of time left (this matches the prayer card: no
  countdown anywhere).

### Look

- Colours are the Celestial Night tokens, as SwiftUI sRGB constants (like
  `LiveActivityStyle.swift`): gold `#D4AF37` for the arc, rim and the next notch;
  cream `#F5EDE3` for the rule and words; the night band a darker shade of the
  background. Hairlines, no glows, no shadows.
- **Rendering modes** (verified, Apple `WidgetRenderingMode`): on the watch,
  complications render in `fullColor` or `accented` "depending on the watch face
  and the user's settings". In `accented`, the system tints the accent group and
  the rest separately. **The gold arc and the next prayer's notch are the accent
  group** (`.widgetAccentable()`); rim, ticks and rule are the default group.
  So on a tinted face the arc and the next notch take the face's tint and still
  read as "the next prayer"; we never fight the face's colour.
- Complications draw no background of their own; the face's shows through. The
  watch app's screen uses the Celestial Night background (`#07111E` to
  `#0F1F30`), as the phone does.
- Words: the prayer name in English, the time in the user's 12/24-hour setting,
  as the phone formats it (`formatPrayerTime`). Arabic is used only for the four
  hour numerals on the full dial (Amiri, as the iPhone card already bundles
  `AmiriQuran-Regular.ttf`).
- The dial geometry is the mockup's: angle = (minute − 720) / 1440 of a turn,
  noon at the top. The mockup's `astrolabeWidget` is the reference drawing.

### How the arc moves

The watch draws from a timeline of entries handed to WidgetKit in advance, so
the arc shortens **every 5 minutes** (the mockup page says every 30, which was
a Home Screen widget limit; a watch timeline can carry finer steps at no extra
cost). It steps; it does not animate. When the rule reaches the next notch, the
next entry already shows the following prayer. Always-on (wrist down): the
system dims; nothing in the design depends on motion.

### Data: phone to watch

The watch cannot read the iPhone's App Group: an App Group is a container
shared by apps on one device (Apple, App Groups entitlement), and Apple's
channel between an iPhone app and its watch app is WatchConnectivity (verified).
Apple also says data from the iPhone "can't be your app's primary way of
accessing data" and WatchConnectivity should be "an opportunistic optimization"
(verified, "Keeping your watchOS content up to date"). Hence:

1. **The phone sends days ahead, not "the next prayer".** A `WatchSnapshot`
   holds every real day the phone knows (seven for GPS users, as many as
   Aladhan's calendar gives for city users, up to seven). Each day: date; the
   epoch second and the formatted time of Fajr, Dhuhr, Asr, Maghrib and Isha;
   the epoch second of sunrise. The formatted times already follow the
   user's 12/24-hour setting. Otherwise the snapshot is `locked` or
   `noLocation`. It carries a version field, as the other snapshots do.
   - **Sunset for the night band is Maghrib.** `PrayerTimings` stores no
     sunset. In every method the app uses, Maghrib is sunset or a few minutes
     after it (adhan.js adds 3 minutes for Dubai and Moonsighting Committee and
     7 for Turkey: read in `node_modules/adhan/lib/esm/CalculationMethod.js`).
     At this size 7 minutes is under 2° of the dial.
   - **No coordinates and no place names** are sent, as for every widget.
     Times only.
2. **Built from the same stored days** as the Android prayer widget
   (from `loadWidgetTimings`), keeping **only the real days** as
   `WidgetService.prayerTimeline()` does — not `prayerDays()`, which returns
   all seven padded days — with the same Hanafi/standard Asr and clock
   setting. One new pure builder beside
   `prayerTimeline.ts`, unit-tested the same way, with a parity test pinning
   its keys to the Swift decoder (as `widgetParity.test.ts` does today).
3. **Sent on the same occasions the widgets are written** (app use, the
   background top-up, Pro change, sign-out, a new location or Asr setting).
   On iPhone the prayer widget's write never happens
   (`widgetSink.hasPlacedPrayerWidget()` is false on iOS and
   `writePrayerSnapshot` returns early), so this is its own iOS branch in
   `WidgetService.write()`, taken only when `WCSession` reports `isPaired` and
   `isWatchAppInstalled` (both verified). Through the existing local module
   (`modules/sakina-live-activity`), with one new function, e.g.
   `sendWatchSnapshot(json)`, using `updateApplicationContext` (verified: the
   latest replaces the previous, may be sent while the watch is out of reach,
   delivered "when the opportunity arises").
4. **The watch keeps its own copy.** The watch app receives the context,
   stores it in a watch-side App Group shared with the watch widget extension,
   and asks WidgetKit to reload. The extension only picks the entry in force
   and draws, never decides a rule (as `WidgetSnapshotStore.swift` does).
5. **Locking reaches the watch late if the phone cannot reach it.** A sign-out
   or lapsed Pro sends a `locked` snapshot that also deletes the stored days on
   the watch, but until it arrives the watch keeps showing times. Accepted: it
   is at most the days already sent, which the user already had. The builder
   may additionally stamp the snapshot with the Pro entitlement's expiry (if
   RevenueCat gives one) so the watch locks itself on time.
6. **Account deletion**: `clearAllLocalUserData()` already ends in
   `WidgetService.forget()`; that path must also send `locked` to the watch, so
   deleting the account clears the watch's stored days too (CLAUDE.md,
   "Account Deletion & Local Data Ownership").

### Wiring

- Two new targets through `@bacons/apple-targets` 5.0.0 (already installed),
  whose source has a `watch` type ("Watch App (with companion iOS App)") and a
  `watch-widget` type ("Watch Face Complication"), the latter embedded in the
  watch app (`build/with-xcode-changes.js`). Its README warns: "I haven't tested
  all of these and they may not work." So:
- **Step one is a spike**, before any drawing: an empty watch app and one
  complication that draws a gold circle, through `expo prebuild` and one EAS
  development build, onto a real Apple Watch. **This needs Ahmed's word for the
  EAS build** (standing rule). If apple-targets cannot produce a working watch
  app, stop and come back to Ahmed; do not hand-edit `ios/`.
- New bundle IDs `com.lelahmed.sakina.watchkitapp` and its widget extension;
  EAS must create provisioning profiles for both (not yet verified).
- The watch app ships inside the iPhone app's update; Apple reviews it with it.
  App Store Connect will want Apple Watch screenshots for the listing (to
  confirm in App Store Connect when submitting).
- watchOS deployment target: 10 (the Smart Stack's rectangular widgets) unless
  the spike shows a reason for another.

### Optional: the prayer card on the watch

Since watchOS 11, a running Live Activity shows in the watch's Smart Stack by
itself, using the island's compact views; with
`.supplementalActivityFamilies([.small])` (iOS 18) the app draws its own watch
view (verified, Apple `ActivityFamily`). The prayer card's deployment target is
17.2, so this needs an `if #available(iOS 18, …)` guard. Drawing the small
astrolabe there would make a Pro user's watch match their phone while a card is
running. Worth doing once the watch widget's dial view exists, since it is the
same view; not required for Phase 1.

### Checks

- Jest: the snapshot builder (every state, a day boundary, a week running out,
  Hanafi Asr, 12-hour, a city user with fewer than seven real days, no location
  is never Dubai) and the parity test.
- On a real Apple Watch (the simulator cannot do WatchConnectivity transfers
  fully; Apple says to test them on paired devices): every state; a tinted face
  (accented mode); always-on; the phone switched off for a day (the watch keeps
  going); sign-out reaching the watch; a 12-hour phone.

### Non-goals

- Wear OS (Phase 2, own spec).
- A watch face of our own.
- Buying Pro, signing in, choosing a location or changing settings on the watch.
- Prayer notifications on the watch (the iPhone's already mirror there).
- Computing prayer times on the watch.

### Anti-goals (it has failed if…)

- Any number counts down, or anything implies a prayer was missed.
- It shows a time to a non-Pro or signed-out user (beyond the delay in Data 5).
- It shows Dubai's times, or a repeated day's times, as if real.
- It sends coordinates or a place name to the watch.
- It looks like a stock system gauge rather than the engraved dial.

## Phase 2 — Wear OS (later; recorded, not designed)

What is known, all verified against developer.android.com on 2026-11-30:

- **The watch side is a separate Kotlin app.** React Native does not run there,
  and `react-native-android-widget` covers Home Screen widgets only. Wear OS
  APKs are "separate from mobile APKs, and are uploaded and updated
  independently" in the Play Console, under the same package name and
  (recommended) the same listing; the form factor is added in Advanced settings.
- **Expo has no Wear OS support.** A community write-up added a `:wear` module
  with its own config plugin editing `settings.gradle`; two community packages
  exist for phone-to-watch messaging (`expo-wearable-messaging`,
  `react-native-wear-connectivity`), not evaluated.
- **Face spots are drawn by the watch face, not by us.** The app is a
  `ComplicationDataSourceService` that supplies data types such as short text,
  a ranged value (the face draws it, usually as a ring; it can be given as a
  value that moves on its own on API 33+) and images; a
  `ComplicationDataTimeline` hands over future entries. So on Wear OS the face
  shows the name, the time and a ring that empties — not our engraving.
- **One swipe away is a Tile**, built with Jetpack ProtoLayout and rendered by
  the system; an app-drawn bitmap can be shown (`InlineImageResource`). That is
  where the full astrolabe would appear.
- **Black background** for all apps and tiles (Wear OS quality rule WO-V13),
  not Celestial Night blue. A tile preview is required (WO-V10); a signed-out
  tile prompts sign-in (WO-V9; for us, "Open Sakina on your phone"). New apps
  target API 34 or higher.
- **Phone to watch** is the Wearable Data Layer API, Android phones only ("If a
  Wear OS device is paired with an iOS device, the Data Layer API won't work").
  The same `WatchSnapshot` (a week ahead) would travel this way.

Not verified for Phase 2: whether EAS Build and EAS Submit can build and upload
the Wear app; a Samsung Galaxy Watch test device.

## Left to the builder

- Exact sizes, stroke widths and the corner family's split, fitted on a real
  watch, keeping the mockup's proportions.
- How many timeline entries to hand WidgetKit at once (e.g. the next 24 hours
  at 5-minute steps, then reload), within WidgetKit's refresh budget.
- Whether `transferCurrentComplicationUserInfo` (iOS-only sender, wakes the
  watch app when a complication is on the face) is worth adding beside
  `updateApplicationContext`; it applies only when `isComplicationEnabled`.
- Screen reader labels: the words the spot shows ("Asr, 15:22." / "Sakina Pro.
  Prayer times on your watch."), as on Android.

## Builder's calls (Ahmed may override)

- **Pro only**, like the iPhone prayer card and the Android prayer widget.
  Proposed 2026-11-30; not objected to.
- The arc steps every 5 minutes, not 30. Proposed 2026-11-30; not objected to.
- No `accessoryInline`.
- The locked, no-times and no-location wording above.

## Open when this resumes

A builder check (2026-11-30) left three questions only Ahmed can answer:

1. **A real Apple Watch to test on?** Which model and watchOS version, paired
   to the iPhone that gets the builds. Every check needs one; the model also
   settles the watchOS 10 target and whether the optional watch view of the
   prayer card (watchOS 11+) can be checked.
2. **How spike builds reach the watch.** `eas.json`'s `development` profile is
   internal (ad hoc), so the watch's device ID must be registered with EAS
   first and both watch targets need profiles; TestFlight (the `production`
   route used for builds 11, 13, 16) skips that but sends an untested watch
   app through App Store Connect processing. Proposed: a development build.
3. **Which release.** Answered in part: "later, not now". Still to decide
   then: rebase onto `main` after PR #20 merges and ship in a later update
   (proposed), versus stacking on whatever iOS branch is open at the time.
   Once a watch target is in a branch, every iOS build from it carries the
   watch app, and the listing needs Apple Watch screenshots.

The research behind this page is from 2026-11-30. Re-check the platform facts
(especially `@bacons/apple-targets`' watch support and Expo's Wear OS story)
before planning; they move.

## Sources (read 2026-11-30)

Apple: [accessory widgets and watch complications](https://developer.apple.com/documentation/widgetkit/creating-accessory-widgets-and-watch-complications),
[WidgetFamily](https://developer.apple.com/documentation/widgetkit/widgetfamily),
[WidgetRenderingMode](https://developer.apple.com/documentation/widgetkit/widgetrenderingmode),
[keeping watchOS content up to date](https://developer.apple.com/documentation/watchos-apps/keeping-your-watchos-app-s-content-up-to-date),
[WatchConnectivity](https://developer.apple.com/documentation/watchconnectivity),
[updateApplicationContext](https://developer.apple.com/documentation/watchconnectivity/wcsession/updateapplicationcontext(_:)),
[isWatchAppInstalled](https://developer.apple.com/documentation/watchconnectivity/wcsession/iswatchappinstalled),
[ActivityFamily](https://developer.apple.com/documentation/widgetkit/activityfamily),
[App Groups](https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.application-groups).
`@bacons/apple-targets` 5.0.0: README and installed `build/` source.
Google: [tiles](https://developer.android.com/training/wearables/tiles),
[Data Layer](https://developer.android.com/training/wearables/data/data-layer),
[packaging](https://developer.android.com/training/wearables/packaging),
[Wear OS quality](https://developer.android.com/docs/quality-guidelines/wear-app-quality),
[ComplicationDataSourceService](https://developer.android.com/reference/androidx/wear/watchface/complications/datasource/ComplicationDataSourceService),
[ComplicationDataTimeline](https://developer.android.com/reference/kotlin/androidx/wear/watchface/complications/datasource/ComplicationDataTimeline),
[InlineImageResource](https://developer.android.com/reference/androidx/wear/protolayout/ResourceBuilders.InlineImageResource).
Community (not primary): [arvo.guru on a Wear OS Expo plugin](https://arvo.guru/blog/wear-os-strength-training-gap).
