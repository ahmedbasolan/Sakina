// Draws the next-prayer widget's picker preview (assets/widget/prayer-preview.png):
// the Dhuhr scene of "The minaret's shadow" with "Dhuhr  12:08", at 170 dp x 3
// for crisp display. Re-run if the widget's look changes:
//   node scripts/build-android-prayer-widget-preview.mjs
//
// The scene geometry is copied from src/widget-android/minaret.ts (the source
// of truth; this script is plain Node and cannot import TypeScript). Change
// both together. Text is drawn with whatever serif the machine has (Georgia on
// Windows/macOS), not the widget's bundled Noto Serif: the picker only needs a
// recognisable picture.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/widget/prayer-preview.png');
const S = 170; // dp
const SCALE = 3;
const GOLD = '#D4AF37';
const CREAM = '#F5EDE3';
const INK = '#040810';
const GROUND = '#050a13';
const f = (n) => n.toFixed(1);

// minaret.ts, for a prayer state (Dhuhr) at S x S.
const w = S, h = S;
const k = Math.min(w / 164, h / 180);
const HZ = Math.round(h * 0.733);
const bx = Math.round(w * 0.61);
const u = k;
const mh = 62 * u;
const apex = h * 0.15;
const P0 = [8, HZ], C = [w / 2, 2 * apex - HZ], P2 = [w - 8, HZ];
const at = (t) => [
  (1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * C[0] + t * t * P2[0],
  (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * C[1] + t * t * P2[1],
];
const [sx, sy] = at(0.5);
const y = (d) => f(HZ - d * u);
const x = (d) => f(bx + d * u);
const NOON_SHADOW = 0.25;

const scene = `
  <rect width="${w}" height="${h}" fill="url(#sky)"/>
  <path d="M${P0[0]},${P0[1]} Q${f(C[0])},${f(C[1])} ${P2[0]},${P2[1]}" fill="none" stroke="${CREAM}" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="1 4"/>
  <circle cx="${f(sx)}" cy="${f(sy)}" r="${f(10 * k)}" fill="none" stroke="${GOLD}" stroke-opacity="0.35" stroke-width="0.7"/>
  <circle cx="${f(sx)}" cy="${f(sy)}" r="${f(5.5 * k)}" fill="${GOLD}"/>
  <rect x="0" y="${HZ}" width="${w}" height="${h - HZ}" fill="${GROUND}"/>
  <line x1="0" y1="${HZ}" x2="${w}" y2="${HZ}" stroke="${CREAM}" stroke-opacity="0.12" stroke-width="0.6"/>
  <line x1="${x(0)}" y1="${y(60)}" x2="${x(0)}" y2="${y(66)}" stroke="${INK}" stroke-width="1"/>
  <path d="M${x(-5)} ${HZ} L${x(-5)} ${y(40)} L${x(-8)} ${y(40)} L${x(-8)} ${y(44)} L${x(8)} ${y(44)} L${x(8)} ${y(40)} L${x(5)} ${y(40)} L${x(5)} ${HZ} Z M${x(-3.5)} ${y(44)} L${x(-3.5)} ${y(52)} L${x(3.5)} ${y(52)} L${x(3.5)} ${y(44)} Z M${x(-4)} ${y(52)} Q${x(0)} ${y(62)} ${x(4)} ${y(52)} Z" fill="${INK}"/>
  <path d="M${x(-26)} ${HZ} L${x(-26)} ${y(10)} Q${x(-16)} ${y(24)} ${x(-6)} ${y(10)} L${x(-6)} ${HZ} Z" fill="${INK}"/>
  <line x1="${f(bx)}" y1="${HZ + 3}" x2="${f(bx - NOON_SHADOW * mh)}" y2="${HZ + 3}" stroke="${CREAM}" stroke-opacity="0.3" stroke-width="1.2"/>`;

// The words, as SakinaPrayerWidget lays them out from 140 dp: name 21, time 17,
// one line, and under them the next-prayer bar (30 × 3 dp, the only gold line),
// shown part-filled.
const BAR_Y = S - 14 - 3;
const words = `
  <text x="14" y="${BAR_Y - 7}" font-family="Georgia, 'Noto Serif', serif" font-size="21" fill="${CREAM}">Dhuhr</text>
  <text x="${S - 14}" y="${BAR_Y - 7}" text-anchor="end" font-family="Georgia, 'Noto Serif', serif" font-size="17" fill="${GOLD}">12:08</text>
  <rect x="${S - 14 - 30}" y="${BAR_Y}" width="30" height="3" rx="1.5" fill="${CREAM}" fill-opacity="0.14"/>
  <rect x="${S - 14 - 30}" y="${BAR_Y}" width="17" height="3" rx="1.5" fill="${GOLD}"/>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * SCALE}" height="${S * SCALE}" viewBox="0 0 ${S} ${S}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a76ad"/><stop offset="1" stop-color="#9cc4e2"/></linearGradient>
    <clipPath id="clip"><rect width="${S}" height="${S}" rx="24"/></clipPath>
  </defs>
  <g clip-path="url(#clip)">${scene}${words}
  </g>
</svg>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp(Buffer.from(svg)).png().toFile(OUT);
const meta = await sharp(OUT).metadata();
console.log(`wrote ${path.relative(ROOT, OUT)} ${meta.width}x${meta.height}`);
