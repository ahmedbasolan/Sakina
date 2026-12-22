/**
 * Geometry for the journey corridor: nested arches, one per day, narrowing
 * towards a light. Pure, so the drawing can be tested without rendering.
 */
export type ArchState = 'done' | 'today' | 'ahead';

export interface Arch {
  d: string;
  state: ArchState;
  /** 0 for the nearest arch, 1 for the furthest. */
  depth: number;
}

export const CORRIDOR = { width: 342, height: 250 };

const CENTRE_X = CORRIDOR.width / 2;
const HORIZON_Y = 158;
const NEAR_WIDTH = 318;
const ABOVE = 146;
const BELOW = 92;
const LIGHT_SIZE = 0.74; // the light, relative to the last arch

/** Each arch relative to the one before; longer journeys narrow more slowly. */
const ratio = (total: number) => (total <= 7 ? 0.76 : 0.872);

function archPath(q: number): string {
  const w = NEAR_WIDTH * q;
  const h = (ABOVE + BELOW) * q;
  const left = CENTRE_X - w / 2;
  const top = HORIZON_Y - ABOVE * q;
  const x = (u: number) => (left + w * u).toFixed(1);
  const y = (v: number) => (top + h * v).toFixed(1);
  return (
    `M${x(0)} ${y(1)}V${y(0.5)}` +
    `C${x(0)} ${y(0.24)} ${x(0.3)} ${y(0.16)} ${x(0.5)} ${y(0)}` +
    `C${x(0.7)} ${y(0.16)} ${x(1)} ${y(0.24)} ${x(1)} ${y(0.5)}V${y(1)}Z`
  );
}

export function clampDone(total: number, done: number): number {
  return Math.min(Math.max(done, 0), total);
}

export function corridorArches(total: number, done: number): Arch[] {
  const finished = clampDone(total, done);
  const k = ratio(total);
  return Array.from({ length: total }, (_, i) => ({
    d: archPath(k ** i),
    state: i < finished ? 'done' : i === finished ? 'today' : 'ahead',
    depth: i / Math.max(total - 1, 1),
  }));
}

/** The light at the end, inside the last arch. */
export function corridorLight(total: number): string {
  return archPath(ratio(total) ** (total - 1) * LIGHT_SIZE);
}
