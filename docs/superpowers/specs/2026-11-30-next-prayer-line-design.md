# One "Next Prayer" Line on iPhone and Android — Design

Date: 2026-11-30 · Status: awaiting Ahmed's approval · Size: small change

## Intent

Ahmed: "progress bar needs work. it does not look consistant", about "the line
under the next prayer on the iphone card and android card". He chose **the same
line on both phones** and **option 1: Android copies the iPhone bar**.

Found when looking:
- **iPhone card** (`NextPrayerLine`, `targets/live-activity/SakinaLiveActivity.swift`)
  draws the line two ways. With the previous prayer known, it's Apple's linear
  `ProgressView(timerInterval:)` tinted gold. Without it, it's our own capsule in
  `Palette.track` (cream at 14%). Same spot, two looks.
- **Android widget** has no such line. Its gold line is the minaret's shadow, which
  changes on purpose with each prayer and is absent at Fajr and Isha.

## Design

**The line, everywhere:** under the next prayer's time, 30 wide, fills from the
previous prayer to the next. Empty when the previous prayer is unknown. Never on
the locked, "Open Sakina…" or "Set your location" states.

**iPhone:** keep Apple's bar, the only line iOS fills smoothly with no pushes. When
the previous prayer is unknown, draw the **same Apple bar at zero**
(`ProgressView(value: 0)`, linear, gold tint) instead of the separate capsule.
Nothing else on the card changes.

**Android** (`SakinaPrayerWidget`): a still copy of that bar, under the time.
- Size and colours: 30 × 3 dp, rounded ends, track cream at 14%, fill gold
  `#D4AF37`. These are provisional and get corrected against a screenshot of the
  iPhone bar on Ahmed's phone, so Android matches what Apple actually draws.
- One line of name and time: the bar sits right-aligned under the time. Stacked:
  under the time, left-aligned. The fit rules make room for it (2 dp gap + 3 dp
  bar) at every Samsung size, and the fit test covers it.
- The fill is worked out when the widget is drawn:
  `(now − previous prayer) ÷ (next − previous)`, clamped to 0–1. So it steps
  forward at each redraw (about every 30 minutes) and is full by the time the
  prayer comes.
- **Data:** each prayer row in `@widget_prayer_snapshot` gains the two instants
  it needs, `from` (the previous prayer, or null) and `at` (this prayer), in epoch
  seconds. These are times only, nothing about place. Rows stored before this
  change have neither, and draw an empty bar until the app next writes.
  The snapshot stays version 1.
- The minaret's shadow stays in the scene above, unchanged.

## Decided after the build: one gold line (2026-11-30)

On the Android preview Ahmed saw "2 progress bar now. one below the mosque and
pillar": the minaret's gold shadow beside the new bar. From three drawn options
(`docs/superpowers/previews/live-activity/shadow-options.png`) he picked
**"B · Faint shadow"**. The shadow (Dhuhr, Asr with its tick, Maghrib's fade) and
Fajr's first-light edge are now faint cream marks on the ground (cream at 30%),
and the bar under the time is the only gold line. The sun and the time stay gold.
The Asr shadow still shows the standard or Hanafi length.

## Approaches

1. **Android copies the iPhone bar (chosen).** iPhone keeps its smooth fill;
   Android matches its look.
2. **Our own drawn line on both.** Rejected: iOS cannot fill a custom line by itself,
   so on iPhone it would only jump at each prayer.
3. **Restyle Apple's bar.** Rejected: it needs trial and error on a phone, and a
   later iOS version could draw it differently.

## Left to the builder

- How the screen reader reads the line: nothing extra; the label stays "Asr, 15:22."
- The tests: Android fill at 0, half and full, unknown previous → empty, old rows →
  empty, fit with the bar at every size, no bar on messages. Plus a source check
  that the iPhone fallback is a `ProgressView`, not a `Capsule`.

## Phone checks

- iPhone: the line looks the same on the first prayer after the card starts as on
  later ones. **Send a screenshot of it** so Android can copy its exact thickness
  and track.
- Samsung: the bar sits under the time at every grid size, and is full near the
  prayer.
- The iPhone change only shows in a new iOS build; Swift cannot be compiled or
  checked here.
