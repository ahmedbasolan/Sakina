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
import { isRamadan } from './ramadan';

export interface PrayerDayInput {
  /** Calendar date at the location; `m` is 1-12. */
  day: { y: number; m: number; d: number };
  lat: number;
  lon: number;
  method: MethodId;
  madhab: AsrMadhab;
  adjustments?: Adjustments;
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

const PARAMETERS: Record<MethodId, () => CalculationParameters> = {
  uae: CalculationMethod.Dubai,
  oman: CalculationMethod.Dubai,
  morocco: CalculationMethod.MuslimWorldLeague,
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

export function computePrayerDay(input: PrayerDayInput): Record<PrayerName, Date> {
  const { day, lat, lon, method, madhab, adjustments } = input;
  const coordinates = new Coordinates(lat, lon);
  const params = PARAMETERS[method]();
  params.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
  // Without this, midnight sun and polar night give Invalid Date.
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  // adhan reads the calendar fields of the Date; noon keeps them stable.
  const t = new PrayerTimes(coordinates, new Date(day.y, day.m - 1, day.d, 12), params);

  // Saudi Arabia moves Isha from 90 to 120 minutes after Maghrib in Ramadan.
  const ishaExtra = method === 'umm_al_qura' && isRamadan(day) ? 30 : 0;

  const at = (name: PrayerName, time: Date) =>
    new Date(time.getTime() + (adjustments?.[name] ?? 0) * 60_000);

  return {
    Fajr: at('Fajr', t.fajr),
    Sunrise: at('Sunrise', t.sunrise),
    Dhuhr: at('Dhuhr', t.dhuhr),
    Asr: at('Asr', t.asr),
    Maghrib: at('Maghrib', t.maghrib),
    Isha: at('Isha', new Date(t.isha.getTime() + ishaExtra * 60_000)),
  };
}
