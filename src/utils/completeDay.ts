import { UserPathProgress } from '../types';

/**
 * Progress after finishing `day`. Going back to an earlier day never undoes
 * anything: not the furthest day reached, and not a finished journey.
 */
export function completeDay(
  progress: UserPathProgress,
  day: number,
  duration: number,
  now: number,
): UserPathProgress {
  const isCompleted = progress.isCompleted || day >= duration;
  return {
    ...progress,
    completedDays: progress.completedDays.includes(day)
      ? progress.completedDays
      : [...progress.completedDays, day],
    currentDay: Math.max(progress.currentDay, day + 1),
    isCompleted,
    completedAt: isCompleted ? (progress.completedAt ?? now) : undefined,
  };
}
