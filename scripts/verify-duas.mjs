/**
 * Compares every dua in src/data/duas.json with the source it cites.
 *
 *   node scripts/verify-duas.mjs                  compare; exit 0 when all match
 *   DUAS_INJECT=1 node scripts/verify-duas.mjs    damage four copies in memory;
 *                                                 exit 0 only if all four are caught
 *   DUAS_FILL=1 node scripts/verify-duas.mjs      fetch missing Quran transliterations
 *                                                 (never overwrites one)
 *   DUAS_RELEASE=1 node scripts/verify-duas.mjs   also require every transliteration
 *                                                 and both human reviews
 *
 * Both the normal and the inject mode exiting 0 is the green state. Needs network.
 *
 * What it checks
 *   Quran   arPre + ar is the WHOLE ayah or range (letters only), enPre + en is the
 *           Sahih International text (words only, [brackets] ignored), and a
 *           transliteration equals en.transliteration.
 *   Hadith  ar and en appear in the cited hadith on the mirror CLAUDE.md names.
 *           When two are cited, one match is enough.
 *
 * What it does NOT catch
 *   - Whether the story (who, when, why, after, note) is true.
 *   - Whether a dua suits its topic, or a grade is right.
 *   - A wrong haraka: Arabic is compared by letters, so marks can drift.
 *   - A hadith dua that stops early: the part that is left still appears in the text.
 *   - A hadith transliteration taken from Hisn al-Muslim. A person compared those
 *     word by word. The ones "Printed in" the cited hadith are checked to be there,
 *     not to match the Arabic.
 *   - A mistake in the online Quran transliteration itself: that text is what ours
 *     is compared with. Three were found by hand, see FIX_TR.
 *   - Anything in ALLOW_EN beyond the exact text written there.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/data/duas.json');
const INJECT = process.env.DUAS_INJECT === '1';
const FILL = process.env.DUAS_FILL === '1';
const RELEASE = process.env.DUAS_RELEASE === '1';

const TRANSLITERATION_SOURCE = 'alquran.cloud en.transliteration';
const COLLECTIONS = {
  'Sahih al-Bukhari': 'bukhari',
  'Jami at-Tirmidhi': 'tirmidhi',
  'Sunan Ibn Majah': 'ibnmajah',
  'Sunan Abi Dawud': 'abudawud',
};

/**
 * English that differs from the online copy on purpose. Each entry is the exact
 * difference, so any further drift in the same dua still fails.
 */
const ALLOW_EN = {
  // 25:74. A different Sahih International printing; ours adds "[i.e., example]".
  spouses: { ours: 'make us a leader for', source: 'make us an example for' },
  // 3:173. A different printing; ours reads "people [i.e., hypocrites]".
  hasbi: { ours: 'to whom people said', source: 'to whom hypocrites said' },
  // Bukhari 7390. The online copy has a typo, "If You know It this matter"; ours
  // prints "[that]" in its place.
  istikhara: { ours: 'if you know this matter', source: 'if you know it this matter' },
};

/**
 * Faults in the online Quran transliteration, put right. Found on 2026-12-23 by
 * comparing its consonants with the Arabic for all 24 Quran duas, then by eye.
 */
const FIX_TR = {
  // 21:87 repeats a phrase that is in the ayah once.
  yunus: {
    source: "fazaanna al lan naqdira 'alaihi fanaanna al lan naqdira 'alaihi fanaadaa",
    ours: "fazanna al lan naqdira 'alaihi fanaadaa",
  },
  // 5:114 drops the "kh" of akhirina.
  isa: { source: 'wa aakirinaa', ours: 'wa aakhirinaa' },
  // 113:5 splits one word in two.
  falaq: { source: 'min shar ri haasidin', ours: 'min sharri haasidin' },
};

/** The published transliteration of a Quran dua, with any recorded fix applied. */
function quranTransliteration(id, published) {
  const fix = FIX_TR[id];
  return fix ? published.replace(fix.source, fix.ours) : published;
}

// ---------------------------------------------------------------- text

/** Arabic letters only, with alef, hamza, ya and ta marbuta forms made alike. */
function letters(text) {
  return text
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0624/g, '\u0648')
    .replace(/[\u0626\u0649]/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[^\u0627-\u063a\u0641-\u064a]/g, '');
}

/** English words only, lower case, without [bracketed] additions. */
function words(text) {
  return text
    .replace(/\[[^\]]*\]/g, ' ')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f'’‘ʿʾ]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join(' ');
}

