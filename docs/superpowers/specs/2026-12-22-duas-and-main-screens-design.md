# Duas and Refreshed Main Screens: Design

Date: 2026-12-22 · Status: approved by Ahmed, then reviewed the same day (see section 10)

Reference files, all in `docs/superpowers/specs/2026-12-22-duas-and-main-screens/`:

| File | What it is |
|---|---|
| `mockup/main-screens.png`, `mockup/hard-cases.png` | Pictures of the approved screens |
| `mockup/*.dc.html` | Mockup source, for exact sizes and colours. Not app code |
| `dua-content.json` | 9 needs, 21 topics, 34 duas, safety words |
| `search-logic.js.txt` | The search and safety rules as tested in the mockup |
| `search-phrases.json` | 2,876 phrases with the result each must give |

Live mockup (private to Ahmed): https://claude.ai/artifact/JY1ZkdBqT8DJULuYA1eL9Y

Where this document and the mockup disagree, this document wins.

## 1. Why

People come to Sakina with a specific need: work, debt, marriage, a decision, grief. The app
offers a verse for a mood but no way to ask Allah for that need. Duas should also carry their
origin: who said it, when, and why.

While designing it, Ahmed asked for the main screens to be improved too, because parts of them
felt dated and repetitive.

**Goals**
- Someone can find a fitting dua by typing a need in their own words or picking one.
- Each need opens three duas that complement each other, each with its story and source.
- Home gets calmer, not fuller.
- The five main screens look like one product.

**Not in this version**
- AI-written or app-written duas. Every dua is sourced.
- Account backup of kept duas, audio, sharing, dua reminders, widget changes.
- "Find a dua for this" in Journal, and an after-prayer dua in Prayer Times.
- Changes to Settings, onboarding, the Quran reader or the surah list. Prayer Times changes by one row only (4.1).

**What would make this a failure**
- A dua shown with a wrong source, a cut-off ayah, or a missing story filled in by guesswork.
- Someone in danger or despair being shown a marriage or children dua instead of help.
- Dua turned into a score: completion effects, or a promise that saying it brings a result.

## 2. Approaches

**Where duas live**

| Option | Trade-off |
|---|---|
| **A. Duas tab in Library, with one Home card (chosen)** | Home stays short, but people must find it |
| B. Replace Verse of the Day or the spiritual time card | Verse of the Day also feeds the widget, lock screen and notifications |
| C. Sixth bottom tab | Crowds the bottom bar |

**What a dua is**

| Option | Trade-off |
|---|---|
| **A. Sourced duas only, plus a private note (chosen)** | Every word is traceable, but wording is not personal |
| B. Also write personal duas with AI | More tailored, but could be mistaken for scripture |

**How the content is stored**

