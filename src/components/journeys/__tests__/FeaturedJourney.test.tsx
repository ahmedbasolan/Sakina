import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { STATIC_SPIRITUAL_PATHS } from '../../../data/staticPaths';
import { UserPathProgress } from '../../../types';
import { FeaturedJourney } from '../FeaturedJourney';

jest.mock('@expo/vector-icons', () => ({ MaterialCommunityIcons: () => null }));

const card = (id: string, completedDays = [1]) => {
  const path = STATIC_SPIRITUAL_PATHS.find((p) => p.id === id)!;
  const progress = {
    pathId: id,
    completedDays,
    currentDay: 2,
    isCompleted: false,
  } as unknown as UserPathProgress;
  return <FeaturedJourney path={path} progress={progress} onOpen={jest.fn()} />;
};
const buttonColour = (view: ReturnType<typeof render>, name: RegExp) =>
  StyleSheet.flatten(view.getByRole('button', { name }).props.style).backgroundColor;

it('takes the colour of the journey at the top, and changes with it', () => {
  const view = render(card('path_marriage_seeker'));
  expect(buttonColour(view, /Marriage Seeker/)).toBe('#F87171');
  expect(JSON.stringify(view.toJSON())).not.toMatch(/5FE3B0|1F5A50|0C2C30/i);

  view.rerender(card('path_salah_transformation'));
  expect(buttonColour(view, /Salah Transformation/)).toBe('#10B981');
});

it('paints the corridor in that colour too', () => {
  const corridor = (id: string) =>
    JSON.stringify(render(card(id)).toJSON()).match(/corridorLit.*?corridorGlow/)![0];
  expect(corridor('path_marriage_seeker')).not.toBe(corridor('path_salah_transformation'));
});

it('begins, rather than continues, a journey with no days done', () => {
  render(card('path_marriage_seeker', [])).getByRole('button', { name: 'Begin Marriage Seeker' });
});

it('gives a screen reader one way in, not two', () => {
  const path = STATIC_SPIRITUAL_PATHS.find((p) => p.id === 'path_rizq_revolution')!;
  const progress = { pathId: path.id, startDate: 1, currentDay: 3, completedDays: [1, 2], isCompleted: false };
  const view = render(<FeaturedJourney path={path} progress={progress} onOpen={jest.fn()} />);
  const box = view.UNSAFE_getAllByProps({ accessible: false }).find((n) => n.props.onPress);
  expect([box?.props.importantForAccessibility, box?.props.focusable]).toEqual(['no', false]);
});
