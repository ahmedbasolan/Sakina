// Draws the Android widget picker's preview image (assets/widget/widget-preview.png):
// the Asr 4x2 of the chosen mockup, docs/superpowers/previews/android-widget/lantern-row.html,
// at 3x (357 x 186 dp -> 1071 x 558) with transparent corners. Needs Chrome (or set CHROME)
// and a network connection for the mockup's Google Fonts.
//
//   node scripts/build-android-widget-preview.mjs
//
// The mockup labels its buttons in Noto Sans; the widget draws them in Noto Serif
// (no static Noto Sans TTF is bundled), so the picker image differs slightly from the placed widget.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'docs/superpowers/previews/android-widget/lantern-row.html');
const OUT = path.join(ROOT, 'assets/widget/widget-preview.png');
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const html = fs.readFileSync(SRC, 'utf8');
// The first widget in the mockup is the Asr 4x2: cut its outer <div role="group"> by counting nested divs.
const start = html.indexOf('<div role="group"');
let depth = 0;
let end = -1;
for (const m of html.slice(start).matchAll(/<div\b|<\/div>/g)) {
  depth += m[0] === '</div>' ? -1 : 1;
  if (depth === 0) {
    end = start + m.index + m[0].length;
    break;
  }
}
if (start < 0 || end < 0) throw new Error('could not find the Asr 4x2 in the mockup');

const page =
  '<!doctype html><html><head><meta charset="utf-8">' +
  '<link href="https://fonts.googleapis.com/css2?family=Noto+Sans:wght@400;500;600;700&family=Noto+Serif:wght@500;600&display=swap" rel="stylesheet">' +
  '<style>html,body{margin:0;background:transparent}#w{width:714px;height:372px;transform:scale(1.5);transform-origin:0 0}</style>' +
  `</head><body><div id="w">${html.slice(start, end)}</div></body></html>`;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakina-preview-'));
const file = path.join(dir, 'preview.html');
fs.writeFileSync(file, page);
execFileSync(CHROME, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000',
  '--force-device-scale-factor=1', '--window-size=1071,558', '--virtual-time-budget=8000',
  `--screenshot=${OUT}`, pathToFileURL(file).href,
], { stdio: 'inherit' });
fs.rmSync(dir, { recursive: true, force: true });
console.log(`wrote ${path.relative(ROOT, OUT)}`);
