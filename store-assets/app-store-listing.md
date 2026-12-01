# App Store — version metadata (en-US)

> **Ship gate.** 1.5 is live (released 2026-10-20) and its text says **10
> journeys, 8 free**, which is true of the 1.5 build. Section "1.6" below
> applies to the first iOS build cut from `main` at or after `ac4cce6`
> (2026-11-20), and says **12 journeys, 10 free**, which is **false** on 1.5.
> So never paste the 1.6 promo text into the live 1.5 version, even though
> promo text can be edited there, and do not submit the Journeys page's new
> promo text until 1.6 is live. Name, subtitle, keywords and description
> change only with a new version.

## 1.6 — approved by Ahmed 2026-12-01 (build 18, `main` at 349b165)

Carries the iPhone prayer card (Lock Screen + Dynamic Island) and the "Your
path" Home Screen widget (both Sakina Pro), Ramadan Reset and Career Choice (new
Pro-only journeys), frees Marriage Seeker and Death Awareness, and gives typed-city
users each day's own prayer times. Ahmed: "no test flight. go straight for a new
update. also keep aso consider" — so 1.6 went to review without TestFlight testing.

### App name / subtitle — unchanged from 1.5
`Sakina: Quran Verses by Mood` / `Daily Ayah, Journeys & Tafsir`. "Quran Verse
Widget" was considered and NOT used: the widget mostly shows the check-in, the
Journey day and the reflection, not a verse every day.

### Keywords  (limit 100) — 96
day,dua,dhikr,hadith,islamic,muslim,prayer,times,salah,journal,widget,reminder,surah,lock,screen

`reflection` → `widget`. App Store autocomplete (US, 2026-12-01) returns real
searches for quran widget, quran verse widget, ayah widget, islamic widget, muslim
widget, prayer times widget, daily quran verses widget and quran lock screen; Apple
joins `widget` with quran / verses / ayah / islamic / muslim / prayer / times from
the name, subtitle and keywords. Nothing for dynamic island prayer, prayer live
activity, adhan widget or salah widget. "quran reflection" has almost no demand.
A competitor, "Sakina – Islamic Widgets", shows for "islamic widget".

### Promotional text  (limit 170 — editable any time, not indexed) — 134
Your next prayer on your Lock Screen, your day on your Home Screen, and a verse for how you feel. 12 guided journeys, 10 of them free.

### Description
The "Full description" in `play-listing.md`, verbatim (updated 2026-11-20:
twelve journeys, ten free; topics now include Ramadan and career decisions).

### What's New
• New for Sakina Pro on iPhone: a prayer card on your Lock Screen and in the Dynamic Island, with the next prayer, today's prayer times, a verse, and a lantern to light as you remember Allah. Turn it on in Settings.
• New for Sakina Pro: a Home Screen widget that follows your day: a check-in in the morning, your Journey day in the afternoon, and a question to reflect on in the evening.
• Two new journeys for Sakina Pro: Ramadan Reset, seven days to ready your heart for Ramadan, and Career Choice, seven days for a decision about your work.
• Marriage Seeker and Death Awareness are now free for everyone. That makes 10 of the 12 journeys free.
• If you typed in your city instead of sharing your location, prayer times and reminders now use each day's own times all week.

Add any other change in this release only after checking it against the
1.5 build's commit, as the rule under "Release-note claims, checked" says.

### Screenshots — two added at the front of the iPhone set
`00a-pray-lock-screen` (PRAY · YOUR NEXT PRAYER ON YOUR LOCK SCREEN · WITH SAKINA
PRO) and `00b-path-home-screen` (GLANCE · AT YOUR DAY FROM YOUR HOME SCREEN · WITH
SAKINA PRO), by `store-assets/app-store/_compose-features.js`. The screens are
DRAWN from the card's and widget's own layout, not captured (no TestFlight build
was installed): replace them with real captures once 1.6 is on a phone. iPhone
only; the iPad set is unchanged (iPad has no prayer card).

Entered 2026-12-01 in the "iPhone with Face ID (large display)" slot (1284x2778),
which the required medium slot scales from. Apple allows 10, so **BEGIN was
dropped**. Order: PRAY, GLANCE, FIND, UNDERSTAND, EASE, GROW, KEEP, BUILD, SAVE,
READ (checked by file name after upload).

