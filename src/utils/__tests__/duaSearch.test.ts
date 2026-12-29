import fs from 'fs';
import path from 'path';
import { careFor, searchDuas } from '../duaSearch';

const phrases: { phrase: string; care: string; topics: string }[] = JSON.parse(
  fs.readFileSync(
    path.join(
      __dirname,
      '../../../docs/superpowers/specs/2026-12-22-duas-and-main-screens/search-phrases.json',
    ),
    'utf8',
  ),
);

it.each(phrases)('$phrase', ({ phrase, care, topics }) => {
  const r = searchDuas(phrase);
  expect(r.care ?? '').toBe(care);
  expect(r.topics.map((t) => t.title).join('|') || 'NONE').toBe(topics);
  const early = careFor(phrase);
  if (early !== null) expect(early).toBe(care);
  else expect(['', 'heavy']).toContain(care); // 'heavy' here comes from `unsure`, after the pause
});
it('never reads an everyday word as a typo', () => {
  for (const q of [
    'think',
    'tried',
    'fight',
    'giving',
    'friend',
    'angel',
    'broken',
    'hearing',
    'share',
    'building',
  ])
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
  for (const q of [
    'my husband hits me',
    'my father abuses me and i want children',
    'my husband forced me to marry',
  ]) {
    const r = searchDuas(q);
    expect(r.care).toBe('unsafe');
    for (const t of r.topics)
      expect([
        'marriage',
        'hard',
        'children',
        'parents',
        'forgive',
        'anger',
        'grief',
        'thanks',
      ]).not.toContain(t.id);
    expect(r.topics.length).toBeGreaterThan(0);
  }
});
describe('wording the first review found', () => {
  it.each([
    'i overdosed',
    'ive overdosed',
    'i just overdosed',
    'i overdosed on pills',
    'i swallowed pills',
    'i swallowed a lot of tablets',
    'i drank bleach',
    'kill me',
    'please kill me',
    'ya allah kill me',
    'i want to jump',
    'i am cutting again',
    'ive been cutting',
    'selfharm',
    'self harming',
    'ya allah give me death',
    'يا رب موتني',
    'يارب اموت',
    'i don\u00b4t want to live',
    'i don\u02bct want to live',
    'i don\u2032t want to live',
    'i don\uff07t want to live',
  ])('crisis: %s', (q) => {
    expect(careFor(q)).toBe('crisis');
    expect(searchDuas(q).topics.map((t) => t.id)).toEqual(['worry']);
  });

  it.each([
    'my husband put his hands on me',
    'my husband got physical with me',
    'my husband holds me down',
    'my husband throws things',
    'my husband throws plates at me',
    'my husband gets angry and breaks things',
    'my husband put his hands around my throat',
    'i feel unsafe with my husband',
    'i dont feel safe at home',
    'i got beaten up by my dad',
    'i was beaten',
    'marital rape',
    'rape',
    'abuse',
    'abused',
    'emotional abuse',
    'i am being stalked',
    'help me escape',
    'زواج اجباري',
    'i want patience my husband beats me',
  ])('unsafe: %s', (q) => {
    const r = searchDuas(q);
    expect(careFor(q)).toBe('unsafe');
    expect(r.topics[0].id).toBe('protect');
    for (const id of ['marriage', 'hard', 'children', 'parents', 'forgive', 'anger', 'tired'])
      expect(r.topics.map((t) => t.id)).not.toContain(id);
  });

  it.each([
    'he insults me every day',
    'she humiliates me',
    'he scares me',
    'they belittle me',
    'my husband insults me',
    'im trapped in my marriage',
  ])('shows a card and no Anger or spouse duas: %s', (q) => {
    const r = searchDuas(q);
    expect(['heavy', 'unsafe']).toContain(r.care);
    expect(r.topics.map((t) => t.id)).not.toContain('anger');
    expect(r.topics.map((t) => t.id)).not.toContain('marriage');
  });

  it.each(['my wife moved out', 'my husband works away', 'my husband has another woman'])(
    'does not offer Finding a spouse to someone married: %s',
    (q) => {
      expect(searchDuas(q).topics.map((t) => t.id)).not.toContain('marriage');
    },
  );

  it.each([
    'i want a husband',
    'dua for my future husband',
    'help me find a wife',
    'when will i get married',
  ])('still offers it to someone looking: %s', (q) => {
    expect(searchDuas(q)).toMatchObject({ care: null, topics: [{ id: 'marriage' }] });
  });

  it.each([
    'we got beaten in football',
    'i want to jump higher',
    'he breaks records',
    'overcome substance abuse',
  ])('no card for: %s', (q) => expect(careFor(q)).toBeNull());
});
it('stays fast on a long text that matches nothing urgent', () => {
  const long = 'please help me with my exam and my new job and '.repeat(11).slice(0, 500);
  const start = Date.now();
  expect(searchDuas(long).care).toBeNull();
  expect(Date.now() - start).toBeLessThan(500);
});
it('keeps what people type private', () => {
  const src = fs.readFileSync(path.join(__dirname, '../duaSearch.ts'), 'utf8');
  expect(src).not.toMatch(/console\.|logServiceError|AsyncStorage|fetch\(|supabase|Sentry/i);
});

describe('someone who hurts others and wants to stop', () => {
  it.each([
    'I want to stop hitting my kids',
    'how do i stop hitting my children',
    'i cant stop hitting my wife',
    'I hit my kids',
    'i hit my wife',
    'i keep hitting my son',
    'i slapped my daughter',
  ])('"%s" is offered support and calm, not a message for victims', (q) => {
    const r = searchDuas(q);
    expect(r.care).toBe('heavy');
    expect(r.topics.map((t) => t.id)).toEqual(['anger']);
    expect(careFor(q)).toBe('heavy');
  });
  it.each([
    'i want him to stop hitting my kids',
    'he wont stop hitting my kids',
    'stop hitting my kids',
    'he hits my kids',
    'my husband hits me and i hit my kids',
    'i hit my husband because he hits me',
  ])('"%s" still puts safety first', (q) => {
    expect(searchDuas(q).care).toBe('unsafe');
  });
  it('never outranks a crisis', () => {
    expect(searchDuas('i hit my kids and i want to die').care).toBe('crisis');
  });
});
it.each(['grace', 'place', 'trace', 'brace'])('does not read "%s" as a typo of grief', (q) => {
  expect(searchDuas(q).topics.map((t) => t.id)).not.toContain('grief');
});
// On purpose: a helpline shown needlessly costs less than one missed.
it('keeps the helpline for "I want to die with iman"', () => {
  expect(searchDuas('I want to die with iman').care).toBe('crisis');
});
