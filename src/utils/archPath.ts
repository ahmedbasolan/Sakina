const TIP_RATIO = 0.36;
const MAX_TIP = 64;
/** Keeps the outline inside its box. */
export const ARCH_INSET = 1;

/** Height of the pointed part. It follows the width, so tall arches keep their shape. */
export function archTip(width: number): number {
  return Math.min(width * TIP_RATIO, MAX_TIP);
}

/** Home's taller, curved arch was drawn at this width; wider screens stop growing it here. */
const MIHRAB_WIDTH = 342;
const WIDEST_CURVE = 480;
const curveScale = (width: number) => Math.min(width, WIDEST_CURVE) / MIHRAB_WIDTH;

/** Room above the words in a mihrab: they start below its narrow point. */
export function mihrabTop(width: number): number {
  return 96 * curveScale(width);
}

/** The prayer-niche outline around Home's verse, filling `width` by `height`. */
export function mihrabPath(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '';
  const across = width / MIHRAB_WIDTH;
  const down = curveScale(width);
  const at = (x: number, y: number) => `${(x * across).toFixed(2)} ${(y * down).toFixed(2)}`;
  const base = (height - ARCH_INSET).toFixed(2);
  return (
    `M${at(1, 0).split(' ')[0]} ${base}L${at(1, 150)}` +
    `C${at(1, 92)} ${at(58, 62)} ${at(110, 45)}C${at(146, 33)} ${at(160, 18)} ${at(171, 1)}` +
    `C${at(182, 18)} ${at(196, 33)} ${at(232, 45)}C${at(284, 62)} ${at(341, 92)} ${at(341, 150)}` +
    `V${base}Z`
  );
}

/** A pointed arch filling `width` by `height`. */
export function archPath(width: number, height: number): string {
  if (width <= 0 || height <= 0) return '';
  const tip = archTip(width);
  const n = (value: number) => Number(value.toFixed(2));
  const left = ARCH_INSET;
  const right = width - ARCH_INSET;
  const base = height - ARCH_INSET;
  const middle = width / 2;
  const low = (tip * 20) / 36;
  const high = (tip * 16) / 36;
  return (
    `M${left} ${n(base)}V${n(tip)}` +
    `C${left} ${n(low)} ${n(width * 0.32)} ${n(high)} ${n(middle)} ${ARCH_INSET}` +
    `C${n(width * 0.68)} ${n(high)} ${n(right)} ${n(low)} ${n(right)} ${n(tip)}` +
    `V${n(base)}Z`
  );
}
