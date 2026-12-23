import { TOPICS } from '../../data/duaData';
import type { KeptDua } from '../../services/keptDuasRepository';
import { resolveKept } from '../duaPage';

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
