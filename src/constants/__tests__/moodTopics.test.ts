import { getDua, getTopic } from '../../data/duaData';
import { MoodColors } from '../../theme/DesignSystem';
import { MOOD_TOPICS } from '../moodTopics';

it('gives every mood the topic that was agreed', () => {
  expect(MOOD_TOPICS).toEqual({
    Lonely: 'lonely', Overwhelmed: 'worry', Sad: 'worry', Guilty: 'forgive', Tired: 'tired',
    Angry: 'anger', Grateful: 'thanks', Hopeful: 'thanks', Calm: 'thanks',
  });
  expect(Object.keys(MOOD_TOPICS).sort()).toEqual(Object.keys(MoodColors).sort());
});

it.each(Object.entries(MOOD_TOPICS))('%s leads to three real duas', (_mood, id) => {
  const topic = getTopic(id);
  expect(topic?.set).toHaveLength(3);
  topic?.set.forEach((entry) => expect(getDua(entry.id)).toBeDefined());
});