| Option | Trade-off |
|---|---|
| **A. A typed data file shipped in the app (chosen, builder's call)** | Works offline, reviewed like `quranData.ts`. A correction needs an app update |
| B. Seed it into SQLite | Adds a `SEED_VERSION` step for 34 records that never need a query |
| C. Load it from Supabase | Corrections without an update, but unreviewed text could reach users and it fails offline |

## 3. The dua feature

### 3.1 Content
- Source: `dua-content.json`. Move it to `src/data/duaData.ts` with types.
- Each dua has the Arabic, the translation, the source, a grade for hadith, a short label, a title,
  and `who`, `when`, `why`, `after`, `note`.
- Quran duas show the **complete ayah**. The words before the request are dimmed (`arPre`, `enPre`),
  never removed.
- A story detail the source does not record says "Not recorded in this narration".
- Sunan Ibn Majah 925 has two differing grades. Both are shown.
- Each topic has exactly three duas. No dua appears in more than three topics.
- The dua page says: "Sakina grouped these three by meaning. It is not a set or an order from the Sunnah."

### 3.2 Duas tab (mockup board 2)
Library's header ("YOUR LIBRARY", "Sacred Words") and three tabs: Saved, Surahs, Duas. The Duas tab holds:
1. The lantern and "What is on your heart?"
2. A search box: "Say it your way: a job, debt relief…"
3. If any dua is kept: the last one kept, and "My duas (n)".
4. Nine arched windows: Provision, Direction, Marriage, Family, Forgiveness, Ease, Strength, Protection, Gratitude.
   They look like stained glass lit by the lantern (`mockup/need-arches.png`). Frames `#A88A35` and icons
   `Colors.accent.light` are gold on all nine, so gold stays the accent. Only the glass has its own colour, full at
   the tip and fading to `Colors.background.secondary` (0 at 15% of the height, 0.72 at the base). Names are
   `Colors.text.primary`, the line below is `#C9D2DA`.

   | Need | Glass |
   |---|---|
   | Provision | `#11563F` |
   | Direction | `#0D525F` |
   | Marriage | `#6A2F48` |
   | Family | `#6B3D22` |
   | Forgiveness | `#264E7E` |
   | Ease | `#4A3880` |
   | Strength | `#474F22` |
   | Protection | `#2B3A7C` |
   | Gratitude | `#654A12` |

   **Approved exception** (Ahmed, 2026-12-22) to the rule against new colours in `CLAUDE.md`, for these nine arches
   only. The values go in `DesignSystem.ts` as `NeedGlass`, not inline. They are not mood colours and must not be
   used as such. The name and icon always identify the need, never the colour alone.

A need with one topic opens it directly. A need with several lists them first.

### 3.3 Search
- Port the rules in `search-logic.js.txt` to a pure function with no React in it.
- Show at most three topics. Results wait 450 ms after the last key press.
- **Safety words are checked on every key press and shown at once**, before any dua:

| Kind | Example | Shown first | Then |
|---|---|---|---|
| Crisis | "I want to die" | "Please don't carry this alone", helpline | Worry only |
| Unsafe | "my husband hits me" | "Your safety comes first", helpline | Never Marriage, When marriage is hard, Children, Parents, Forgiveness, Anger, Grief or Gratitude. Protection always comes first |
| Heavy | "hopeless" | "That sounds heavy", helpline | Matching topics, or Worry. Never Marriage, Children, Parents or Gratitude |

- If kinds overlap, crisis wins.
- **No word list catches everyone.** On 110 indirect danger phrases not used for tuning, the card appeared for only 70.
  So every search without a card, the no-match message included, opens with a visible row above the results:
  "Carrying something heavy? Talk to someone, free and in confidence." It is a full-width link at least 48 high.
- **If nothing matches and the text is about the person and sounds troubled, show the Heavy card** (`unsure`). Decide this
  only after the 450 ms pause, so the card does not flash while someone is typing.
- The search box takes at most 500 characters. Very long text took over a second to search on a computer.
- Everyday words are never treated as typos ("think" is not "thank"). The list is in `search-logic.js.txt`.
- The helpline is `https://findahelpline.com`, already used by `CrisisResourceLine.tsx`. Share one constant.
- Tell the screen reader when results or a helpline card appear.
- The helpline link needs internet. The card's text must still help offline: it already says to call the local
  emergency number.
- No match: say so, invite the person to ask in their own words, and offer the helpline and one general dua.
- **What someone types is never stored, logged, or sent anywhere**, including error reports.

### 3.4 Dua page (boards 4 and 9)
From top to bottom: back, small lantern with need and topic, three windows (only the open one lit), a line on why
this dua fits, the dua in an arch, "Keep this dua", "Read another", then "The story behind it".
- Once kept, "In your own words (private)" and "Mark as answered" appear directly under the button.
- Changing window returns to the top of the page.
- No bottom bar and no mandala.
- Tapping "Kept in My duas" removes the dua. If it has a private note, ask first, because the note is lost too.
- Istikhara shows how to pray it first, in larger text. The narrator's side remarks are dimmed.

### 3.5 My duas (board 5)
Each kept dua is a star. All stars shine equally, whether answered or not. Tapping a star or its card opens the
dua in the topic it was kept from. "Answered" changes only a label.
- With nothing kept: "Your sky is waiting. Open a dua and tap Keep this dua."
- The sky shows at most ten stars, the ten most recently kept (the mockup shows the first ten). The list below always shows every dua.
- The stars repeat the list, so hide them from the screen reader.

### 3.6 After a mood check-in (board 6)
Guidance gains a fourth page after Verse, Context and Story: one matching dua, "Keep this dua", and "Two more duas
go with this one", which opens that topic.

The mood-to-topic matching below is the builder's call and needs Ahmed's check:

| Mood | Topic |
|---|---|
| Lonely | Loneliness |
| Overwhelmed, Sad | Worry |
| Guilty | Forgiveness |
| Tired | Tiredness |
| Angry | Anger |
| Grateful, Hopeful, Peaceful (`Calm` in code) | Gratitude |

The page shows the topic's first dua. It appears after a mood check-in only, not in journeys or the Friday
Al-Kahf queue.

Built 2026-12-24:
- The page has the keep button only (`KeptPanel compact`). The private note and "Answered" stay on the dua's own page,
  because typing here would fight the swipe to the next verse.
- After Sad or Overwhelmed, "Talk to someone now" is above the dua every time. The once-a-day helpline line gives way
  on this page, so help never shows twice.
- It also shows the dua's title and transliteration, which the board does not.

### 3.7 Saving
- New SQLite table `kept_duas`: `duaId` (key), `topicId`, `note`, `answered`, `keptAt`.
- Personal data: add it to `clearAllLocalUserData` **and** the `PERSONAL` list in `verify-local-wipe.mjs`.
- Phone only in this version, so the page says "Private, on this phone only". Losing the phone loses them.
- On a shared phone, one account must never see another's kept duas. Follow the `local_data_owner` rules in `CLAUDE.md`.
  As with reflections today, kept duas stay after signing out and are wiped when a different account signs in.

## 4. The main screens

**Shared rules**
- Header: small gold capitals over a serif title.
- **The mandala appears only on Home, Journeys, Mood history, Journal and Library** (including its Duas tab).
- Fonts, navy, gold and the bottom bar stay as they are.

### 4.1 Home (board 20)
In order: the current header with bismillah and settings, a prayer line under the greeting that opens Prayer Times,
Verse of the Day in the open-sky arch, "How is your heart?", "Ask Allah" with the lantern, then the journey box.

- **Removed:** the streak card, the spiritual time card, and the Prayer Times and Journal tiles.
- **Spiritual time guidance needs a new way in.** Today the card is the only one: its reminder just opens Home
  (`notificationRouter.ts`, `spiritual_window`), and Friday's Surah Al-Kahf reading starts from the same card.
  Decided: the reminder opens that reading directly, and Prayer Times gains one row, "A reading for this time", which
  becomes Al-Kahf on Fridays. If the reading cannot load, the reminder opens Prayer Times instead of nothing. This means moving `navigateToTimedGuidance` out of `HomeScreen.tsx`.
- **Only a tapped mood is a check-in.** Timed readings and the verses loaded ahead during onboarding save no mood.
- **No saved location, no city.** The prayer line then says "See prayer times", never another city's times.
- **The Hope journey** shows its name and a way to talk to someone, with no days, count or arches.
- **Kept:** the check-in banner, the mood check-in pop-up and the streak milestone banner.
- **Long verses:** the arch grows and text wraps. Today `getVerseTextSizes` shrinks to 10.5 px Arabic and 9 px
  translation. Nothing goes below 22 px Arabic and 16 px translation. The longest daily verse is Aal-Imran 3:103.
- **Journey box:** small arches beside Continue, in one row for 7 or 14 days, with "5 of 7 days done".
- With no active journey, the box keeps today's invitation to start one.

### 4.2 Journeys (board 13)
- The featured journey is a corridor of arches, one per day. Finished days are lit, today is outlined in cream, and
  a light waits at the end. It works for 7 and 14 days (board 22).
- Other journeys are a quiet list. Tabs: Active, Explore, Done.
- "Suicidal Thoughts → Hope" shows as **"Holding On to Hope"**, with no progress count and a "Talk to someone now"
  link. Its id stays the same so progress is kept.

### 4.3 Mood history (board 14)
- The month as a night sky, one star per check-in, coloured by mood.
- The streak as a slim bar above the calendar. It replaces today's large streak card and its titles, and counts
  check-ins as it does now.
- Mood totals as one bar with a list, replacing the ring, percentages and titles such as "Shukr Champion".
- One dua card, opening its topic, for the most frequent of Lonely, Overwhelmed, Sad, Guilty, Tired and Angry in the last
  30 days. It needs that mood on at least three separate days, counting the last mood of each day. Otherwise there is no card.
- Mood is never shown by colour alone: each star's label names the day and the mood.

### 4.4 Journal (board 15)
A lit page with a question based on today's mood, and three quiet ways to begin. With no check-in today, use a
general question. Past entries stay listed below, in the same style.

### 4.5 Library (board 16)
Saved verses in full with large Arabic, no "…". The Surahs tab stays as it is. Use `FlatList`.

### 4.6 Privacy wording to correct
Mood history and Journal both say "Encrypted · Local only · Never shared".
- **Mood history:** signed-in users' moods go to Supabase. Say "Private to your account" when signed in and "Stays on
  this phone" for guests.
- **Journal:** reflections are saved only on the phone (`reflectionRepository.ts`), but no encryption was found in the
  code. Say "Stays on this phone".

### 4.7 Accessibility, on every new screen
- **Large text:** nothing is clipped at the phone's largest text size. The nine need windows go from three columns to
  two, then one. Arches grow with their text.
- **Touch:** every control is at least 44 by 44 points. The Duas tab label in the mockup is 43 wide, so give tabs a
  minimum width.
- **Screen reader:** Arabic is marked as Arabic so it is read in an Arabic voice where the phone supports it. The open
  window is announced as selected. The journey arches are read as one line, "5 of 7 days done". Lanterns, stars and
  mandalas are hidden.
- **Contrast:** at least 4.5:1 for text. The lowest measured on the main screens and the after-mood page is 7.3:1.

### 4.8 Livelier screens (boards 23 to 29), approved 2026-12-23
After the phone check, five screens looked dry. Each gets **one** lit feature. These replace 4.2's quiet list, 4.4's
page and 4.5's "stays as it is" where they differ. Pictures: `mockup/livelier-journeys.png`,
`mockup/livelier-library-journal.png`.
- **Journey page (23, 24):** opens on the corridor. The next lesson is the only card. The days are one path of small
  arches, not boxes, and only the next day shows its description. When finished, every arch is lit and it says
  "All 7 days done".
- **Journeys (25):** each row has a small arch that fills with light as days are done. "Not begun yet" replaces
  "0 of 7 days done".
- **Surahs (26):** a lit arch to continue reading, numbers in small arches, larger Arabic names. With nothing read yet it
  offers Al-Fatihah. It hides while searching.
- **Saved (27):** the newest verse in the open-sky arch, older ones quieter below.
- **Journal (28):** no empty lines. The question on a lit page, and three small arches to begin from.
- **Each journey keeps its own colour** (board 29), from `pathVisuals.ts`: the corridor, box, button and day path of its
  card on Journeys, its own page, its lessons and its box on Home (this replaces the green box in 4.1). Rows use it only
  inside their arch. The light at the end stays cream for all. Marriage Seeker is red, Rizq is gold.
- **The Hope journey's page** shows no corridor, count or ticks, and offers "Talk to someone now" first.
- Arches stop here. No further screen gets one.

## 5. Motion

Core `Animated` only, using existing tokens.

| Moment | Motion | Time |
|---|---|---|
| Press | Scales to 97% | 120 ms |
| Open a page | The phone's own transition | System |
| Open a window | It fills with light and the last one dims | 300 ms |
| Change dua | New words fade in together | 200 ms |
| Keep a dua | One star appears and settles, with a light haptic | 400 ms |
| Open My duas after keeping | Only the new star fades in | 400 ms |
| Lantern on the Duas tab | Existing slow breathing light | Loop |

- Helpline cards appear with no motion, and the lantern holds still.
- Reduce Motion turns all of this off.
- No confetti, sounds, bouncing, parallax or word-by-word Arabic.
- Settled text must not depend on an `Animated.Value` (see "Motion" in `CLAUDE.md`).

## 6. Before release

These need people, not code. The feature can be built first, but must not ship without them:
1. **Religious review** of the 34 duas, 21 groupings, the mood matching and the Istikhara page, including one bracketed
   word, "[that]", added to fix a typo in the source translation.
2. **Safety review** of the trigger words and messages by someone with crisis-support experience.
3. **Transliteration.** 32 of 34 duas have one (2026-12-23), each with its source in `duas.json`. Seven carry
   corrections to the published text (21:87, 5:114, 3:173, 2:286, 113:1–5, 43:13 and Bukhari 6363; see `FIX_TR` in
   `verify-duas.mjs`). The reviewer should confirm those and read the rest for others. Still missing:
   Istikhara, whose published one follows a different wording, and Bukhari 5743. Never write them from memory.

   Five of the ten hadith ones are printed inside the hadith we already cite.

**For the religious reviewer to decide:** 14:41 and 17:24 are offered under Parents. Some people's parents are not
Muslim, and 9:113 concerns asking forgiveness for polytheists. The page may need a note. Sakina must not write that
ruling itself.

## 7. Build order

Part 2 needs part 1, and part 3 needs part 2. Parts 1 to 3 wait for the reviews in section 6. **Part 4 does not**, so it
can be built and released first if the reviews take time, leaving out the Mood history dua card, which moves to part 3.
1. **Content and search:** data file, search function, safety rules, tests, source checks.
2. **Dua screens:** Duas tab, dua page, My duas, saving.
3. **Home, the dua page after a mood check-in,** and the Mood history dua card.
4. **Journeys, Mood history, Journal, Library's Saved tab,** and the privacy wording.

Until section 6 is done, `DUAS_ENABLED` (`src/constants/features.ts`) hides the Duas tab in store builds. It is on in
development and in the preview build only. Part 3's cards must check it too.

Start from a new branch, not `feat/android-lantern-widget`.

## 8. How we know it works
- All 2,876 phrases in `search-phrases.json` give their listed result, as a Jest test.
- A test types each crisis and unsafe phrase and confirms the helpline shows with no delay.
- `verify-citations.mjs` reads only `quranData.ts` and `pathsService.ts` today. Extend it to `duaData.ts`, including the
  dua that cites two hadith (Bukhari 834 and 6326).
- `verify-local-wipe.mjs` passes with `kept_duas` included. A test covers switching accounts on one phone.
- `npm test` and `npm run lint` pass.
- Checked on a small phone and an older Android phone: the longest verse, a 14-day journey, large system text,
  Reduce Motion on, a guest account, and no check-in yet.
- Tapping a spiritual time reminder opens its reading, and Friday's Al-Kahf can be reached without the old card.

## 9. Calls made while writing this

Not shown in the mockup or discussed, so please check them:
- Duas are free, including My duas. Charging for help in hardship would sit badly with the app.
- Dua content ships inside the app.
- The mood-to-topic table in 3.6.
- The streak milestone banner stays on Home although the streak card leaves.
- Transliteration is required before release.

## 10. Review, 2026-12-22

**Checked**
- All 34 duas were compared with their sources (alquran.cloud, and the hadith mirror named in `CLAUDE.md`). Every Arabic
  text matches. Five Quran translations differ slightly from alquran.cloud's Sahih International, in brackets,
  spelling or edition. The notable one is 25:74: ours says "a leader [i.e., example]", theirs "an example". Both are for
  the religious reviewer to see. Istikhara's English differs by the bracketed "[that]" noted in section 6.
- Contrast, text size and tap size were measured on Home, Journeys, Mood history, Journal, Library and the after-mood page.

**Not checked:** a real phone, a screen reader, large text, or Reduce Motion. The accuracy of the stories (`who`, `when`,
`why`) was not re-checked, only the dua texts.

**Changed by the review:** the note warning in 3.4, empty and full states in 3.5, sign-out in 3.7, the reminder fallback
in 4.1, the Mood history card rule in 4.3, all of 4.7, and the build order in section 7.

**Second review, 2026-12-22**
- All 34 stories (`who`, `when`, `why`, `after`) were read against the cited verse or hadith and the verses around it.
  No error was found. This was an AI reading fetched text, not a scholar's review.
- The search was tried with about 400 new phrases and 730 everyday words. It missed crisis and abuse phrases ("plan to
  die", "my husband beats our kids", "ما ابي اعيش"), and read everyday words as typos ("giving birth" opened Grief).
  All are fixed in the files beside this document and kept as tests.
- **Faith and prayer added** (2026-12-23) as a 21st topic under Direction, for "my faith is weak" and "I keep missing
  Fajr". It uses three existing duas (`muadh`, `ibrahim`, `cave`), so no new text. The grouping needs the religious review.
- **Search tested again** (2026-12-23) with about 2,400 new phrases. General rounds came close to clean, but indirect danger wording did not: see 3.3.
  Sentence rules now catch harm the lists do not name ("my uncle drags me"). The phrases and expected answers were
  written by an AI assistant, so real users will still type things it misses.
