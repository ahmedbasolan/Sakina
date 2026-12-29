// Adds lat, lon and timeZone to every entry of src/data/cityData.ts from
// GeoNames (CC BY 4.0, credited in Sources & Attribution).
//
//   node scripts/build-city-coords.mjs path/to/cities15000.txt
//
// Matches on name or alternate name within the country and takes the most
// populous place. Writes nothing if any city is unmatched or ambiguous.
import { readFileSync, writeFileSync } from 'node:fs';

const ISO = {
  Afghanistan: 'AF', Albania: 'AL', Algeria: 'DZ', Argentina: 'AR', Australia: 'AU', Austria: 'AT',
  Azerbaijan: 'AZ', Bahrain: 'BH', Bangladesh: 'BD', Belgium: 'BE', 'Bosnia and Herzegovina': 'BA',
  Brazil: 'BR', Brunei: 'BN', 'Burkina Faso': 'BF', Canada: 'CA', China: 'CN', Colombia: 'CO',
  Denmark: 'DK', Egypt: 'EG', Ethiopia: 'ET', Finland: 'FI', France: 'FR', Gambia: 'GM', Germany: 'DE',
  Ghana: 'GH', Greece: 'GR', Guinea: 'GN', Guyana: 'GY', India: 'IN', Indonesia: 'ID', Iran: 'IR',
  Iraq: 'IQ', Italy: 'IT', 'Ivory Coast': 'CI', Japan: 'JP', Jordan: 'JO', Kazakhstan: 'KZ', Kenya: 'KE',
  Kosovo: 'XK', Kuwait: 'KW', Kyrgyzstan: 'KG', Lebanon: 'LB', Libya: 'LY', Malaysia: 'MY',
  Maldives: 'MV', Mali: 'ML', Mauritania: 'MR', Morocco: 'MA', Netherlands: 'NL', 'New Zealand': 'NZ',
  Niger: 'NE', Nigeria: 'NG', 'North Macedonia': 'MK', Norway: 'NO', Oman: 'OM', Pakistan: 'PK',
  Philippines: 'PH', Portugal: 'PT', Qatar: 'QA', Russia: 'RU', 'Saudi Arabia': 'SA', Senegal: 'SN',
  'Sierra Leone': 'SL', Singapore: 'SG', Somalia: 'SO', 'South Korea': 'KR', Spain: 'ES',
  'Sri Lanka': 'LK', Sudan: 'SD', Sweden: 'SE', Switzerland: 'CH', Syria: 'SY', Tajikistan: 'TJ',
  Tanzania: 'TZ', Thailand: 'TH', 'Trinidad and Tobago': 'TT', Tunisia: 'TN', Turkey: 'TR',
  Turkmenistan: 'TM', UAE: 'AE', USA: 'US', Uganda: 'UG', 'United Kingdom': 'GB', Uzbekistan: 'UZ',
  Yemen: 'YE',
};

// 'City|Country' -> GeoNames id, for names the automatic match gets wrong.
const OVERRIDES = {
  'Hodeidah|Yemen': 79415, // listed as Al Hudaydah
};

const fold = (s) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

const source = process.argv[2];
if (!source) throw new Error('usage: node scripts/build-city-coords.mjs cities15000.txt');

const byName = new Map();
const byId = new Map();
for (const line of readFileSync(source, 'utf8').split('\n')) {
  const f = line.split('\t');
  if (f.length < 19) continue;
  const place = {
    id: f[0], name: f[1], lat: Number(f[4]), lon: Number(f[5]), code: f[7],
    country: f[8], population: Number(f[14]), timeZone: f[17],
  };
  byId.set(place.id, place);
  // PPLX is a section of a town, never the town itself.
  if (place.code === 'PPLX') continue;
  const primary = new Set([fold(f[1]), fold(f[2])]);
  const names = new Set([...primary, ...f[3].split(',').map(fold)]);
  for (const n of names) {
    if (!n) continue;
    const key = `${place.country}|${n}`;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push({ ...place, primary: primary.has(n) });
  }
}

const file = 'src/data/cityData.ts';
let text = readFileSync(file, 'utf8');
const problems = [];
const report = [];
text = text.replace(
  /\{ city: '((?:[^'\\]|\\.)*)', country: '([^']*)'[^}]*\}/g,
  (_, quoted, country) => {
    const city = quoted.replace(/\\(.)/g, '$1');
    const id = OVERRIDES[`${city}|${country}`];
    let place;
    if (id) {
      place = byId.get(String(id));
      if (!place) problems.push(`override id not found: ${city}, ${country}`);
    } else {
      const all = byName.get(`${ISO[country]}|${fold(city)}`) ?? [];
      // A place really called this beats one that only lists it as another name.
      const named = all.filter((p) => p.primary);
      const found = (named.length ? named : all).sort((a, b) => b.population - a.population);
      place = found[0];
      if (!place) problems.push(`unmatched: ${city}, ${country}`);
      else if (found[1] && found[1].population > place.population / 2) {
        problems.push(
          `ambiguous: ${city}, ${country}: ` +
            found.slice(0, 3).map((p) => `${p.id} ${p.name} ${p.population} (${p.lat},${p.lon})`).join(' | '),
        );
      }
    }
    if (!place) return _;
    report.push([city, country, place.name, place.population, place.lat, place.lon, place.timeZone, named_(place, city)].join('\t'));
    return `{ city: '${quoted}', country: '${country}', lat: ${place.lat}, lon: ${place.lon}, timeZone: '${place.timeZone}' }`;
  },
);
function named_(place, city) {
  return fold(place.name) === fold(city) ? '' : 'RENAMED';
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`${problems.length} problem(s); nothing written.`);
  process.exit(1);
}
if (!text.includes('timeZone: string;')) {
  text = text.replace(
    /( {2}country: string;\r?\n)\}/,
    (_, line) => `${line}  lat: number;\n  lon: number;\n  /** IANA name, e.g. Asia/Dubai. */\n  timeZone: string;\n}`,
  );
  text += `
const norm = (s: string) => s.trim().replace(/\\s+/g, ' ').toLowerCase();

/** The listed city a saved location names, whatever its casing. */
export function findCity(city: string, country: string): City | undefined {
  const c = norm(city);
  const k = norm(country);
  return CITIES.find((x) => norm(x.city) === c && norm(x.country) === k);
}
`;
}
writeFileSync(file, text.replace(/\r?\n/g, '\r\n'));
console.log(report.join('\n'));
