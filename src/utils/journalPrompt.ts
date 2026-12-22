import { moodLabel } from '../constants';
import { Mood } from '../types';

/** The question the Journal opens with. */
export function journalQuestion(todayMood: Mood | null): string {
  return todayMood
    ? `You felt ${moodLabel(todayMood).toLowerCase()} today. What would you like to tell Allah about it?`
    : 'What would you like to tell Allah today?';
}

export interface JournalStart {
  key: 'grateful' | 'asking' | 'blank';
  label: string;
  /** Filled in as the entry's title; empty for a blank page. */
  title: string;
}

export const JOURNAL_STARTS: JournalStart[] = [
  { key: 'grateful', label: 'Something I am grateful for', title: 'Something I am grateful for' },
  { key: 'asking', label: 'Something I am asking for', title: 'Something I am asking for' },
  { key: 'blank', label: 'A blank page', title: '' },
];
