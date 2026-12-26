import type { Mood } from '../types';

/** The dua topic offered after each mood check-in. Part of the religious review. */
export const MOOD_TOPICS: Record<Mood, string> = {
  Lonely: 'lonely',
  Overwhelmed: 'worry',
  Sad: 'worry',
  Guilty: 'forgive',
  Tired: 'tired',
  Angry: 'anger',
  Grateful: 'thanks',
  Hopeful: 'thanks',
  Calm: 'thanks',
};
