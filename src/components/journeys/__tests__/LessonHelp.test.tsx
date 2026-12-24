import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render } from '@testing-library/react-native';

jest.mock('../../CrisisResourceLine', () => {
  const { Text } = jest.requireActual('react-native');
  return { CrisisResourceLine: ({ mood }: { mood: string }) => <Text>{`once a day: ${mood}`}</Text> };
});

import { LessonHelp } from '../LessonHelp';
import { HOPE_PATH_ID } from '../../../utils/journeyShelf';

it('a Holding On to Hope lesson always has someone to talk to', () => {
  const s = render(<LessonHelp pathId={HOPE_PATH_ID} mood="Sad" />);
  s.getByRole('link', { name: 'Talk to someone now' });
  expect(s.queryByText(/once a day/)).toBeNull();
});

it('other journeys keep the once-a-day line', () => {
  const s = render(<LessonHelp pathId="path_rizq_revolution" mood="Overwhelmed" />);
  s.getByText('once a day: Overwhelmed');
  expect(s.queryByRole('link')).toBeNull();
});

it('the lesson screen uses it', () => {
  const screen = readFileSync(join(__dirname, '../../../screens/PathStepScreen.tsx'), 'utf8');
  expect(screen).toContain('<LessonHelp pathId={path.id} mood={path.theme} />');
});
