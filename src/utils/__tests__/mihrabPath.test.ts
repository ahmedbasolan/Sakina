import { mihrabPath, mihrabTop } from '../archPath';

const numbers = (d: string) => (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

it('draws the approved outline at the width it was approved at', () => {
  expect(numbers(mihrabPath(342, 385))).toEqual([
    1, 384, 1, 150, 1, 92, 58, 62, 110, 45, 146, 33, 160, 18, 171, 1,
    182, 18, 196, 33, 232, 45, 284, 62, 341, 92, 341, 150, 384,
  ]);
  expect(mihrabTop(342)).toBe(96);
});

it('fits its width on a small phone and stops growing taller on a tablet', () => {
  expect(Math.max(...numbers(mihrabPath(272, 200)))).toBeLessThanOrEqual(272);
  expect(mihrabTop(900)).toBe(mihrabTop(480));
});

it('draws nothing before it is measured', () => {
  expect(mihrabPath(0, 0)).toBe('');
});
