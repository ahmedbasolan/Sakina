import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ReadingArch } from '../ReadingArch';

const kahf = { arabic: 'الكهف', english: 'Al-Kahf', meaning: 'The Cave', verses: 110 };

it('says where reading stopped and goes back to it', () => {
  const onPress = jest.fn();
  const view = render(<ReadingArch surah={kahf} verse={10} onPress={onPress} />);
  view.getByText('Al-Kahf');
  view.getByText('You stopped at verse 10 of 110');
  view.getByText('Continue reading');
  fireEvent.press(view.getByRole('button', { name: 'Continue reading Al-Kahf, from verse 10' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('offers a beginning when nothing has been read', () => {
  const view = render(<ReadingArch surah={kahf} verse={null} onPress={jest.fn()} />);
  view.getByText('The Cave');
  view.getByRole('button', { name: 'Start reading Al-Kahf' });
  expect(view.queryByText(/You stopped/)).toBeNull();
});
