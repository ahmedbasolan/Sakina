import { Colors } from '../theme/DesignSystem';

const NIGHT = Colors.background.primary;

/** `share` of `color`, the rest `ground`. Both are six-digit hex. */
function mix(color: string, ground: string, share: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(i, i + 2), 16);
  return `#${[1, 3, 5]
    .map((i) => Math.round(channel(color, i) * share + channel(ground, i) * (1 - share)))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

/** Every tone a journey is drawn in, mixed from its one colour in `pathVisuals`. */
export function journeyTones(color: string) {
  return {
    accent: color,
    litTop: mix(color, NIGHT, 0.52),
    litBottom: mix(color, NIGHT, 0.28),
    ahead: mix(color, NIGHT, 0.09),
    box: mix(color, NIGHT, 0.17),
    boxEnd: mix(color, NIGHT, 0.07),
    border: mix(color, NIGHT, 0.42),
    /** Text on `accent`. */
    ink: NIGHT,
  };
}