/** First place two texts part, with a little context on each side. */
function firstDifference(ours, theirs) {
  const a = ours.split(' ');
  const b = theirs.split(' ');
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const show = (list) => list.slice(Math.max(0, i - 3), i + 6).join(' ') || '(end)';
  return `ours "${show(a)}" / source "${show(b)}"`;
}

// ---------------------------------------------------------------- fetching

const cache = new Map();

async function getJson(url) {
  if (cache.has(url)) return cache.get(url);
  let last = '';
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (response.ok) {
        const body = await response.json();
        cache.set(url, body);
        return body;
      }
      last = `HTTP ${response.status}`;
    } catch (error) {
      last = error.message;
    }
    if (attempt < 5) await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
  }
  throw new Error(`unreadable: ${url} (${last})`);
}

async function quranRange(source) {
  const [, surah, from, to] = source.match(/^Quran (\d+):(\d+)(?:–(\d+))?$/) ?? [];
  if (!surah) throw new Error(`cannot read the citation "${source}"`);
  const parts = { ar: [], en: [], tr: [] };
  for (let ayah = Number(from); ayah <= Number(to ?? from); ayah++) {
    const { data } = await getJson(
      `https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/editions/quran-uthmani,en.sahih,en.transliteration`,
    );
    const text = (id) => {
      const found = data.find((edition) => edition.edition.identifier === id);
      if (!found || found.surah.number !== Number(surah) || found.numberInSurah !== ayah) {
        throw new Error(`unreadable: ${id} for ${surah}:${ayah}`);
      }
      return found.text.trim();
    };
    parts.ar.push(text('quran-uthmani'));
    parts.en.push(text('en.sahih'));
    parts.tr.push(text('en.transliteration'));
  }
  let ar = letters(parts.ar.join(' '));
  if (from === '1' && surah !== '1') {
    // The site prints the basmala in front of a surah's first ayah.
    const basmala = letters(
      (await getJson('https://api.alquran.cloud/v1/ayah/1:1/editions/quran-uthmani')).data[0].text,
    );
    if (ar.startsWith(basmala)) ar = ar.slice(basmala.length);
  }
  return { ar, en: words(parts.en.join(' ')), tr: parts.tr.join(' ') };
}

async function hadiths(source) {
  const [, name, numbers] = source.match(/^(.+?) (\d+(?: and \d+)?)$/) ?? [];
  const collection = COLLECTIONS[name];
  if (!collection) throw new Error(`cannot read the citation "${source}"`);
  const list = [];
  for (const number of numbers.split(' and ')) {
    const page = async (language) => {
      const body = await getJson(
        `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/${language}-${collection}/${number}.json`,
      );
      const text = body.hadiths?.[0]?.text;
      if (!text) throw new Error(`unreadable: ${language}-${collection} ${number}`);
      return text;
    };
    list.push({ number, ar: await page('ara'), en: await page('eng') });
  }
  return list;
}

// ---------------------------------------------------------------- checks

/** Problems with one dua, each starting with the kind of check that failed. */
async function check(dua, allowed, notes) {
  const problems = [];
  const english = (ours, matches, theirs) => {
    if (matches(ours)) return;
    const exact = allowed[dua.id];
    if (exact && matches(ours.replace(exact.ours, exact.source))) return;
    problems.push(`english: ${theirs}`);
  };

  if (dua.full) {
    const source = await quranRange(dua.source);
    if (letters(dua.arPre + dua.ar) !== source.ar) {
      problems.push(`arabic: is not the whole of ${dua.source}`);
    }
    const ours = words(`${dua.enPre} ${dua.en}`);
    english(ours, (text) => text === source.en, firstDifference(ours, source.en));
    if (
      dua.transliteration &&
      dua.transliteration.text !== quranTransliteration(dua.id, source.tr)
    ) {
      problems.push('transliteration: is not that of this ayah');
    }
    return problems;
  }

  const cited = await hadiths(dua.source);
  const readable = cited.filter((hadith) => {
    if (!hadith.ar.includes('\ufffd')) return true;
    notes.push(
      `${dua.id}: ${dua.source}, copy of ${hadith.number} is damaged on the mirror, skipped`,
    );
    return false;
  });
  const holdsArabic = readable.filter((hadith) => letters(hadith.ar).includes(letters(dua.ar)));
  if (holdsArabic.length === 0) problems.push(`arabic: not found in ${dua.source}`);
  const ours = words(dua.en);
  english(
    ours,
    (text) => cited.some((hadith) => ` ${words(hadith.en)} `.includes(` ${text} `)),
    `not found in ${dua.source}: "${ours.slice(0, 90)}…"`,
  );
  if (
    dua.transliteration?.source.startsWith('Printed in') &&
    !cited.some((hadith) => hadith.en.includes(dua.transliteration.text))
  ) {
    problems.push(`transliteration: not printed in ${dua.source}`);
  }
  return problems;
}

