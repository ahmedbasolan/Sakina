import React from 'react';
import type { Mood } from '../../types';
import { HOPE_PATH_ID } from '../../utils/journeyShelf';
import { CrisisResourceLine } from '../CrisisResourceLine';
import { HelplineLink } from '../HelplineLink';

/**
 * Help inside a lesson. Someone on the Hope journey always has it: an earlier
 * check-in must not use up the one line a day the other journeys share.
 */
export function LessonHelp({ pathId, mood }: { pathId: string; mood: Mood }) {
  return pathId === HOPE_PATH_ID ? <HelplineLink centred /> : <CrisisResourceLine mood={mood} />;
}
