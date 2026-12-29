/**
 * The dua after a mood check-in.
 * Does not catch: how it swipes on a device, or whether the dua suits the mood.
 */
import React from 'react';
import { ScrollView } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { getDua, getTopic } from '../../../data/duaData';
import type { Mood } from '../../../types';

let mockKept: any;
jest.mock('../KeptPanel', () => ({ KeptPanel: (p: any) => { mockKept = p; return null; } }));
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../SakinaLantern', () => ({ SakinaLantern: () => null }));

import { MoodDuaLayer } from '../MoodDuaLayer';

const open = (mood: Mood, onOpenTopic = jest.fn()) =>
  render(<MoodDuaLayer mood={mood} topInset={0} onOpenTopic={onOpenTopic} />);
const first = (topicId: string) => getDua(getTopic(topicId)!.set[0].id)!;

it('names the mood and shows the first dua whole, with who said it', () => {
  const s = open('Lonely');
  const dua = first('lonely');
  s.getByText('You felt lonely today');
  s.getByRole('header', { name: 'Words for a heart like yours' });
  const arabic = s.getByTestId('dua-arabic');
  expect(arabic).toHaveTextContent(new RegExp(dua.ar.slice(-12)));
  expect(arabic.props.numberOfLines).toBeUndefined();
  expect(arabic.props.accessibilityLanguage).toBe('ar');
  expect(s.getByTestId('dua-english')).toHaveTextContent(new RegExp(dua.en.slice(0, 20)));
  s.getByText(dua.who);
  s.getByText(dua.source);
  if (dua.note) expect(s.getByText(dua.note).props.numberOfLines).toBeUndefined();
});

it('says Peaceful, never Calm', () => {
  open('Calm').getByText('You felt peaceful today');
});

it('keeps the dua under the topic of the mood', () => {
  open('Guilty');
  expect(mockKept).toMatchObject({ duaId: first('forgive').id, topicId: 'forgive', compact: true });
});

it('opens the other two', () => {
  const onOpenTopic = jest.fn();
  fireEvent.press(open('Lonely', onOpenTopic).getByRole('button', { name: 'Two more duas go with this one' }));
  expect(onOpenTopic).toHaveBeenCalledWith('lonely');
});

it.each<[Mood, boolean]>([
  ['Sad', true], ['Overwhelmed', true], ['Lonely', false], ['Grateful', false],
])('%s: a person to talk to, every time: %s', (mood, offered) => {
  for (let visit = 0; visit < 2; visit++) {
    const s = open(mood);
    expect(!!s.queryByRole('link', { name: 'Talk to someone now' })).toBe(offered);
    s.unmount();
  }
});

it('hides no button inside a larger one', () => {
  const s = open('Sad');
  for (const name of ['Talk to someone now', 'Two more duas go with this one']) {
    for (let node = s.getByText(name).parent?.parent?.parent; node; node = node.parent) {
      if (node.props.accessible) expect(node.props.accessibilityLabel ?? name).toBe(name);
    }
  }
  expect(s.UNSAFE_getAllByType(ScrollView)).toHaveLength(1);
});
