# Real City Times for the Prayer Card and Notifications, and a Day Sky — Design

Date: 2026-11-30 · Status: awaiting Ahmed's approval · Size: small change

Follows `2026-11-27-android-prayer-widget-design.md`, which gave the widgets real
calendar days for city users and left the prayer card and notifications on the old
copied week ("Notifications and the iPhone prayer card keep their own loading
unchanged").

## Intent

Ahmed asked for something on iPhone after the Android work, and chose: **"fix the
city times on iphone too"**, then **"both, card and notifications"**. A user who
typed a city instead of sharing GPS gets one day of times, repeated across the
week. The prayer card (iPhone) and the prayer notifications (both phones) are
scheduled a week ahead from that copy, so days 2–7 run a few minutes off, more in
far-north cities in winter, for anyone who doesn't open the app daily.

He also said the prayer widget's **Dhuhr and Asr skies "feel like it is still night
time"**, and picked **B · Bright day** from the options drawn on 2026-11-30
(`docs/superpowers/previews/live-activity/day-sky-options.png`).

## Part 1 — one week of real times for everything

- **Goal:** the prayer card, the prayer notifications (plus the spiritual reminders
  and mood check-ins scheduled from the same week) and the widgets all use the same
  week: real calendar days for city users, from `loadWidgetTimings`
  (`src/services/schedulingTimings.ts`).
- **How:** `loadSchedulingTimings()` returns `(await loadWidgetTimings()).weekly`.
  Its two callers, the background top-up and the prayer-card switch, follow
  automatically. Home (`useHomeData`) stops building its own week for the card and
  notifications and uses `loadSchedulingTimings()` too. If that fails, it falls back
  to the day it already fetched, so nothing is lost.
- **Unchanged:** GPS users (already 7 computed days); the times Home shows on screen;
  no saved location still means Dubai for the card and notifications, as today (only
  the widget asks for a location, per the 2026-11-29 decision); the widget code.
- **When fewer than 7 real days are known** (next month couldn't be downloaded), the
  week is filled with the last real day, as today, so no reminder disappears. Unlike
  the widget, the card and notifications don't hide a filled day. This is the same
  trade-off the app already makes, now on far fewer days.
- **Anti-goals:** losing any notification that is scheduled today; a second network
  fetch per Home open (the calendar month is cached, one request per city per month).

## Part 2 — a daytime sky for Dhuhr and Asr

- In `src/widget-android/minaret.ts` `SKIES`:
  - Dhuhr `#3a76ad` → `#9cc4e2`;
  - Asr `#3c6c98` → `#8fb0c8` at 0.65 → `#e0c393` (a warm hint low in the afternoon sky).
- Fajr, Maghrib and Isha are unchanged, and the words stay on the dark ground strip.
- The picker preview (`scripts/build-android-prayer-widget-preview.mjs`, the Dhuhr
  scene) gets the same Dhuhr sky and is re-run. The mockup page's skies table is
  updated to match, so the reference stays true.

## Approaches

1. **One loader for everything (chosen).** Every caller gets the same week, so the
   card, notifications and widgets can never disagree. It's the smallest change and
   reuses the calendar fetch and cache built for Android.
2. **Change only the background paths and leave Home as it is.** Rejected: Home
   reschedules on every open, so it would put the copied week straight back.
3. **Work out the times on the server for the card.** Rejected: it fixes the card
   only, not the notifications, and it moves the prayer calculation away from the
   app's settings.

## Left to the builder

- The exact fallback wiring in `useHomeData` and the tests that pin it: a city user
  near month end; a failed download keeping today's schedule; GPS unchanged.
- Updating the tests that assert the old copied week.

## Phone checks

- A city-lookup user (location typed): the card's board and the notification times
  are right on day 5 without opening the app, and near month end.
- The widget's Dhuhr and Asr scenes read as daytime on the phone.
