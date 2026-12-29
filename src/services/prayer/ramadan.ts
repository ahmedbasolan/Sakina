// [1 Ramadan, 1 Shawwal) in the Umm al-Qura calendar, 1448-1455 AH.
// Fetched from api.aladhan.com/v1/hToG on 2026-12-29. Shipped so it works offline.
const RAMADAN: [start: string, endExclusive: string][] = [
  ['2027-02-08', '2027-03-09'],
  ['2028-01-28', '2028-02-26'],
  ['2029-01-16', '2029-02-14'],
  ['2030-01-05', '2030-02-04'],
  ['2030-12-26', '2031-01-24'],
  ['2031-12-15', '2032-01-14'],
  ['2032-12-04', '2033-01-02'],
  ['2033-11-23', '2033-12-23'],
];

export function isRamadan(day: { y: number; m: number; d: number }): boolean {
  const iso = `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`;
  return RAMADAN.some(([start, end]) => iso >= start && iso < end);
}
