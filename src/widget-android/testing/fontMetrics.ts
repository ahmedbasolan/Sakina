/**
 * Test helper: what Android really draws for one line of a bundled font, read
 * from the TTF itself. A TextView keeps the font's own line (head.yMax to
 * head.yMin, font padding on) and setLineHeight cannot shrink a single line, so
 * the planner's numbers are held to the file, not to a guess.
 */
import * as fs from 'fs';
import * as path from 'path';

/* global __dirname */
const DIR = path.resolve(__dirname, '../../../assets/widget/fonts');

interface Metrics { line: number; width: (text: string) => number }
const cache = new Map<string, Metrics>();

/** Line height and text width of a bundled font, in em. */
export function fontMetrics(font: string): Metrics {
  const known = cache.get(font);
  if (known) return known;
  const b = fs.readFileSync(path.join(DIR, `${font}.ttf`));
  const table: Record<string, number> = {};
  for (let i = 0; i < b.readUInt16BE(4); i++) table[b.toString('ascii', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
  const em = b.readUInt16BE(table.head + 18);
  const lastWide = b.readUInt16BE(table.hhea + 34) - 1;
  let map = 0;
  for (let i = 0; i < b.readUInt16BE(table.cmap + 2); i++) {
    const at = table.cmap + b.readUInt32BE(table.cmap + 8 + i * 8);
    if (b.readUInt16BE(at) === 4) map = at;
  }
  if (!map) throw new Error(`${font}: no format 4 character map`);
  const seg = b.readUInt16BE(map + 6);
  const glyph = (code: number): number => {
    for (let i = 0; i < seg; i += 2) {
      if (code > b.readUInt16BE(map + 14 + i)) continue;
      const start = b.readUInt16BE(map + 16 + seg + i);
      if (code < start) return 0;
      const delta = b.readUInt16BE(map + 16 + seg * 2 + i);
      const rangeAt = map + 16 + seg * 3 + i;
      const range = b.readUInt16BE(rangeAt);
      return ((range ? b.readUInt16BE(rangeAt + range + (code - start) * 2) : code) + delta) & 0xffff;
    }
    return 0;
  };
  const metrics: Metrics = {
    line: (b.readInt16BE(table.head + 42) - b.readInt16BE(table.head + 38)) / em,
    width: (text) => [...text].reduce((sum, c) => sum + b.readUInt16BE(table.hmtx + Math.min(glyph(c.charCodeAt(0)), lastWide) * 4), 0) / em,
  };
  cache.set(font, metrics);
  return metrics;
}
