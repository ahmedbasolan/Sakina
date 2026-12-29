import { NEEDS } from '../../data/duaData';
import { NeedArch, NeedGlass } from '../../theme/DesignSystem';
import { archPath, archTip } from '../archPath';

/** The height where the curve ends and the straight sides begin. */
const shoulder = (d: string) => Number(/V([\d.]+)/.exec(d)?.[1]);

describe('archPath', () => {
  it('sizes the tip from the width, so a tall arch is not stretched', () => {
    expect(shoulder(archPath(100, 99))).toBeCloseTo(36);
    expect(shoulder(archPath(100, 900))).toBeCloseTo(36);
    expect(shoulder(archPath(300, 900))).toBeCloseTo(64);
    expect(archTip(100)).toBeCloseTo(36);
    expect(archTip(300)).toBe(64);
  });

  it('draws nothing before it has been measured', () => {
    expect(archPath(0, 0)).toBe('');
    expect(archPath(0, 100)).toBe('');
  });
});

describe('NeedGlass', () => {
  it('has the approved colour for each need and no other', () => {
    expect(NeedGlass).toEqual({
      provision: '#11563F',
      direction: '#0D525F',
      marriage: '#6A2F48',
      family: '#6B3D22',
      forgiveness: '#264E7E',
      ease: '#4A3880',
      strength: '#474F22',
      protection: '#2B3A7C',
      gratitude: '#654A12',
    });
    expect(Object.keys(NeedGlass).sort()).toEqual(NEEDS.map((n) => n.id).sort());
    expect(NeedArch).toEqual({ frame: '#A88A35', line: '#C9D2DA' });
  });
});