### Entered in App Store Connect 2026-12-01
Version 1.6 created; promo text, description, keywords and What's New saved and
re-read after reload, all four matching this file by SHA-1; build 18 (1.6.0)
attached; App Review notes gained a "NEW IN 1.6" section (how to switch on the
prayer card and add the widget); App Privacy published (Device ID linked, App
Functionality, not tracking; Coarse Location now linked). **Submit for Review is
Ahmed's.**

### Privacy — updated 2026-12-01 for the prayer card
The prayer card sends our server a random device ID made by Sakina, the RevenueCat
user ID, the time zone, the week's prayer times and Apple's push codes. Policy:
sakina-legal 1deee68 adds "Prayer card on iPhone", "Home Screen widgets", Apple
Push Notification service, and the card's retention. App Privacy in App Store
Connect: add Device ID (linked, App Functionality); Coarse Location → linked.

### Localizations — entered and verified 2026-12-01
Updated the same day to match the approved en-US 1.6 listing, then entered in all
eight languages (en-GB, id, tr, ur-PK, ms, ar-SA, fr-FR, fr-CA):
- **Promo text** in every language now leads with the prayer card and the widget
  (en-GB uses the en-US text).
- **Keywords:** "widget" added everywhere. App Store autocomplete on 2026-12-01 showed
  widget searches in every one of these storefronts (GB "quran widget", ID "widget
  sholat", TR "namaz vakti widget", MY "waktu solat widget", SA ويدجت, FR "widget
  coran"). To make room: en-GB dropped `ayat` (the subtitle already says Ayah), id
  dropped `renungan`, tr dropped `dualar` (`dua` stays), fr dropped `duaa` (`douaa`
  stays). ar-SA added both spellings, ويدجت and ودجت.
- **What's New** gained the prayer card and widget lines at the top and the city-times
  line at the end, like en-US.

Checked by reading the saved localizations back from App Store Connect after a reload:
all nine (en-US included, unchanged) match the file by SHA-1. Written by an AI
assistant; still not reviewed by native speakers.

Drafted 2026-11-20:
`store-assets/app-store-localizations-1.6.json`, built from the live-1.5 record
(`app-store-localizations.json`, left unchanged). Only the journey counts change
(12, 10 free), plus Ramadan and career decisions in each topic list and a new
What's New per language. Names, subtitles and keywords are identical to 1.5.
Grammar around the numbers is adjusted per language (Arabic `12 رحلة`, Turkish
`10'u`). Not reviewed by native speakers: have one read each language before
entry. Check with `node store-assets/check-localizations.cjs app-store-localizations-1.6.json`.
Once 1.6 is live, make the 1.6 file the record and retire the 1.5 one.

### Claims in 1.6's What's New, checked

| Claim | Evidence |
|---|---|
| Ramadan Reset and Career Choice are new, 7 days each, Pro-only | 0209df4, authored 2026-11-20, after 1.5's release on 2026-10-20; `staticPaths.ts` `duration: 7`; `access: 'pro_exclusive'` in `journeyAvailability.ts` |
| "ready your heart for Ramadan" | the path's own `description` |
| Marriage Seeker and Death Awareness now free | 0209df4: both moved from `pro_exclusive` to `free` |
| 10 of the 12 journeys free | `AVAILABLE_PATHS` on `main` (ac4cce6): 12 entries, 2 `pro_exclusive`, 3 `free`, 7 `early_access` all past their 30-day window |
| Prayer card: next prayer, today's prayer times, a verse, a lantern; Pro; on in Settings | PR #20 (merged 349b165): `SakinaLiveActivity.swift` (board of five prayers, verse, LightLanternIntent); `liveActivityService` requires Pro and the Settings switch |
| Home Screen widget: check-in morning, Journey afternoon, reflection evening; Pro | `widgetState.ts` (`widgetStateFor` by moment), spec 2026-11-11 "States"; locked without Pro |
| Typed-city users get each day's own times, prayer times and reminders | c88f165: `loadSchedulingTimings` = `loadWidgetTimings().weekly` (calendar days) for the card, notifications and widgets |

## 1.5 — chosen 2026-10-13 (Option A)

**Entered in App Store Connect 2026-10-13**: version 1.5 created (Prepare for
Submission, no build). Name and subtitle (App Information) plus promo, description,
What's New and keywords saved and re-checked after reload (description and What's
New by SHA-1 against this file). Live 1.4 untouched, its promo text included.
App Review notes on 1.5 corrected: the mood flow ends in a reflection question, not
a "practical spiritual action"; and the paywall is reached in guest mode, because the
Pro demo account now opens the supporter screen from Settings.

