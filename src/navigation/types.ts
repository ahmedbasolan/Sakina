import { Mood, GuidanceExperience, SpiritualPath, PathStep, UserPathProgress } from '../types';

export type RootStackParamList = {
  Onboarding: undefined;
  Main: undefined;
  Login: undefined;
  SignUp: undefined;
  /** Only ever pushed by MainNavigator's isolated password-recovery stack —
   *  see AuthContext's `isPasswordRecovery`. Not reachable from anywhere in
   *  the normal signed-in/guest navigation graph. */
  ResetPassword: undefined;
  Guidance: {
    experience?: GuidanceExperience;
    mood: Mood;
    islamicTerm?: string;
    /** Friday's Surah Al-Kahf queue (verses 2-10) — advances for free, bypassing
     *  the mood-refresh gate, until exhausted; then falls through to normal guidance. */
    kahfQueue?: GuidanceExperience[];
    /** Open on the context layer (the reflection) rather than the verse. Set by a widget tap. */
    startLayer?: 'context';
    /** A reading for this time of day, not a check-in: no mood is saved. */
    reading?: true;
  };
  PathDetail: {
    pathId: string;
    /** Open today's day straight away, once. Set by a widget tap. */
    openToday?: boolean;
  };
  PathStep: {
    path: SpiritualPath;
    step: PathStep;
    userProgress: UserPathProgress;
    guidanceExperience: GuidanceExperience;
  };
  /** One topic's three duas, open on `duaId` or the first. Ids only, never what someone typed. */
  Dua: { topicId: string; duaId?: string };
  MyDuas: undefined;
  DailyReminders: undefined;
  LockscreenVerses: undefined;
  MoodHistory: undefined;
  MoodSelection: undefined;
  /** `readingFailed`: a reminder's reading could not open, so say why they are here. */
  PrayerTimes: { readingFailed?: true } | undefined;
  /** A spiritual reminder's tap; `verseRef` when it showed a verse. */
  Reading: { verseRef?: string } | undefined;
  QuranLibrary: { surahNumber?: number } | undefined;
  SurahReader: { surahNumber: number; surahName: string; surahArabic: string; verseCount: number };
  Settings: undefined;
  PrayerCalculation: undefined;
  Support: undefined;
  /** `sakina://widget/<target>`: resolves the Home Screen widget's tap, then replaces itself. */
  WidgetLink: { target: string };
};

export type MainTabParamList = {
  Home: undefined;
  Journeys: undefined;
  Streak: undefined;
  Journal: undefined;
  Library: { tab?: 'duas' } | undefined;
};
