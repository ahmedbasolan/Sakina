import { getDua, TOPICS } from '../../data/duaData';
import type { KeptDua } from '../../services/keptDuasRepository';
import { resolveKept, splitRemarks, starSpots } from '../duaPage';

const work = TOPICS.find((t) => t.id === 'work')!;
const heldByWork = work.set[0].id;
const notInWork = TOPICS.flatMap((t) => t.set.map((s) => s.id)).find(
  (id) => !work.set.some((s) => s.id === id),
)!;
const row = (over: Partial<KeptDua>): KeptDua => ({
  duaId: heldByWork,
  topicId: 'work',
  note: '',
  answered: false,
  keptAt: 1,
  ...over,
});

describe('resolveKept', () => {
  it('opens a dua under the topic it was kept from, in the same order', () => {
    const last = TOPICS.filter((t) => t.set.some((s) => s.id === heldByWork)).pop()!;
    const kept = [row({ topicId: last.id }), row({ duaId: notInWork, topicId: 'gone' })];
    const resolved = resolveKept(kept);
    expect(resolved[0].topic.id).toBe(last.id);
    expect(resolved.map((r) => r.kept)).toEqual(kept);
  });

  it('skips a dua that no longer exists', () => {
    expect(resolveKept([row({ duaId: 'gone' }), row({})])).toHaveLength(1);
  });

  it.each([
    ['is unknown', 'gone', heldByWork],
    ['no longer holds it', 'work', notInWork],
  ])('uses the first topic holding the dua when the saved one %s', (_name, topicId, duaId) => {
    const first = TOPICS.find((t) => t.set.some((s) => s.id === duaId))!;
    expect(resolveKept([row({ topicId, duaId })])[0].topic.id).toBe(first.id);
  });
});

describe('splitRemarks', () => {
  const { ar, en } = getDua('istikhara')!;
  const join = (parts: { text: string }[]) => parts.map((p) => p.text).join('');

  it('dims the three Arabic asides between marks and loses nothing', () => {
    const parts = splitRemarks(ar, 'ar');
    const dim = parts.filter((p) => p.dim);
    expect(dim).toHaveLength(3);
    dim.forEach((p) => expect(p.text).toMatch(/^ـ .+ ـ$/));
    expect(join(parts)).toBe(ar);
  });

  it('dims the three English asides in round brackets, not [that]', () => {
    const parts = splitRemarks(en, 'en');
    const dim = parts.filter((p) => p.dim);
    expect(dim).toHaveLength(3);
    dim.forEach((p) => expect(p.text).toMatch(/^\(.+\)$/));
    expect(parts.filter((p) => !p.dim).some((p) => p.text.includes('[that]'))).toBe(true);
    expect(join(parts)).toBe(en);
  });
});

describe('starSpots', () => {
  it('gives at most ten places, the same every time', () => {
    expect(starSpots(12, 272)).toHaveLength(10);
    expect(starSpots(3, 272)).toHaveLength(3);
    expect(starSpots(0, 272)).toEqual([]);
    expect(starSpots(10, 272)).toEqual(starSpots(10, 272));
  });

  it.each([272, 342, 700])('keeps stars far enough apart to tap at width %s', (width) => {
    const spots = starSpots(10, width);
    spots.forEach((a, i) => {
      expect(a.x).toBeGreaterThanOrEqual(22);
      expect(a.x).toBeLessThanOrEqual(width - 22);
      spots.slice(i + 1).forEach((b) => {
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(44);
      });
    });
  });
});