### Localizations — entered and verified 2026-10-14

**Every new localization also needs two URLs, or "Add for Review" refuses the version.**
They were missed on 2026-10-14 and filled on 2026-10-15: the version page's Support URL
(`https://ahmedbasolan.github.io/sakina-legal/`) and App Privacy's Privacy Policy URL
(`https://ahmedbasolan.github.io/sakina-legal/privacy.html`). Both are set per language.
Source of truth: `store-assets/app-store-localizations.json`; run `node store-assets/check-localizations.cjs`
after any edit (Apple limits + no repeated word per locale). Eight added: English (U.K.),
Indonesian, Turkish, Urdu, Malay, Arabic, French, French (Canada). All 8 names/subtitles and
all 32 version fields were read back from App Store Connect after reload and matched the file
(fields by SHA-1). Screenshots and the header fall back to English (U.S.).

Why these: Apple's storefront table (developer.apple.com/help/app-store-connect/reference/
app-store-localizations) makes **English (U.K.) the default language** in Indonesia, Türkiye,
Pakistan, Malaysia, every Gulf state, Morocco, Algeria, Tunisia, Egypt and Senegal, with the
local language as the additional one; France defaults to French. Before this, all of those
stores fell back to the US listing. Keywords per locale come from App Store autocomplete in that
storefront (e.g. Indonesia: al quran, dzikir, tafsir ibnu katsir; Türkiye: kuran, tefsir, dualar,
"ayetler kilit ekranı"; Saudi: تدبر القرآن, تفسير ابن كثير; France: verset du jour coran, dhikr).

Honesty rule: the app UI is English only, so every localized description carries a LANGUAGE
section saying so (verses shown in Arabic with an English translation). Do not add keywords that
imply a local-language translation (e.g. Indonesian "terjemahan", Turkish "meal").

App Store Connect quirk: adding two new localizations before one Save makes the second fail
with a false "app name already being used" error. Add one language per page load, and click
Save twice (the first click often does not register).
Not reviewed by native speakers. Worth a quick read by one per language before release.

### Screenshots — uploaded to 1.5 on 2026-10-13
Order on both iPhone (Face ID large, 1284x2778; the required 6.1/6.3" slot scales
from it) and iPad 13": FIND, UNDERSTAND, EASE, GROW, KEEP, BUILD, SAVE, READ, BEGIN.
UNDERSTAND is new. The iPad set was re-uploaded from the repo because ASC still held
an older capture set in a different order (BEGIN first). Known stale, kept by Ahmed:
FIND shows the old ungrouped grid with Guilty as "Nadam"; GROW shows Rizq as 14 days.

### Categories — swapped 2026-10-13 (was Lifestyle / Reference)

**China mainland removed from availability on 2026-10-19 (174 of 175 regions).** Apple held 1.5
under 2.1 (2026-10-18): it says the app has "book or magazine content" and needs a Chinese
Internet Publishing License (网络出版服务许可证) to be sold in China mainland. 1.4 passed with
Lifestyle as the primary category, so the switch to Reference is the likely trigger. Ahmed chose
to drop China rather than undo the category. Hong Kong and Taiwan stay. Restoring China needs
that licence first.
Primary **Reference**, secondary **Lifestyle**. Apple's category guide lists
"religion" under Reference and has no Religion category; Muslim Pro, Quran Majeed,
Quran Widgets, Daily Quran – Verse a Day, Bible Chat and Hallow are all Reference
first; faith apps in the top-100 free chart that day: Reference 33 (US) / 22 (GB) /
40 (AE), Lifestyle 1 / 0 / 4, Health & Fitness 0 / 0 / 0. Ships with 1.5.

### App name  (limit 30) — 28
Sakina: Quran Verses by Mood

### Subtitle  (limit 30) — 29
Daily Ayah, Journeys & Tafsir

