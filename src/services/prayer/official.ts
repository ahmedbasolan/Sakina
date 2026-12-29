/**
 * Formulas fitted to the timetables three ministries publish (they publish
 * tables, not formulas): UAE (awqaf.gov.ae), Oman (mara.gov.om) and Morocco
 * (habous.gov.ma).
 *
 * Copied from github.com/ahmedabdelhadyit-bit/official-prayer-methods.
 *
 * MIT License
 *
 * Copyright (c) 2026 My Salat Time (https://mysalattime.com)
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  Rounding,
} from 'adhan';

import { AsrMadhab, PrayerName } from '../../types';

export type OfficialMethodId = 'uae' | 'oman' | 'morocco';

type Rnd = 'up' | 'near' | 'down';
interface Model {
  fajr: number;
  isha: number;
  /** Sunrise and Maghrib with the sun `base + perSqrtM * sqrt(elevation)` degrees below the horizon. */
  horizon?: { sunrise: number; maghrib: number; perSqrtM: number; defaultElev: number };
  /** Asr from the sun's declination at transit (adhan uses the one at 0h UT). */
  asrNoonDecl?: boolean;
  rules: Record<PrayerName, [margin: number, round: Rnd]>;
}

const MODELS: Record<OfficialMethodId, Model> = {
  oman: {
    fajr: 18,
    isha: 18,
    rules: {
      Fajr: [0, 'up'], Sunrise: [0, 'up'], Dhuhr: [5, 'up'],
      Asr: [5, 'up'], Maghrib: [5, 'up'], Isha: [0, 'up'],
    },
  },
  morocco: {
    fajr: 19,
    isha: 17,
    horizon: { sunrise: 1.4, maghrib: 1.45, perSqrtM: 0.0176, defaultElev: 150 },
    rules: {
      Fajr: [0, 'down'], Sunrise: [0, 'near'], Dhuhr: [5, 'near'],
      Asr: [0, 'up'], Maghrib: [1, 'near'], Isha: [0, 'near'],
    },
  },
  uae: {
    fajr: 18.25,
    isha: 18.05,
    horizon: { sunrise: 1.5, maghrib: 1.34, perSqrtM: 0, defaultElev: 0 },
    asrNoonDecl: true,
    rules: {
      Fajr: [0, 'near'], Sunrise: [0, 'down'], Dhuhr: [2, 'up'],
      Asr: [0, 'up'], Maghrib: [0, 'up'], Isha: [0, 'near'],
    },
  },
};

export const isOfficialMethod = (id: string): id is OfficialMethodId => id in MODELS;

/** Sun's declination in degrees at an instant (Meeus, low-precision series). */
function sunDeclination(at: Date): number {
  const n = at.getTime() / 86_400_000 + 2440587.5 - 2451545.0;
  const rad = Math.PI / 180;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * rad;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const eps = (23.439 - 4e-7 * n) * rad;
  return (Math.asin(Math.sin(eps) * Math.sin(lambda)) * 180) / Math.PI;
}

function asrAtNoonDeclination(transit: Date, lat: number, shadow: number): Date {
  const rad = Math.PI / 180;
  const decl = sunDeclination(transit);
  const alt = Math.atan(1 / (shadow + Math.tan(Math.abs(lat - decl) * rad)));
  const cosH =
    (Math.sin(alt) - Math.sin(lat * rad) * Math.sin(decl * rad)) /
    (Math.cos(lat * rad) * Math.cos(decl * rad));
  const hours = (Math.acos(Math.max(-1, Math.min(1, cosH))) * 180) / Math.PI / 15;
  return new Date(transit.getTime() + hours * 3_600_000);
}

function roundMinute(d: Date, how: Rnd): Date {
  const m = d.getTime() / 60_000;
  const r = how === 'up' ? Math.ceil(m - 1e-6) : how === 'down' ? Math.floor(m + 1e-6) : Math.round(m);
  return new Date(r * 60_000);
}

export function officialTimes(
  method: OfficialMethodId,
  input: { day: { y: number; m: number; d: number }; lat: number; lon: number; madhab: AsrMadhab; elevation?: number },
): Record<PrayerName, Date> {
  const model = MODELS[method];
  const { day, lat, lon, madhab, elevation } = input;
  const coordinates = new Coordinates(lat, lon);
  // adhan reads the calendar fields of the Date; noon keeps them stable.
  const date = new Date(day.y, day.m - 1, day.d, 12);
  const run = (fajr: number, isha: number) => {
    const p = CalculationMethod.Other();
    p.fajrAngle = fajr;
    p.ishaAngle = isha;
    p.rounding = Rounding.None;
    p.madhab = madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
    p.highLatitudeRule = HighLatitudeRule.recommended(coordinates);
    p.polarCircleResolution = PolarCircleResolution.AqrabBalad;
    return new PrayerTimes(coordinates, date, p);
  };

  const t = run(model.fajr, model.isha);
  let sunrise = t.sunrise;
  let maghrib = t.maghrib;
  if (model.horizon) {
    // "Sun x degrees below the horizon" is a sunrise before noon and a sunset
    // after it, so a second run with those angles gives the lowered horizon.
    const dip = model.horizon.perSqrtM * Math.sqrt(Math.max(0, elevation ?? model.horizon.defaultElev));
    const edge = run(model.horizon.sunrise + dip, model.horizon.maghrib + dip);
    sunrise = edge.fajr;
    maghrib = edge.isha;
  }
  const asr = model.asrNoonDecl ? asrAtNoonDeclination(t.dhuhr, lat, madhab === 'hanafi' ? 2 : 1) : t.asr;

  const raw: Record<PrayerName, Date> = {
    Fajr: t.fajr, Sunrise: sunrise, Dhuhr: t.dhuhr, Asr: asr, Maghrib: maghrib, Isha: t.isha,
  };
  const out = {} as Record<PrayerName, Date>;
  for (const name of Object.keys(raw) as PrayerName[]) {
    const [margin, round] = model.rules[name];
    out[name] = roundMinute(new Date(raw[name].getTime() + margin * 60_000), round);
  }
  return out;
}