async function checkAll(duas, allowed = ALLOW_EN) {
  const failures = [];
  const notes = [];
  for (const dua of duas) {
    try {
      for (const problem of await check(dua, allowed, notes))
        failures.push({ id: dua.id, problem });
    } catch (error) {
      failures.push({ id: dua.id, problem: error.message });
    }
  }
  return { failures, notes };
}

// ---------------------------------------------------------------- modes

async function inject(duas) {
  const clean = await checkAll(duas);
  if (clean.failures.length > 0) {
    console.log('✗ The real data does not pass, so the inject run proves nothing. Fix it first.');
    return 1;
  }
  const quran = duas.filter((dua) => dua.full && !ALLOW_EN[dua.id]);
  const hadith = duas.filter((dua) => !dua.full && !ALLOW_EN[dua.id]);
  const dropMiddleWord = (text) => {
    const list = text.split(' ');
    list.splice(Math.floor(list.length / 2), 1);
    return list.join(' ');
  };
  const faults = [
    {
      name: 'one Arabic word dropped',
      kind: 'arabic:',
      at: [{ ...quran[0], ar: dropMiddleWord(quran[0].ar) }],
    },
    {
      name: 'two sources swapped',
      kind: 'arabic:',
      at: [
        { ...hadith[0], source: hadith[1].source },
        { ...hadith[1], source: hadith[0].source },
      ],
    },
    {
      name: 'one English word changed',
      kind: 'english:',
      at: [{ ...quran[1], en: quran[1].en.replace(/\w+(?=\W*$)/, 'altered') }],
    },
    {
      name: 'one transliteration shifted',
      kind: 'transliteration:',
      at: [
        {
          ...quran[2],
          transliteration: {
            text: (await quranRange(quran[3].source)).tr,
            source: TRANSLITERATION_SOURCE,
          },
        },
      ],
    },
  ];
  let missed = 0;
  for (const fault of faults) {
    const { failures } = await checkAll(fault.at);
    const caught = fault.at.every((dua) =>
      failures.some((failure) => failure.id === dua.id && failure.problem.startsWith(fault.kind)),
    );
    if (!caught) missed++;
    console.log(`${caught ? '✓ caught' : '✗ MISSED'}: ${fault.name}`);
  }
  return missed === 0 ? 0 : 1;
}

async function fill(content, raw) {
  let filled = 0;
  for (const dua of content.duas) {
    if (!dua.full || dua.transliteration) continue;
    dua.transliteration = {
      text: quranTransliteration(dua.id, (await quranRange(dua.source)).tr),
      source: FIX_TR[dua.id]
        ? `${TRANSLITERATION_SOURCE}, one slip corrected`
        : TRANSLITERATION_SOURCE,
    };
    filled++;
  }
  const newline = raw.includes('\r\n') ? '\r\n' : '\n';
  fs.writeFileSync(FILE, `${JSON.stringify(content, null, 2)}\n`.replace(/\n/g, newline));
  console.log(`✓ filled ${filled} Quran transliterations`);
  return 0;
}

async function compare(content) {
  const { failures, notes } = await checkAll(content.duas);
  for (const note of notes) console.log(`· ${note}`);
  for (const { id, problem } of failures) console.log(`✗ ${id}: ${problem}`);

  const waiting = content.duas.filter((dua) => !dua.transliteration).map((dua) => dua.id);
  if (waiting.length > 0) console.log(`· no transliteration yet: ${waiting.join(', ')}`);

  let blocked = 0;
  if (RELEASE) {
    for (const review of ['religious', 'safety']) {
      if (content.reviews[review]) continue;
      blocked++;
      console.log(`✗ release: the ${review} review is not recorded`);
    }
    for (const id of waiting) {
      blocked++;
      console.log(`✗ release: ${id} has no transliteration`);
    }
  }
  const ok = failures.length === 0 && blocked === 0;
  console.log(
    ok
      ? `✓ ${content.duas.length} duas match their sources`
      : `✗ ${failures.length} source problems, ${blocked} release blockers`,
  );
  return ok ? 0 : 1;
}

const raw = fs.readFileSync(FILE, 'utf8');
const content = JSON.parse(raw);
if (raw.includes('\ufffd')) {
  console.log('✗ duas.json contains a damaged character');
  process.exitCode = 1;
} else if (INJECT) {
  process.exitCode = await inject(content.duas);
} else if (FILL) {
  process.exitCode = await fill(content, raw);
} else {
  process.exitCode = await compare(content);
}