### Keywords  (limit 100) — 100
day,dua,dhikr,hadith,islamic,muslim,prayer,times,salah,journal,reflection,reminder,surah,lock,screen

### Promotional text  (limit 170 — editable any time, not indexed)
A verse for how you feel, the meaning behind it, and journeys to live it. 10 guided journeys, 8 of them free.

### Description
The "Full description" in `play-listing.md`, verbatim (updated for 1.5: eight
free, Pro early access).

### What's New
• Prayer Leadership now asks who is leading, with versions of six days written for women leading women.
• Trusting the Results is now free for everyone. That makes 8 of the 10 journeys free.
• Rizq Revolution is now 7 focused days, and your progress carries over.
• Sakina Pro subscribers get new journeys 30 days before everyone else, and a new screen showing what their support has built.
• Shared verse cards now frame the photo the way your screen does.

### Why Option A

Measured 2026-10-13 against App Store autocomplete (US, `clientApplication=Software`)
and the iTunes Search API. Sakina (0 ratings) ranked below 50 for every query
tried, including "daily quran verses", its own 1.4 name word for word, because
those fields are held by apps with 95 to 240k ratings. So the name now says what
the app IS (a verse chosen for your mood) and the subtitle carries the features
and the winnable terms:

| Phrase (autocomplete suggests it) | Matched by | Top of the field |
|---|---|---|
| quran journey / my quran journey / muslim journey | name `quran` + subtitle `journeys` | 0 to 8k ratings; #1 for "quran journey" has 0 |
| daily ayah | subtitle | thin |
| daily quran verses | subtitle `daily` + name `quran verses` | 95 ratings |
| quran verse of the day | name + keyword `day` | 3 to 5k ratings |
| quran tafsir | name + subtitle | 14k to 19k ratings (feature, not a ranking bet) |
| verse of the day lock screen | name + keywords `day,lock,screen` | Lock Screen Verses (a notification, so no "widget") |
| islamic journal / quran reflection | keywords | 0 to 90 ratings |

No word repeats across name, subtitle and keywords (checked by script). Dropped
from 1.4's keywords: `verse`/`english`/`audio`/`azkar`/`namaz` (plural in the
name, weakest demand, or not a feature). Renaming costs nothing at 0 ratings.

Option B, not chosen: keep `Sakina: Daily Quran Verses` with subtitle
`Mood Guidance, Journeys & Dua`.

### Claims in 1.5's What's New, checked (live 1.4 = build 8, commit `cd08cbb`)

| Claim | Evidence (none is an ancestor of cd08cbb) |
|---|---|
| Prayer Leadership asks who is leading; six days for women leading women | 1ba285b, 77a9641 (days 1, 8, 9, 10, 11, 14) |
| Trusting the Results free; 8 of 10 free | 3a92a39; `journeyAvailability.ts` |
| Rizq Revolution 7 days, progress carried over | 3a3e544, 4e2a4f2; `staticPaths.ts` `duration: 7` |
| Pro early access 30 days; supporter screen | f17a1c6, 4919fef, af4a994 |
| share card framed like the screen | 81ae3a5 |

---

## Custom product page: Journeys (drafted 2026-10-14)

**Status: APPROVED (reviewed 2026-10-16, checked 2026-10-19).** Submitted 2026-10-15 1:32 PM. Before it was
submitted, all 16 keywords had turned up ticked and saved, and the lantern header asset had
appeared, neither of them done in this session. Ahmed chose to untick the keywords (verified after reload);
the header stays.

Created 2026-10-14: Reference name
"Journeys", Product Page ID `16b01fa9-4980-4034-8f96-0e31a1137d28`. After a reload: 6 iPhone
screenshots (Dynamic Island large slot, 1290x2796) and 6 iPad 13" ones, in order 01 to 06; promo
text matches below; no keywords; deep link empty. Public URL once approved:
`https://apps.apple.com/app/id6801511292?ppid=16b01fa9-4980-4034-8f96-0e31a1137d28` (before
approval it shows the default page). "Add for Review" is Ahmed's call. The optional Header and
Search Results creative assets are left empty.

A second App Store page for one audience: people who arrive wanting a guided
programme, not a verse a day. It has its own URL for social posts, the website and
Apple Ads. Facts from Apple's help pages (read 2026-10-14):

- A page varies only screenshots, app previews and promo text. Name, subtitle,
  description and icon always come from the default page.
