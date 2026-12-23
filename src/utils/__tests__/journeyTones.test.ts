import { getPathVisual } from '../../constants/pathVisuals';
import { STATIC_SPIRITUAL_PATHS } from '../../data/staticPaths';
import { Colors } from '../../theme/DesignSystem';
import { journeyTones } from '../journeyTones';

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

it('keeps the journey colour itself as the accent', () => {
  expect(journeyTones('#F87171').accent).toBe('#F87171');
});

it('mixes every tone from that colour, so red and green share none', () => {
  const { ink: _a, ...red } = journeyTones('#F87171');
  const { ink: _b, ...green } = journeyTones('#10B981');
  Object.keys(red).forEach((k) => {
    expect(red[k as keyof typeof red]).toMatch(/^#[0-9A-F]{6}$/i);
    expect(red[k as keyof typeof red]).not.toBe(green[k as keyof typeof green]);
  });
});

it.each(STATIC_SPIRITUAL_PATHS.map((p) => [p.id]))('%s is readable', (id) => {
  const { accent, ink, box, boxEnd } = journeyTones(getPathVisual(id).color);
  expect(contrast(ink, accent)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(accent, Colors.background.secondary)).toBeGreaterThanOrEqual(4.5);
  [box, boxEnd].forEach((b) =>
    expect(contrast(Colors.text.primary, b)).toBeGreaterThanOrEqual(4.5),
  );
});
