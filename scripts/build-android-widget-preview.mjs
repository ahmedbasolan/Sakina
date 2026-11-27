// Draws the Android widget picker's preview image (assets/widget/preview.png):
// the check-in state on the Celestial Night square, with the mandala and the
// gold hairline, at 3x for crisp display. Re-run if the widget's look changes:
//   node scripts/build-android-widget-preview.mjs
//
// The picker only needs a recognisable picture; text is drawn with whatever
// serif the machine has (Georgia on Windows/macOS), not the widget's bundled
// Noto Serif. The mandala geometry is the same as src/widget-android/mandala.ts.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets/widget/preview.png');
const S = 170; // dp
const SCALE = 3;
const GOLD = '#D4AF37';

function lattice(cx, cy, diameter, opacity, rotation) {
  const r = (diameter / 2) * 0.96;
  const web = (step) => {
    const parts = [];
    for (let i = 0; i < 12; i++) {
      const a1 = (i * Math.PI * 2) / 12 - Math.PI / 2;
      const a2 = ((i + step) * Math.PI * 2) / 12 - Math.PI / 2;
      const p = (a) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
      parts.push(`M ${p(a1)} L ${p(a2)}`);
    }
    return parts.join(' ');
  };
  const rings = [1, 0.5, 0.18].map((k) => `<circle cx="${cx}" cy="${cy}" r="${(r * k).toFixed(2)}"/>`).join('');
  return `<g transform="rotate(${rotation} ${cx} ${cy})" stroke="${GOLD}" stroke-opacity="${opacity}" stroke-width="0.6" fill="none"><path d="${web(3)}"/><path d="${web(4)}"/>${rings}</g>`;
}

const cx = S - (170 / 2 - 62);
const cy = 170 / 2 - 62;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S * SCALE}" height="${S * SCALE}" viewBox="0 0 ${S} ${S}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07111E"/><stop offset="1" stop-color="#0F1F30"/></linearGradient>
    <linearGradient id="hair" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${GOLD}" stop-opacity="0"/><stop offset="0.5" stop-color="${GOLD}"/><stop offset="1" stop-color="${GOLD}" stop-opacity="0"/></linearGradient>
    <clipPath id="clip"><rect width="${S}" height="${S}" rx="24"/></clipPath>
  </defs>
  <g clip-path="url(#clip)">
    <rect width="${S}" height="${S}" fill="url(#bg)"/>
    ${lattice(cx, cy, 170, 0.35 * 0.32, 0)}
    ${lattice(cx, cy, (170 * 220) / 300, 0.25 * 0.32, 15)}
    <rect x="26" y="0" width="${S - 52}" height="1" fill="url(#hair)"/>
    <text x="14" y="112" font-family="Georgia, 'Noto Serif', serif" font-size="19" fill="#F5EDE3">How is your</text>
    <text x="14" y="135" font-family="Georgia, 'Noto Serif', serif" font-size="19" fill="#F5EDE3">heart today?</text>
    <text x="14" y="155" font-family="Georgia, 'Noto Serif', serif" font-style="italic" font-size="11.5" fill="#F5EDE3" fill-opacity="0.7">A verse for how you feel.</text>
  </g>
</svg>`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
await sharp(Buffer.from(svg)).png().toFile(OUT);
const meta = await sharp(OUT).metadata();
console.log(`wrote ${path.relative(ROOT, OUT)} ${meta.width}x${meta.height}`);
