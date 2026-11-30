/**
 * The line under the next prayer on the iPhone card (spec: docs/superpowers/
 * specs/2026-11-30-next-prayer-line-design.md). It used to be Apple's progress
 * bar when the previous prayer was known and a separate capsule of our own when
 * it was not: two looks in one spot (Ahmed: "it does not look consistant").
 *
 * Source check only: Swift is not compiled here. It proves the fallback is the
 * same Apple bar, not that it looks right — that is the phone check.
 */
import * as fs from 'fs';
import * as path from 'path';

const swift = fs.readFileSync(path.resolve(__dirname, '../../../../targets/live-activity/SakinaLiveActivity.swift'), 'utf8');
const body = swift.slice(swift.indexOf('struct NextPrayerLine: View'), swift.indexOf('struct LanternButton'));

describe('NextPrayerLine', () => {
  it('the line is always Apple’s bar', () => {
    expect(body.length).toBeGreaterThan(0);
    expect(body).toContain('ProgressView(timerInterval:');
    // 0.0, not 0: the only matching init takes a BinaryFloatingPoint, and an
    // integer literal may not compile (review 2026-11-30; not compiled here).
    expect(body).toContain('ProgressView(value: 0.0)');
    expect(body).not.toContain('Capsule()');
  });
});
