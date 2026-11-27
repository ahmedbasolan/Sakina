# Square Home Screen Widget on Android (Samsung) — Design

Date: 2026-11-27 · Status: draft, awaiting Ahmed's approval

Companion to `2026-11-11-square-widget-design.md` (the iPhone widget, "Your
path"). Read that first: this document only says what is **different** on
Android. Every product rule there holds here unless a section below says
otherwise.

## Intent

The same square widget for Android phones (Samsung first, as Ahmed asked:
"whats the plan for samsung?"). It keeps a Pro user one tap from Sakina's own
daily loop: the check-in in the morning, their Journey from Dhuhr, the
reflection invitation from Maghrib.

## What carries over unchanged (decided by Ahmed for iPhone)

- Sakina's own features, never prayer times; switches at the user's prayer
  times (morning / afternoon / evening / night).
- Pro only; a locked state for everyone else.
- Sensitive Journeys show "Your Journey", never their name
  (`src/constants/journeyPrivacy.ts`, default sensitive).
- The check-in question stops at Dhuhr; nothing on the widget asks anything
  after that.
- The evening state is always "A question is waiting for you." with its
  reference — the question itself is never written for the widget.
- Never judge or guilt; complete text or none.
- Sign-out and account deletion clear it and keep it locked until a new
  session (`@widget_forgotten`).

## What is different on Android

1. **There is no prayer card on Android.** The Dynamic Island / Lock Screen
   card is iPhone-only, so on Android the card is always "off" and the widget
   shows the verse after a check-in (the iPhone rule "never twice on one
   phone" already says exactly this). No new rule.
2. **Android has no planned timeline.** iOS shows 30 days of entries on time
   by itself. An Android widget is redrawn only when something asks.
3. **The widget is drawn as a picture.** The library renders our layout to an
   image (its own limitations page: "render the React Native views to an
   image, and then show that image in the widget"). Text that does not fit is
   silently cut by the picture's edge, and nothing in JavaScript can measure
   text.
4. **No Georgia.** Android has no Georgia; the app uses the system `serif`
   (Noto Serif) on Android already.

## Builder's calls (mine, not Ahmed's — he may override)

- **Library: `react-native-android-widget` 0.26.0** (Expo config plugin,
  supports the New Architecture, peer `expo >= 54`; read from the published
  package on 2026-11-27). It lets the widget be written in the app's own
  TypeScript, so the rules stay in one place. Expo's own `expo-widgets` is
  alpha and needs a newer Expo SDK than Sakina's 54; not used.
- **Reuse the timeline.** `WidgetService` already builds the 30-day entry list.
  On Android it stores that same list in AsyncStorage (`@widget_snapshot`)
  instead of the App Group, and asks the widget to redraw. The widget picks the
  entry in force *now* every time it is drawn — the same rule as the Swift
  `WidgetSnapshotStore.upcoming`.
- **Redraw every 30 minutes, plus on every app write.** The plugin's
  `updatePeriodMillis: 1800000` (Android's minimum). So a switch at Fajr,
  Dhuhr or Maghrib can show up to about 30 minutes late (later if Android
  holds updates while the phone sleeps). The app redraws it at once whenever
  something changes in the app (a check-in, a Journey day, sign-out).
  Exact-time switching (alarms at each prayer) is possible later; see "Open".
- **Text fitting without measuring.** Each text block picks its version in
  TypeScript from the widget's real size (`widgetInfo.width/height`, dp) using
  a deliberately pessimistic estimate of characters per line and line height
  for that font size. When the estimate says a version might not fit, the next
  version is used, ending at the `fallback` line, as on iPhone. Pessimistic
  means a short verse is sometimes shown as English only or as "Your verse is
  waiting for you." when it would in fact have fitted — that is the price of
  never cutting one. The real fit is checked on a phone (see "Phone checks").
- **Never** `maxLines`, `truncate`, or `adjustsFontSizeToFit` on any text
  (the library's `adjustsFontSizeToFit` shrinks text down to 1 sp — an ayah
  could become unreadable rather than cut). `allowFontScaling: false` on every
  text, so the user's font-size setting cannot push a verse past the edge;
  the fit estimate uses the fixed size. A test enforces all four.
- **Fonts bundled into the widget** through the plugin's `fonts` option:
  Amiri Quran (already in the app via `@expo-google-fonts/amiri-quran`) and
  Noto Serif Regular + Italic (SIL Open Font License; source and licence
  recorded in the commit). Without bundling, the widget falls back to the
  default sans-serif.
- **Look:** the Celestial Night gradient (`backgroundGradient` TOP_BOTTOM
  `#07111E` → `#0F1F30`), the mandala past the top-right corner drawn as an
  inline SVG from the same geometry as the iPhone `MandalaShape`, and the gold
  hairline along the top. Always dark; no light variant.
- **Size:** a 2 × 2 cell widget (`targetCellWidth: 2`, `targetCellHeight: 2`,
  `minWidth`/`minHeight: '110dp'`), not resizable in v1 (`resizeMode:
  'none'`). Samsung cell sizes vary by grid; the layout reads the real size.
- **Home Screen only.** `widgetCategory: 'not_keyguard'`: Android 16 QPR2 can
  put third-party widgets on the Lock Screen, which would show a Pro user's
  day to anyone holding the phone.
- **Taps** use `OPEN_URI` with the same `sakina://` links as iPhone
  (`check-in`, `pro`, `widget/journey|reflect|verse`), which already land with
  Home underneath. The gentle state uses `OPEN_APP`.
- **Picker entry:** label "Sakina", description "Your day with Sakina:
  check-in, Journey and reflection.", and a preview image generated from the
  check-in state by a script (sharp, already a dev dependency), not drawn by
  hand.
- **Screen reader:** an `accessibilityLabel` on the root with the state's
  visible text.

## Data

- Key `@widget_snapshot` in AsyncStorage holds the same JSON the iPhone gets
  (`WidgetSnapshot`, version 1). Written by `WidgetService` on Android only.
- It is personal data: `WidgetService.forget()` removes it and redraws the
  widget as Locked. CLAUDE.md's "Account Deletion & Local Data Ownership"
  line for the widget gains the key.
- The widget's task runs in the app's own JavaScript process with no screen.
  It must only read AsyncStorage and draw — no database, no network, no
  services that start timers — so it stays fast and cannot fail on a cold
  start in the background.

## Non-goals

- The Samsung **Now Bar** / Android 16 Live Updates (the iPhone prayer card's
  equivalent). Google has opened Live Updates mainly to delivery, navigation
  and ride-hailing apps; revisit when that widens.
- Resizable or larger widgets, Lock Screen widgets, buttons inside the widget.
- Exact-time switching at prayer times (v1 accepts up to ~30 minutes late).

## Anti-goals (it has failed if…)

- A verse is cut off or shrunk unreadable on any Samsung grid size.
- A crisis or repentance Journey's name appears on the Home Screen.
- The reflection question or the mood appears anywhere in `@widget_snapshot`.
- A signed-out account's day is still on the widget.
- "How is your heart today?" is still showing at night.

## Phone checks (cannot be done on the development PC)

On a Samsung on One UI (and one non-Samsung Android if available):

- The widget appears in the picker with its preview, adds as 2 × 2, and shows
  the right state for the time of day.
- Every state's text fits at the default grid (4 × 5 / 4 × 6) and the densest
  grid the launcher offers; record the longest verse that showed with Arabic.
- A check-in changes it within seconds; the Dhuhr and Maghrib switches arrive
  within about 30 minutes.
- Each tap lands right, with the app open and with it closed (then Back).
- Sign-out turns it Locked; a non-Pro account sees Locked.
- Dark mode, "Battery saver" and a restart of the phone do not leave it blank.

## Open, for Ahmed

1. ~~Up to ~30 minutes late at prayer-time switches acceptable for the first
   version?~~ **Decided 2026-11-27: yes, 30 minutes is fine.** Exact
   switching stays a non-goal for v1.
2. **Which Android phone** will you test on? The first Android build would go
   to Play internal testing; I start it only when you ask.
3. **Order:** this can be built now, but it only reaches people once Sakina is
   live on Google Play (still waiting on 12 testers for 14 days).