- It needs App Review, which can happen without an app update. Submitting is Ahmed's call.
- Keywords can be assigned, but only from the **latest approved version's**
  keyword field. That is live 1.4 today, then 1.5 once it's approved. A keyword
  assigned here sends that search to this page instead of the default one.
- The optional deep link only works on iOS 18 or later, and must be a universal
  link or a custom URL.

### Reference name (internal)
Journeys

### Promotional text  (limit 170) — 158
Ten guided journeys, 7 to 14 days each: Salah, Tawbah, Rizq, Screen Detox and more. Every day brings a verse, what it means, practical steps and a reflection.

Claims: `AVAILABLE_PATHS` holds 10 journeys, 7 to 14 days each (durations
counted from `staticPaths.ts`, 2026-10-14). Each journey day renders the verse,
the angle as the Understand/Matters text, `practiceSteps` and `reflection`
(PathStepScreen). The text gives no free/Pro count on purpose, because that
count changes on dates (early access). **Update this text when an 11th journey
ships**: changing it needs a new page version and another review.

#### Next page version — drafted 2026-11-20, submit only once 1.6 is live  (limit 170) — 155
Twelve guided journeys, 7 to 14 days each: Salah, Tawbah, Rizq, Ramadan and more. Every day brings a verse, what it means, practical steps and a reflection.

Claims: `AVAILABLE_PATHS` on `main` (ac4cce6) holds 12 journeys, all 7 to 14
days (recounted from `staticPaths.ts` 2026-11-20: ten of 7, Tawbah 10, Prayer
Leadership and Marriage Seeker 14). Ramadan replaces Screen Detox in the named
examples because it is the stronger search word; Ramadan Reset is Pro-only,
and the text names topics, not free journeys. Still no free/Pro count, for the
same reason as above. The screenshots do not change.

### Keywords: none for now
None of live 1.4's keywords
(`verse,day,english,islamic,muslim,dua,dhikr,azkar,hadith,ayah,journal,reminder,audio,surah,namaz,mood`)
or 1.5's means "a guided programme". Moving `dua` or `dhikr` searches here would
show people looking for a supplication a screen of journeys, which would likely
convert worse than the default page. "Journeys" is in the 1.5 subtitle, not the
keyword field, so it can't be assigned. Revisit if a later version puts a
journey-intent word (for example `journey`, `program`, `course`) in keywords.

### Deep link: `sakina://journeys`, once a build carrying it is live
`src/navigation/linking.ts` opens the Journeys tab for `sakina://journeys`
(added 2026-10-14). Builds older than that open on Home, so add the deep link to
the page only after a build with that file is approved, then submit the page
again. A fresh install still goes through onboarding first, then lands on
Journeys when onboarding finishes. A universal link
(`https://…/journeys`) would need Associated Domains plus a hosted AASA file.
It isn't needed: the page accepts a custom URL, and a universal link only helps
when the same link is also shared on the web.

### Screenshots: composed 2026-10-14
Captured by Ahmed on Android (1440x3088), all from Salah Transformation (day 5
for 3 to 6). Composed with `SCREEN_SET=journeys node _compose-real.js` and
`SCREEN_SET=journeys node _compose-ipad.js` from `store-assets/_screens-journeys.js`
into `store-assets/app-store/cpp-journeys/`: iPhone 6.9" master, 6.7", 6.5", and
iPad 13". Regenerating the default set after the composer change left every
default PNG byte-identical.

| # | Headline | Line | Screen |
|---|---|---|---|
| 1 | CHOOSE | A GUIDED JOURNEY, 7 TO 14 DAYS | Journeys tab (Active): Salah, Prayer Leadership |
| 2 | FOLLOW | ONE LESSON EACH DAY | Salah Transformation detail, day 4 of 7 done |
| 3 | READ | EACH DAY BEGINS WITH A VERSE | Day 5, verse layer: 22:77 |
| 4 | UNDERSTAND | THE MEANING, FROM THE SCHOLARS | Day 5, context: al-Sa'di's tafsir + Bukhari 793 |
| 5 | PRACTICE | THE SUNNAH, ONE STEP AT A TIME | Day 5, practice: "Sunnah Action" citing Sahih al-Bukhari 793 |
| 6 | REFLECT | PRIVATELY, IN YOUR OWN WORDS | Day 5, reflection prompt and "only you can see them" line |

