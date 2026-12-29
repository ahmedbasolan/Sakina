import React from 'react';
import { AccessibilityInfo, Linking, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import { HELPLINE_URL } from '../../../constants/support';
import { CARE_MESSAGES } from '../../../utils/duaSearch';
import { CareCard } from '../CareCard';
import { HelpRow } from '../HelpRow';

const KINDS = ['crisis', 'unsafe', 'heavy'] as const;

describe('helpline pieces', () => {
  let open: jest.SpyInstance;
  let announce: jest.SpyInstance;

  beforeEach(() => {
    open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => {});
    announce.mockClear();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(KINDS)('shows the %s message, says its title once and opens the helpline', (kind) => {
    const { getByText, getByRole, rerender } = render(<CareCard kind={kind} />);
    getByText(CARE_MESSAGES[kind].title);
    getByText(CARE_MESSAGES[kind].body);
    rerender(<CareCard kind={kind} />);
    expect(announce.mock.calls).toEqual([[CARE_MESSAGES[kind].title]]);

    fireEvent.press(getByRole('link', { name: 'Find someone to talk to' }));
    expect(open).toHaveBeenCalledWith(HELPLINE_URL);
  });

  // On a small phone the keyboard covers whatever sits below the message.
  it.each(KINDS)('puts the %s link straight after the title, before the message', (kind) => {
    const tree = JSON.stringify(render(<CareCard kind={kind} />).toJSON());
    const at = [
      CARE_MESSAGES[kind].title,
      'Find someone to talk to"]',
      CARE_MESSAGES[kind].body,
    ].map((text) => tree.indexOf(text.endsWith(']') ? text : JSON.stringify(text).slice(1, -1)));
    expect(Math.min(...at)).toBeGreaterThanOrEqual(0);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('says the new title when the kind changes', () => {
    const { rerender } = render(<CareCard kind="heavy" />);
    rerender(<CareCard kind="crisis" />);
    expect(announce).toHaveBeenLastCalledWith(CARE_MESSAGES.crisis.title);
  });

  it('offers help in a row at least 48 high', () => {
    const { getByRole } = render(<HelpRow />);
    const row = getByRole('link', {
      name: 'Carrying something heavy? Talk to someone, free and in confidence.',
    });
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(48);
    fireEvent.press(row);
    expect(open).toHaveBeenCalledWith(HELPLINE_URL);
  });

  it.each([
    ['card', <CareCard key="card" kind="crisis" />],
    ['row', <HelpRow key="row" />],
  ])('shows the address in the %s when the link cannot open', async (_name, element) => {
    open.mockRejectedValue(new Error('no browser'));
    const { getByRole, getByText, queryByText } = render(element);
    expect(queryByText(/findahelpline\.com/)).toBeNull();
    await act(async () => {
      fireEvent.press(getByRole('link'));
    });
    getByText(/findahelpline\.com/);
  });
});
