import { dbQuery } from '../database/connection';
import { UserPreferences, LanguagePreference, MethodChoice, Adjustments, PrayerName } from '../types';
import { METHOD_IDS } from './prayer/methods';

const PRAYERS: PrayerName[] = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const MAX_ADJUSTMENT = 30;

const clampMinutes = (n: number) =>
  Math.max(-MAX_ADJUSTMENT, Math.min(MAX_ADJUSTMENT, Math.round(n)));

function parseMethod(value: unknown): MethodChoice {
  return (METHOD_IDS as string[]).includes(value as string) ? (value as MethodChoice) : 'auto';
}

function parseAdjustments(json: unknown): Adjustments {
  const out: Adjustments = {};
  try {
    const stored = JSON.parse(String(json));
    for (const name of PRAYERS) {
      const n = stored?.[name];
      if (typeof n === 'number' && Number.isFinite(n)) out[name] = clampMinutes(n);
    }
  } catch {
    // Unreadable: no adjustments.
  }
  return out;
}

export class PreferencesService {
  private static instance: PreferencesService;
  private preferences: UserPreferences = {
    primaryLanguage: 'english',
    showTransliteration: true,
    autoPlayAudio: false,
    asrMadhab: 'standard',
    calculationMethod: 'auto',
    prayerAdjustments: {},
  };
  private isLoaded: boolean = false;

  static getInstance(): PreferencesService {
    if (!PreferencesService.instance) {
      PreferencesService.instance = new PreferencesService();
    }
    return PreferencesService.instance;
  }

  private constructor() {}

  async initialize(): Promise<UserPreferences> {
    if (this.isLoaded) return this.preferences;
    // A failed read (database not ready) is tried again next time, so the
    // defaults do not stick for the whole session.
    this.isLoaded = await this.loadPreferences();
    return this.preferences;
  }

  async loadPreferences(): Promise<boolean> {
    try {
      const prefs = await dbQuery(async (db) => {
        return (await db.getFirstAsync(
          `SELECT * FROM user_preferences WHERE id = 'user_preferences'`,
        )) as any;
      });

      if (prefs) {
        this.preferences = {
          primaryLanguage: prefs.primaryLanguage as LanguagePreference,
          showTransliteration: prefs.showTransliteration === 1,
          autoPlayAudio: prefs.autoPlayAudio === 1,
          asrMadhab: prefs.asrMadhab === 'hanafi' ? 'hanafi' : 'standard',
          calculationMethod: parseMethod(prefs.calculationMethod),
          prayerAdjustments: parseAdjustments(prefs.prayerAdjustments),
        };
      } else {
        await this.savePreferences(this.preferences);
      }
      return true;
    } catch (error) {
      console.error('Error loading preferences:', error);
      return false;
    }
  }

  async savePreferences(prefs: UserPreferences): Promise<void> {
    this.preferences = prefs;
    try {
      await dbQuery(async (db) => {
        await db.runAsync(
          `INSERT OR REPLACE INTO user_preferences (id, primaryLanguage, showTransliteration, autoPlayAudio, asrMadhab, calculationMethod, prayerAdjustments)
           VALUES ('user_preferences', ?, ?, ?, ?, ?, ?)`,
          [
            prefs.primaryLanguage,
            prefs.showTransliteration ? 1 : 0,
            prefs.autoPlayAudio ? 1 : 0,
            prefs.asrMadhab,
            prefs.calculationMethod,
            JSON.stringify(prefs.prayerAdjustments),
          ],
        );
      });
    } catch (error) {
      console.error('Error saving preferences:', error);
    }
  }

  getPreferences(): UserPreferences {
    return this.preferences;
  }

  async setPrimaryLanguage(lang: LanguagePreference): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      primaryLanguage: lang,
    });
  }

  async setShowTransliteration(show: boolean): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      showTransliteration: show,
    });
  }

  async setAutoPlayAudio(autoPlay: boolean): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      autoPlayAudio: autoPlay,
    });
  }

  async setAsrMadhab(madhab: UserPreferences['asrMadhab']): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      asrMadhab: madhab,
    });
  }

  async setCalculationMethod(method: MethodChoice): Promise<void> {
    await this.savePreferences({ ...this.preferences, calculationMethod: method });
  }

  async setPrayerAdjustment(name: PrayerName, minutes: number): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      prayerAdjustments: { ...this.preferences.prayerAdjustments, [name]: clampMinutes(minutes) },
    });
  }

  /** Back to automatic with no minute corrections. The Asr school is kept. */
  async resetPrayerCalculation(): Promise<void> {
    await this.savePreferences({
      ...this.preferences,
      calculationMethod: 'auto',
      prayerAdjustments: {},
    });
  }
}
