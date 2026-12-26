import { UserPathProgress } from '../../types';
import { completeDay } from '../completeDay';

const at = (days: number[], extra: Partial<UserPathProgress> = {}): UserPathProgress => ({
  pathId: 'p',
  startDate: 1,
  currentDay: Math.max(0, ...days) + 1,
  completedDays: days,
  isCompleted: false,
  ...extra,
});

it('marks the day and opens the next', () => {
  expect(completeDay(at([1, 2]), 3, 7, 99)).toMatchObject({
    completedDays: [1, 2, 3],
    currentDay: 4,
    isCompleted: false,
  });
});

it('finishes the journey on its last day', () => {
  expect(completeDay(at([1, 2]), 3, 3, 99)).toMatchObject({ isCompleted: true, completedAt: 99 });
});

it('keeps a finished journey finished when an earlier day is done again', () => {
  const finished = at([1, 2, 3], { isCompleted: true, completedAt: 50 });
  expect(completeDay(finished, 2, 3, 99)).toEqual(finished);
});
