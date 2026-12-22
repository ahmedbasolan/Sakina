import { corridorArches } from '../journeyCorridor';

it('has one arch per day: done, then today, then ahead', () => {
  expect(corridorArches(7, 5).map((a) => a.state)).toEqual([
    'done', 'done', 'done', 'done', 'done', 'today', 'ahead',
  ]);
  expect(corridorArches(14, 1)).toHaveLength(14);
});

it('has no today arch when every day is done', () => {
  expect(corridorArches(7, 7).every((a) => a.state === 'done')).toBe(true);
});

it('clamps impossible progress', () => {
  expect(corridorArches(7, 9)).toEqual(corridorArches(7, 7));
  expect(corridorArches(7, -1)[0].state).toBe('today');
});

it.each([1, 7, 10, 14, 30])('draws %i days without NaN', (n) => {
  const arches = corridorArches(n, 0);
  expect(arches).toHaveLength(n);
  arches.forEach((a) => {
    expect(a.d).not.toContain('NaN');
    expect(a.depth).toBeGreaterThanOrEqual(0);
    expect(a.depth).toBeLessThanOrEqual(1);
  });
});
