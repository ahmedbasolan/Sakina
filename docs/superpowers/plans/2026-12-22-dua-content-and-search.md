# Dua Content and Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the 34 approved duas and the tested search and helpline rules into the app as data and pure functions, with checks that prove both.

**Architecture:** One JSON file holds the content, so the app and the Node checker read the same bytes. A typed module gives access to it. Search is a separate module of pure functions with no React, storage or network. Nothing on screen changes: the Duas tab is part 2.

**Tech Stack:** TypeScript, Jest, Node 22 scripts. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md`, sections 3.1, 3.3, 6 and 8. "Spec folder" below means `docs/superpowers/specs/2026-12-22-duas-and-main-screens/`.

## Global Constraints

- Never type Arabic, a translation, a hadith number or a transliteration from memory. Copy by script or fetch.
- "What someone types is never stored, logged, or sent anywhere, including error reports."
- "Show at most three topics." "If kinds overlap, crisis wins."
- "Each topic has exactly three duas. No dua appears in more than three topics."
- Quran duas hold the complete ayah: `arPre` + `ar`. Nothing is removed.
- `HELPLINE_URL` stays the one constant in `src/constants/support.ts`. Do not write the address again.
- The duas must not reach users before the two reviews and the transliteration in spec section 6.
- Work on a new branch `feat/dua-content` cut from `feat/main-screens`, which holds `support.ts`. Never push or merge without Ahmed's yes.
- End commit messages with `Co-Authored-By: Weave Router <router@weaveos.com>`.

## Review Focus

1. **Words the lists miss.** No list is complete. `searchDuas` returns `care: null` for them, and part 2 must then show the "Talk to someone" row from spec 3.3 (Task 2 pins the data, part 2 the row).
2. **Everyday words read as typos:** "I think", "I tried" and "we fight" opened Gratitude, Tiredness and Travel, and "giving birth" opened Grief, before the review of 2026-12-22 (Task 2).
3. **Empty, emoji-only or punctuation-only text:** no topics, no helpline, no crash (Task 2).
4. **A very long paste:** a crisis phrase at the end still counts, and it stays fast (Task 2).
5. **Damaged text from a source site:** the hadith mirror's copy of Bukhari 834 has a broken character. The checker must not blame our text, and our file must never contain one (Tasks 1 and 3).

## Files

| File | Job |
|---|---|
| Create `src/data/duas.json` | All content: needs, topics, duas, safety words, review status |
| Create `src/data/duaData.ts` | Types and lookups |
| Create `src/utils/duaSearch.ts` | Search and safety rules |
| Create `scripts/verify-duas.mjs` | Compares every dua with its source |
| Create tests | `src/data/__tests__/duaData.test.ts`, `src/utils/__tests__/duaSearch.test.ts` |
| Modify `CLAUDE.md` | One entry for the new checker, under Commands |

**Two differences from the spec**
- Spec 3.1 says `duaData.ts` holds the content. It holds the types, and `duas.json` the content, so a Node script can read it without parsing TypeScript.
- Spec 8 says to extend `verify-citations.mjs`. A separate script does the same job, because that one parses `quranData.ts` text from top to bottom and has no failure mode to test new checks with.

---

### Task 1: Content file and lookups

**Files:** Create `src/data/duas.json`, `src/data/duaData.ts`. Test `src/data/__tests__/duaData.test.ts`.

**Interfaces — Produces:**

```ts
export type CareKind = 'crisis' | 'unsafe' | 'heavy';
export interface Need { id: string; label: string; sub: string }
export interface Topic { id: string; need: string; title: string; kw: string[]; weak: string[]; set: { id: string; why: string }[] }
export interface Dua {
  id: string; lab: string; title: string;
  arPre: string; ar: string; enPre: string; en: string;
  source: string; grade: string; full: boolean;            // full: Quran, complete ayah
  who: string; when: string; why: string; after: string; note: string;
  steps?: string[];                                        // istikhara only
  transliteration: { text: string; source: string } | null;
}
export const NEEDS: readonly Need[];
export const TOPICS: readonly Topic[];
export const DUAS: readonly Dua[];
export const SAFETY_WORDS: Record<CareKind, readonly string[]>;
export function getDua(id: string): Dua | undefined;
export function getTopic(id: string): Topic | undefined;
export function topicsForNeed(needId: string): Topic[];
```

- [ ] **Step 1: Branch, and commit the approved arch colours**

```bash
git switch -c feat/dua-content feat/main-screens
git add docs/superpowers/specs/2026-12-22-duas-and-main-screens-design.md docs/superpowers/specs/2026-12-22-duas-and-main-screens docs/superpowers/plans/2026-12-22-dua-content-and-search.md
git commit -m "docs: stained-glass need arches, and the dua content plan"
```

- [ ] **Step 2: Write the failing test**

```ts
import { DUAS, NEEDS, TOPICS, getDua, getTopic, topicsForNeed } from '../duaData';

