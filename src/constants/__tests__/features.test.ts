import fs from 'fs';
import path from 'path';
import { duasEnabled } from '../features';

const root = path.join(__dirname, '../../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

describe('duasEnabled', () => {
  it('hides duas in a store build', () => {
    expect(duasEnabled(false, undefined)).toBe(false);
    expect(duasEnabled(false, '')).toBe(false);
  });

  it('shows them in development and in the preview build', () => {
    expect(duasEnabled(true, undefined)).toBe(true);
    expect(duasEnabled(false, 'preview')).toBe(true);
  });

  it('is switched on for the preview build only', () => {
    const { build } = JSON.parse(read('eas.json'));
    const on = Object.keys(build).filter((name) => build[name].env?.EXPO_PUBLIC_DUAS);
    expect(on).toEqual(['preview']);
    expect(build.preview.env.EXPO_PUBLIC_DUAS).toBe('preview');
  });
});

describe('PostHog', () => {
  // Touch recording would send the words on whatever was tapped, which on the
  // dua screens is what someone is asking Allah for.
  it('does not record touches', () => {
    const app = read('App.tsx');
    expect(app).toMatch(/<PostHogProvider[^>]*autocapture=\{\{/);
    expect(app).not.toMatch(/captureTouches:\s*true/);
    expect(app).not.toMatch(/autocapture(=\{true\}|\s*\/?>|:\s*true)/);
  });
});
