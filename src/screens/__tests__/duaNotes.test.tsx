/**
 * A private note, through the real stack navigator and both real screens, over
 * a storage stand-in that behaves like the table: a note needs a kept row.
 * Does not catch: native page transitions, or a real database being slow.
 */
import 'react-native-gesture-handler/jestSetup';
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { createNavigationContainerRef, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import type { KeptDua } from '../../services/keptDuasRepository';

let mockRows: KeptDua[] = [];
let mockKeep: () => Promise<void> = async () => {};
jest.mock('../../services/keptDuasRepository', () => ({
  getKeptDuas: async () => mockRows.map((r) => ({ ...r })),
  keepDua: async (duaId: string, topicId: string) => {
    await mockKeep();
    mockRows.push({ duaId, topicId, note: '', answered: false, keptAt: 1 });
  },
  removeKeptDua: async (id: string) => {
    mockRows = mockRows.filter((r) => r.duaId !== id);
  },
  setDuaNote: async (id: string, note: string) => {
    const row = mockRows.find((r) => r.duaId === id);
    if (!row) throw new Error('not kept');
    row.note = note;
  },
  setDuaAnswered: async () => {},
}));
jest.mock('../../services/hapticsService', () => ({
  HapticsService: { impactAsync: () => {} },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../components/SakinaLantern', () => ({ SakinaLantern: () => null }));

import DuaScreen from '../DuaScreen';
import MyDuasScreen from '../MyDuasScreen';

const NOTE = 'In your own words (private)';
const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));

async function openDua() {
  const Stack = createStackNavigator<any>();
  const nav = createNavigationContainerRef<any>();
  const s = render(
    <NavigationContainer ref={nav}>
      <Stack.Navigator screenOptions={{ headerShown: false, freezeOnBlur: true }}>
        <Stack.Screen name="MyDuas" component={MyDuasScreen} />
        <Stack.Screen name="Dua" component={DuaScreen} />
      </Stack.Navigator>
    </NavigationContainer>,
  );
  await wait(500);
  act(() => nav.navigate('Dua', { topicId: 'work', duaId: 'musa' }));
  await wait(1500);
  const back = async () => {
    act(() => nav.goBack());
    await wait(3000);
  };
  return { s, back };
}

beforeEach(() => {
  jest.useFakeTimers();
  mockRows = [];
  mockKeep = async () => {};
});
afterEach(() => jest.useRealTimers());

it('shows the new note in My duas after going straight back', async () => {
  mockRows = [{ duaId: 'musa', topicId: 'work', note: 'old', answered: false, keptAt: 1 }];
  const { s, back } = await openDua();
  fireEvent.changeText(s.getByLabelText(NOTE), 'new words');
  await back();
  expect(mockRows[0].note).toBe('new words');
  s.getByText('new words');
  expect(s.queryByText('old')).toBeNull();
});

it('saves words typed while a keep was failing, once the dua is kept', async () => {
  const { s } = await openDua();
  let fail!: () => void;
  mockKeep = () => new Promise((_ok, no) => (fail = () => no(new Error('busy'))));
  fireEvent.press(s.getByText('Keep this dua'));
  fireEvent.changeText(s.getByLabelText(NOTE), 'please help my mother');
  await act(async () => fail());
  await wait(1000);

  mockKeep = async () => {};
  fireEvent.press(s.getByText('Keep this dua'));
  await wait(1000);
  expect(s.getByLabelText(NOTE).props.value).toBe('please help my mother');
  expect(s.queryByText('Not saved yet')).toBeNull();
  expect(mockRows[0].note).toBe('please help my mother');
});

it('gives each opened dua fresh text, so a stopped fade cannot leave it faint', async () => {
  const { s } = await openDua();
  const words = () => s.getByTestId('dua-words'); // one object for as long as the view lives
  expect(words() === words()).toBe(true);
  const first = words();
  fireEvent.press(s.getByText(/^Read another/));
  await wait(50);
  expect(words() === first).toBe(false);
});