"7 TO 14 DAYS" is true of `AVAILABLE_PATHS` today. Re-check it when a journey
of another length ships. The crisis journey card is not in frame.

# History (1.4 and earlier)

## Live today (for rollback)

- Name: `Sakina: Quran & Reflection`
- Subtitle: `Salah, Dhikr, Quran & Sunnah` — spends "Quran" twice across name and subtitle
- Pending, never shipped: App Information also held an unsubmitted subtitle,
  `Muslim dua, Ayah, Reflection`, set at some point for a future version. It
  was overwritten on 2026-09-22 when version 1.4 was set up.
- Keywords: `islamic,azkar,adhkar,dhikr,hadith,tafsir,salah,namaz,sunnah,iman,deen,anxiety,calm,journal,mood,sabr` (read from App Store Connect, 2026-09-22)
- Build: **7** (1.3.0), cut by EAS from commit `50b38d4` on 2026-09-01 — not build 5
- Promotional text before 2026-09-22: `Emotional well-being, rooted in the Quran. A new verse every day, and one chosen for exactly how you feel, with the tafsir behind it.`

1.4 was submitted with build **8** (1.4.0, commit `cd08cbb`) on 2026-09-22.

## App name  (limit 30)
Sakina: Daily Quran Verses

## Subtitle  (limit 30)
Prayer Times, Qibla & Tafsir

## Keywords  (limit 100 — comma-separated, no spaces)
verse,day,english,islamic,muslim,dua,dhikr,azkar,hadith,ayah,journal,reminder,audio,surah,namaz,mood

## Promotional text  (limit 170 — editable any time, not indexed)
Not just a verse a day. A verse for how you feel, what it means, and journeys to live it.

## Description  (limit 4000 — NOT indexed on iOS)
Use the "Full description" in `play-listing.md` verbatim. Apple does not
search the description, so it is conversion copy only, and one copy cannot
drift from the other. Its claims are checked in that file's table.

## What's New
• New journey: Screen Detox. Seven days on reclaiming your attention for Allah, free for everyone.
• Tawbah Intensive, ten days of sincere repentance, is now free.
• The mood check-in now sorts how you feel into two groups, so yours is quicker to find, and each mood keeps the same name wherever it appears.
• Sources & Attribution now credits the transliteration and the Quran reciters.

## 1.4.1 subtitle  (SUPERSEDED by 1.5 Option A, never shipped)
A verse for how you feel

## 1.4.1 keywords  (SUPERSEDED by 1.5 Option A, never shipped)
prayer,times,qibla,tafsir,dua,dhikr,hadith,islamic,muslim,english,journal,audio,surah,ayah,mood,day

### Why 1.4.1 changes the subtitle

The name is what people type; the subtitle is what they READ in search
results, beside the first screenshots. 1.4's "Prayer Times, Qibla & Tafsir"
is Muslim Pro's feature list — the most generic line on the page, and the
one place the difference should show. "A verse for how you feel" is the
same sentence as screenshot 1's headline, so a search result reads as one
story: Sakina: Daily Quran Verses / A verse for how you feel / FIND a verse
for how you feel.

The cost is that prayer times and qibla drop from subtitle weight to keyword
weight. That is small in practice: "prayer times" is held by Muslim Pro
(598k ratings) and Athan Pro (80k), and a 0-rating app was not going to
outrank them from any field.

