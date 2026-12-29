import { MethodId } from '../../types';

// Keyed by lower-cased country name and the ISO-2 codes reverse geocoding returns.
const METHOD_BY_COUNTRY: Record<string, MethodId> = {
  uae: 'uae', 'united arab emirates': 'uae', ae: 'uae',
  oman: 'oman', om: 'oman',
  morocco: 'morocco', ma: 'morocco',
  jordan: 'jordan', jo: 'jordan',
  tunisia: 'tunisia', tn: 'tunisia',
  algeria: 'algeria', dz: 'algeria',
  france: 'france', fr: 'france',
  russia: 'russia', ru: 'russia',
  'saudi arabia': 'umm_al_qura', ksa: 'umm_al_qura', sa: 'umm_al_qura',
  bahrain: 'gulf', bh: 'gulf', yemen: 'gulf', ye: 'gulf',
  kuwait: 'kuwait', kw: 'kuwait',
  qatar: 'qatar', qa: 'qatar',
  egypt: 'egypt', eg: 'egypt',
  pakistan: 'karachi', pk: 'karachi', india: 'karachi', in: 'karachi',
  bangladesh: 'karachi', bd: 'karachi', afghanistan: 'karachi', af: 'karachi',
  turkey: 'turkey', 'türkiye': 'turkey', tr: 'turkey',
  singapore: 'singapore', sg: 'singapore',
  malaysia: 'singapore', my: 'singapore',
  indonesia: 'singapore', id: 'singapore',
  usa: 'isna', us: 'isna', 'united states': 'isna', canada: 'isna', ca: 'isna',
};

export function methodForCountry(country: string): MethodId {
  return METHOD_BY_COUNTRY[country.trim().toLowerCase()] ?? 'mwl';
}

const LABELS: Record<MethodId, string> = {
  uae: 'UAE Awqaf',
  oman: 'Oman Awqaf',
  morocco: 'Morocco Habous',
  jordan: 'Jordan Awqaf',
  tunisia: 'Tunisia',
  algeria: 'Algeria',
  france: 'UOIF (France)',
  russia: 'Russia (Spiritual Administration)',
  mwl: 'Muslim World League',
  umm_al_qura: 'Umm al-Qura, Makkah',
  gulf: 'Gulf Region',
  kuwait: 'Kuwait',
  qatar: 'Qatar',
  egypt: 'Egyptian General Authority',
  karachi: 'Karachi',
  turkey: 'Diyanet (Turkey)',
  singapore: 'Singapore',
  isna: 'ISNA',
};

export const METHOD_IDS = Object.keys(LABELS) as MethodId[];

export function methodLabel(id: MethodId, country?: string): string {
  if (id === 'singapore' && country) {
    const c = country.trim().toLowerCase();
    if (c === 'malaysia' || c === 'my') return 'JAKIM (Malaysia)';
    if (c === 'indonesia' || c === 'id') return 'KEMENAG (Indonesia)';
  }
  return LABELS[id];
}
