const TIP_RATIO = 0.36;
const MAX_TIP = 64;
/** Keeps the outline inside its box. */
export const ARCH_INSET = 1;

/** Height of the pointed part. It follows the width, so tall arches keep their shape. */
export function archTip(width: number): number {
  return Math.min(width * TIP_RATIO, MAX_TIP);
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
