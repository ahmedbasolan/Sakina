import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
} from 'adhan';

import { Adjustments, AsrMadhab, MethodId, PrayerName } from '../../types';
import { isOfficialMethod, officialTimes, OfficialMethodId } from './official';
import { isRamadan } from './ramadan';

export interface PrayerDayInput {
  /** Calendar date at the location; `m` is 1-12. */
  day: { y: number; m: number; d: number };
  lat: number;
  lon: number;
  method: MethodId;
  madhab: AsrMadhab;
  adjustments?: Adjustments;
  /**
   * Metres above sea level, used only by Morocco's formula. The app leaves it
   * out so that GPS and a picked city agree; the official-table tests pass it.
   */
  elevation?: number;
}

function angles(fajr: number, isha: number, maghribMinutes = 0): () => CalculationParameters {
  return () => {
    const p = CalculationMethod.Other();
    p.fajrAngle = fajr;
    p.ishaAngle = isha;
    p.methodAdjustments.maghrib = maghribMinutes;
    return p;
  };
}

const PARAMETERS: Record<Exclude<MethodId, OfficialMethodId>, () => CalculationParameters> = {
  jordan: angles(18, 18, 5),
  tunisia: angles(18, 18),
  algeria: angles(18, 17),
  france: angles(12, 12),
  russia: angles(16, 15),
  mwl: CalculationMethod.MuslimWorldLeague,
  umm_al_qura: CalculationMethod.UmmAlQura,
  gulf: CalculationMethod.Dubai,
  kuwait: CalculationMethod.Kuwait,
  qatar: CalculationMethod.Qatar,
  egypt: CalculationMethod.Egyptian,
  karachi: CalculationMethod.Karachi,
  turkey: CalculationMethod.Turkey,
  singapore: CalculationMethod.Singapore,
  isna: CalculationMethod.NorthAmerica,
};

function adhanTimes(
  method: Exclude<MethodId, OfficialMethodId>,
  { day, lat, lon, madhab }: PrayerDayInput,
): Record<PrayerName, Date> {
  const coordinates = new Coordinates(lat, lon);
  const params = PARAMETERS[method]();
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  // Without this, midnight sun and polar night give Invalid Date.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  // adhan reads the calendar fields of the Date; noon keeps them stable.
  const t = new PrayerTimes(coordinates, new Date(day.y, day.m - 1, day.d, 12), params);
  return {
    Fajr: t.fajr, Sunrise: t.sunrise, Dhuhr: t.dhuhr, Asr: t.asr, Maghrib: t.maghrib, Isha: t.isha,
  };
}

export function computePrayerDay(input: PrayerDayInput): Record<PrayerName, Date> {
  const { day, method, adjustments } = input;
  const t = isOfficialMethod(method) ? officialTimes(method, input) : adhanTimes(method, input);

  // Saudi Arabia moves Isha from 90 to 120 minutes after Maghrib in Ramadan.
  const ishaExtra = method === 'umm_al_qura' && isRamadan(day) ? 30 : 0;

  const at = (name: PrayerName, time: Date) =>
    new Date(time.getTime() + (adjustments?.[name] ?? 0) * 60_000);

  return {
    Fajr: at('Fajr', t.Fajr),
    Sunrise: at('Sunrise', t.Sunrise),
    Dhuhr: at('Dhuhr', t.Dhuhr),
    Asr: at('Asr', t.Asr),
    Maghrib: at('Maghrib', t.Maghrib),
    Isha: at('Isha', new Date(t.Isha.getTime() + ishaExtra * 60_000)),
  };
}
