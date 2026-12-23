import { HOPE_PATH_ID, journeyProgressLine, splitShelf } from '../journeyShelf';
import { UserPathProgress } from '../../types';

const prog = (pathId: string, startDate: number): UserPathProgress => ({
  pathId, startDate, currentDay: 1, completedDays: [], isCompleted: false,
});

describe('splitShelf', () => {
  it('features the journey last opened, else the newest started, as Home does', () => {
    const two = [prog('a', 100), prog('b', 200)];
    const pick = (lastOpenedId: string | null) =>
      splitShelf([{ id: 'a' }, { id: 'b' }], two, { feature: true, lastOpenedId });
    expect(pick('a').featured?.id).toBe('a');
    expect(pick('gone').featured?.id).toBe('b');
    expect(pick(null).rows.map((r) => r.id)).toEqual(['a']);
  });

  it('never features or lists Holding On to Hope', () => {
    const s = splitShelf([{ id: HOPE_PATH_ID }], [prog(HOPE_PATH_ID, 300)], {
      feature: true, lastOpenedId: HOPE_PATH_ID,
    });
    expect(s).toEqual({ featured: null, rows: [], hope: { id: HOPE_PATH_ID } });
  });

  it('features nothing when asked not to, and keeps the given order', () => {
    const s = splitShelf([{ id: 'b' }, { id: 'a' }], [], { feature: false });
    expect(s.featured).toBeNull();
    expect(s.rows.map((r) => r.id)).toEqual(['b', 'a']);
  });
});

it('words progress plainly', () => {
  expect(journeyProgressLine(0, 7, false)).toBe('Not begun yet');
  expect(journeyProgressLine(4, 7, false)).toBe('4 of 7 days done');
  expect(journeyProgressLine(14, 14, false)).toBe('All 14 days done. Ready to finish');
  expect(journeyProgressLine(7, 7, true)).toBe('All 7 days done');
});
