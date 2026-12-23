import { DUAS, NEEDS, TOPICS, getDua, getTopic, topicsForNeed } from '../duaData';

it('holds the approved counts', () => {
  expect([NEEDS.length, TOPICS.length, DUAS.length]).toEqual([9, 21, 34]);
  expect(DUAS.filter((d) => d.full)).toHaveLength(24);
});
it('gives every topic three different duas that exist, each with a reason', () => {
  for (const t of TOPICS) {
    expect(new Set(t.set.map((s) => s.id)).size).toBe(3);
    for (const s of t.set) {
      expect(getDua(s.id)).toBeDefined();
      expect(s.why).not.toBe('');
    }
  }
});
it('uses every dua, and none in more than three topics', () => {
  for (const d of DUAS) {
    const uses = TOPICS.filter((t) => t.set.some((s) => s.id === d.id)).length;
    expect(uses).toBeGreaterThanOrEqual(1);
    expect(uses).toBeLessThanOrEqual(3);
  }
});
it('has unique ids, and every need has a topic', () => {
  for (const list of [NEEDS, TOPICS, DUAS])
    expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  for (const n of NEEDS) expect(topicsForNeed(n.id).length).toBeGreaterThan(0);
});
it('cites a source that can be looked up, and grades every hadith', () => {
  for (const d of DUAS) {
    expect(d.source).toMatch(
      d.full
        ? /^Quran \d+:\d+(–\d+)?$/
        : /^(Sahih al-Bukhari|Jami at-Tirmidhi|Sunan Ibn Majah|Sunan Abi Dawud) \d+( and \d+)?$/,
    );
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
  expect(getDua('x')).toBeUndefined();
  expect(getTopic('x')).toBeUndefined();
});