Keyword changes from 1.4, each for a reason:
- in: `prayer`, `times`, `qibla`, `tafsir` — moved down from the subtitle
- out: `verse` — now in the subtitle, and a repeated word is wasted characters
- out: `azkar` — the app has no adhkar collection; keep keywords to features
  that exist (`dua` and `dhikr` stay: journeys carry du'a and dhikr steps)
- out: `reminder`, `namaz` — the weakest remaining demand, to make room

Both fields change only with a new version, and 1.4 was already in review,
so they wait for 1.4.1 rather than pulling 1.4 — which carries the rating
prompt — back out of the queue.

---

## Why these words

Apple indexes name + subtitle + keywords as one pool and builds phrases across
them, so no word appears twice across the three fields (checked). The name
carries the search intent; screenshot 1 ("Find a verse for how you feel") and
the promotional text carry the mood mechanic, which is where it converts.

Demand was measured with App Store autocomplete (US): the list is ordered by
popularity, so the shorter the prefix at which a term surfaces, the more it is
typed. Ranking, not volume — confirm volume in Apple Search Ads before shipping.

| Term | Surfaces at | Rank | Where it lives |
|---|---|---|---|
| prayer times | "pra" | 3 | subtitle |
| verse of the day | "vers" | 3 | name `verses` + keyword `day` |
| quran english | "qur" | 8 | name `quran` + keyword `english` |
| qibla | "qi" | 2 | subtitle |
| journal | "jou" | 1 | keyword — the private reflection journal |
| islamic | "isl" | 2 | keyword |
| azkar | "az" | 5 | keyword (outranks the `adhkar` spelling) |
| dhikr | "dh" | 8 | keyword |
| tafsir | "taf" | 2 | subtitle |
| hadith | "had" | 2 | keyword |
| quran audio | "quran a" | 1 | name `quran` + keyword `audio` |
| daily quran verses | exact suggestion | — | the name itself |

`verse` sits in keywords beside `verses` in the name because "quran verse" is
the category's strongest generic phrase, and Apple's plural matching is not
documented well enough to bet it on six characters.

`dua` never surfaced in autocomplete — its prefixes are crowded by unrelated
names — but the category's dua apps carry 8–12k ratings each, so the demand is
real and it stays.

## Tested and rejected — do not re-propose without new data

| Proposal | What autocomplete returned |
|---|---|
| `Quran for Anxiety` | nothing for "quran anx", "muslim anx", "islamic anx", "dua for anx" |
| `Islamic Mindfulness` | only other apps' names (Tazkiyah, Muraqaba) — no generic demand |
| `Emotional Well-being` | nothing for "islamic wellbeing"; "emotional well" returns six secular wellness apps |
| `Islamic Wellness` | autocompletes to **Sakina - Islamic Wellness**, the competitor already using this name (83 ratings) |

The last one matters beyond demand: "Sakina: Islamic Mindfulness" would sit
beside "Sakina - Islamic Wellness" in every search, and anyone half-remembering
"the Islamic wellness Sakina app" would install theirs.

## Deliberately NOT in keywords

- `widget` — strong demand, but Lock Screen Verses is a notification
  (`lockscreenVerseService.ts:2`). Apple rejects keywords for features an app
  does not have.
- `athan` / `adhan` — no adhan audio is verified in the app.
- `tasbih` — the dhikr counter lives inside journey practice steps; "tasbih
  counter" searchers want a standalone counter and would bounce.
- `transliteration` — never surfaced.
- `sakina`, `app`, `free` — already indexed or ignored; wasted characters.
- Competitor names — Apple rejects them.

## Release-note claims, checked

"New" means not in the LIVE build. Live 1.3 is **build 7, commit `50b38d4`**
(`eas build:list`), and every item below was checked with
`git merge-base --is-ancestor <commit> 50b38d4` returning false.

| Claim | Evidence |
|---|---|
| Screen Detox is new | 8dd7130, not an ancestor of 50b38d4 |
| seven days, free for everyone | `staticPaths.ts` `duration: 7`; absent from `PREMIUM_GATED_PATHS` on the branch |
| "reclaiming your attention for Allah" | the path's own `description` |
| Tawbah: ten days, now free | `duration: 10`; gated on `main`, ungated on the branch (8dd7130) |
| check-in sorted into two groups | f0974b9 |
| each mood keeps the same name everywhere | ddff5ef — Calm read "CALM" on one screen and "PEACEFUL" on others |
| sources credit transliteration and reciters | 726a844 |

**Corrected 2026-09-22.** The first draft of these notes dated "new" from
build 5 (30 Aug) without checking which build Apple released, and so listed
two things already live in 1.3: the 100+ new mood lessons (ce517db) and the
mobile-data Quran download fix (0a052dd). Both are ancestors of 50b38d4. Check
the shipped build's commit, not the version number, before writing notes.

Left out on purpose: the Mushaf RTL fix (0f8ccf3) is Android-only; the Hope
After Crisis journey (3f00cdb) is long live; the rating prompt is not a
feature; the word "reflections", because in the app that is the private
journal's name.