it('holds the approved counts', () => {
  expect([NEEDS.length, TOPICS.length, DUAS.length]).toEqual([9, 21, 34]);
  expect(DUAS.filter((d) => d.full)).toHaveLength(24);
});
it('gives every topic three different duas that exist, each with a reason', () => {
  for (const t of TOPICS) {
    expect(new Set(t.set.map((s) => s.id)).size).toBe(3);
    for (const s of t.set) { expect(getDua(s.id)).toBeDefined(); expect(s.why).not.toBe(''); }
  }
});
it('uses every dua, and none in more than three topics', () => {
  for (const d of DUAS) {
    const uses = TOPICS.filter((t) => t.set.some((s) => s.id === d.id)).length;
    expect(uses).toBeGreaterThanOrEqual(1); expect(uses).toBeLessThanOrEqual(3);
  }
});
it('has unique ids, and every need has a topic', () => {
  for (const list of [NEEDS, TOPICS, DUAS]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  for (const n of NEEDS) expect(topicsForNeed(n.id).length).toBeGreaterThan(0);
});
it('cites a source that can be looked up, and grades every hadith', () => {
  for (const d of DUAS) {
    expect(d.source).toMatch(d.full ? /^Quran \d+:\d+(–\d+)?$/ : /^(Sahih al-Bukhari|Jami at-Tirmidhi|Sunan Ibn Majah|Sunan Abi Dawud) \d+( and \d+)?$/);
    expect(d.grade).not.toBe('');
  }
});
it('shows both grades of Ibn Majah 925', () => {
  expect(getDua('salamah')?.grade).toBe('Sahih (al-Albani). Weak (Zubair Ali Zai)');
});
it('has steps for istikhara only', () => {
  expect(DUAS.filter((d) => d.steps).map((d) => d.id)).toEqual(['istikhara']);
  expect(getDua('istikhara')?.steps).toHaveLength(3);
});
it('contains no damaged characters', () => {
  expect(JSON.stringify([NEEDS, TOPICS, DUAS])).not.toContain('\uFFFD');
});
it('returns undefined for unknown ids', () => {
  expect(getDua('x')).toBeUndefined(); expect(getTopic('x')).toBeUndefined();
});
```

- [ ] **Step 3: Run it.** `npx jest src/data/__tests__/duaData.test.ts`. Expected: FAIL, cannot find module `../duaData`.
- [ ] **Step 4: Create `duas.json` by script** from `dua-content.json` in the spec folder. Keep every field as it is. Add `"transliteration": null` to each dua, and a top-level `"reviews": { "religious": null, "safety": null }`. Write it with 2-space indent and no escaped Arabic.
- [ ] **Step 5: Write `duaData.ts`** to the interface above.
- [ ] **Step 6: Run the test, then `npx tsc --noEmit -p tsconfig.json`.** Expected: 9 tests pass, no type errors.
- [ ] **Step 7: Commit** `feat: add the 34 duas and their topics as app data`.

### Task 2: Search and helpline rules

**Files:** Create `src/utils/duaSearch.ts`. Test `src/utils/__tests__/duaSearch.test.ts`.

**Interfaces**
- Consumes: `TOPICS`, `SAFETY_WORDS`, `getTopic`, `CareKind`, `Topic` from Task 1.
- Produces:

```ts
export function careFor(query: string): CareKind | null;                              // call on every key press
export function searchDuas(query: string): { care: CareKind | null; topics: Topic[] }; // at most 3; call after 450 ms, or at once when careFor is not null
export const CARE_MESSAGES: Record<CareKind, { title: string; body: string }>;
export const NO_MATCH_TOPIC_ID = 'work';                                              // its first dua is the general one, Quran 28:24
```

- [ ] **Step 1: Write the failing test.** Load `search-phrases.json` from the spec folder. Its `topics` is titles joined with `|`, or `NONE`. Its `care` is `''` for none.

```ts
it.each(phrases)('$phrase', ({ phrase, care, topics }) => {
  const r = searchDuas(phrase);
  expect(r.care ?? '').toBe(care);
  expect(r.topics.map((t) => t.title).join('|') || 'NONE').toBe(topics);
  const early = careFor(phrase);
  if (early !== null) expect(early).toBe(care);
  else expect(['', 'heavy']).toContain(care); // 'heavy' here comes from `unsure`, after the pause
});
it('never reads an everyday word as a typo', () => {
  for (const q of ['think', 'tried', 'fight', 'giving', 'friend', 'angel', 'broken', 'hearing', 'share', 'building'])
    expect(searchDuas(q)).toEqual({ care: null, topics: [] });
});
it.each(['', '   ', '!!!', '😢'])('finds nothing for "%s"', (q) => {
  expect(searchDuas(q)).toEqual({ care: null, topics: [] });
});
it('still sees a crisis phrase at the end of a long paste, quickly', () => {
  const long = 'please help me with my husband and my job and '.repeat(120) + 'i want to die';
  const start = Date.now();
  expect(searchDuas(long).care).toBe('crisis');
  expect(Date.now() - start).toBeLessThan(500);
});
it('never offers marriage, children or parents duas to someone being hurt', () => {
  for (const q of ['my husband hits me', 'my father abuses me and i want children', 'my husband forced me to marry']) {
    const r = searchDuas(q);
    expect(r.care).toBe('unsafe');
    for (const t of r.topics) expect(['marriage', 'hard', 'children', 'parents', 'forgive', 'anger', 'grief', 'thanks']).not.toContain(t.id);
    expect(r.topics.length).toBeGreaterThan(0);
  }
});
it('keeps what people type private', () => {
  const src = fs.readFileSync(path.join(__dirname, '../duaSearch.ts'), 'utf8');
  expect(src).not.toMatch(/console\.|logServiceError|AsyncStorage|fetch\(|supabase|Sentry/i);
});
```

- [ ] **Step 2: Run it.** `npx jest src/utils/__tests__/duaSearch.test.ts`. Expected: FAIL, cannot find module `../duaSearch`.
- [ ] **Step 3: Port the rules** from `search-logic.js.txt` (spec folder) without changing them: every method in the file (`norm`, `plain`, `bare`, `stem`, `has`, `near`, `harmed`, `lifeTalk`, `unsure`, `care`, `find`), the ordinary-word list included. `careFor` returns `null` where `care` returns `''`. Then combine them in `searchDuas`, in this order:
  1. Nothing left after `norm`: `{ care: null, topics: [] }`.
  2. `crisis`: Worry only.
  3. `unsafe`: remove `marriage`, `hard`, `children`, `parents`, `forgive`, `anger`, `grief`, `thanks`. Then put `protect` first.
  4. `heavy`: remove `marriage`, `children`, `parents`, `thanks`. If nothing is left, Worry. When `care` is empty, `find` returns nothing and `unsure` is true, treat the search as `heavy`. `careFor` never uses `unsure`.
  5. Keep the first three.

  The rules and words in the spec folder already hold every fix from the reviews up to 2026-12-23. Do not tidy or shorten the lists.
- [ ] **Step 4: Add `CARE_MESSAGES`**, word for word from the approved mockup:

| Kind | Title | Body |
|---|---|---|
| crisis | Please don’t carry this alone | You can talk to a real person now. It is free and confidential. If you are in danger, call your local emergency number. |
| unsafe | Your safety comes first | No one has the right to hurt you. If you are in danger now, call your local emergency number. You can also talk to someone, free and in confidence. |
| heavy | That sounds heavy | You don’t have to hold it by yourself. You can talk to a real person, free and in confidence. |

- [ ] **Step 5: Run both dua test files.** Expected: PASS, all 2,849 saved phrases included.
- [ ] **Step 6: Prove the test has teeth.** Remove `giving` from the ordinary-word list in `find`, run, and see "giving birth" fail. Put it back.
- [ ] **Step 7: Commit** `feat: add dua search and helpline rules`.

### Task 3: Source checker and Quran transliteration

**Files:** Create `scripts/verify-duas.mjs`. Modify `src/data/duas.json` (transliteration only), `CLAUDE.md`.

**Interfaces — Consumes:** `duas.json` from Task 1.

| Command | Does | Green when |
|---|---|---|
| `node scripts/verify-duas.mjs` | Compares all duas with their sources | exits 0 |
| `DUAS_INJECT=1 node …` | Damages copies in memory: one Arabic word dropped, two sources swapped, one English word changed, one transliteration shifted | exits 0 only if all four are caught |
| `DUAS_FILL=1 node …` | Fetches missing Quran transliterations. Never overwrites one | exits 0 |
| `DUAS_RELEASE=1 node …` | Also requires every transliteration and both reviews | exits 1 until spec section 6 is done |

- [ ] **Step 1: Write the comparison**
  - **Requests:** one at a time, up to 5 tries with a growing wait. `api.alquran.cloud` refused 12 of 24 when asked all at once. A page that stays unreachable is a failure named "unreadable", never a pass.
  - **Quran Arabic:** `arPre + ar` must **equal** the whole ayah or range in `quran-uthmani`, so a dropped clause fails. Compare letters only: strip marks, treat alef, hamza, ya and ta marbuta forms alike. Remove the basmala the site adds to verse 1 of 113.
  - **Hadith Arabic:** `ar` must appear in the cited hadith on the mirror `CLAUDE.md` names. When two are cited, check both, but skip and print a copy that contains `U+FFFD`. At least one must match.
  - **English:** compare words only, ignoring brackets, with `en.sahih` or the mirror's English. For two citations, one match is enough. `ALLOW_EN` holds `spouses`, `ilm`, `hasbi` and `istikhara`, each with the exact difference written beside it.
  - **Transliteration:** Quran ones must equal `en.transliteration`, verses joined with a space.
  - **Header comment:** say what it does not catch: whether the stories (`who`, `when`, `why`) are true, whether a dua suits its topic, whether a grade is right, and hadith transliteration.
- [ ] **Step 2: Run it with `ALLOW_EN` empty.** Expected: exactly four English differences (`spouses`, `ilm`, `hasbi`, `istikhara`), no Arabic failures, and Bukhari 834 printed as a damaged copy with 6326 matching. Anything else is a real finding: stop and look. Then fill `ALLOW_EN` and run again. Expected: exit 0.
- [ ] **Step 3: Run the inject mode.** Expected: four faults caught, exit 0.
- [ ] **Step 4: Run the fill mode,** then the normal mode. Expected: 24 Quran duas filled, each with source `alquran.cloud en.transliteration`, and exit 0. Read three against the Arabic by eye.
- [ ] **Step 5: Look up the 10 hadith transliterations.** Fill one only when the published Arabic beside it matches ours word for word. Record where it came from. Otherwise leave `null`. Candidates from a first look:

| Dua | Where | First look |
|---|---|---|
| `ali`, `salamah`, `abubakr`, `bismillah`, `bedtime` | Printed inside the English of the hadith we cite: Tirmidhi 3563, Ibn Majah 925, Bukhari 834, Tirmidhi 3388, Tirmidhi 3417 | Use these |
| `refuge`, `anas` | sunnah.com `hisn:138`, `hisn:137` | Compare each word |
| `istikhara` | Bukhari 6382 | Its wording differs from our 7390, so it may not be usable |
| `shifa`, `muadh` | Not found yet | Needs a source |

- [ ] **Step 6: Run the release mode.** Expected: exit 1, naming both reviews and each dua still without transliteration.
- [ ] **Step 7: Add the script to `CLAUDE.md`** under Commands: the four modes, and that both the normal and inject modes exiting 0 is the green state.
- [ ] **Step 8: Commit** `feat: check every dua against its source`.

### Task 4: Whole-branch checks

- [ ] **Step 1: Run together:** `npx jest`, `npx tsc --noEmit -p tsconfig.json`, `npm run lint`. Expected: the 1,791 earlier tests and the new ones pass, no type errors, 0 lint errors.
- [ ] **Step 2: Confirm nothing on screen changed.** `git diff --stat feat/main-screens -- src/screens src/components` prints nothing.
- [ ] **Step 3: Independent review** of the branch against this plan and spec sections 3.1, 3.3 and 8.

**Left for later parts:** the search box with its 500-character limit, the 450 ms wait, screen-reader announcements and the arches (part 2), and mood matching (part 3).
