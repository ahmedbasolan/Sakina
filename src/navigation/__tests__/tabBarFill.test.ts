/** Android has no blur behind the bottom bar, so its two fills alone must hide
 *  the text scrolling under it. Reads the source, because the bar is not
 *  exported. Does not catch: a third layer, or how it looks on iOS. */
import fs from 'fs';
import path from 'path';

it('lets almost nothing show through the bottom bar on Android', () => {
  const src = fs.readFileSync(path.join(__dirname, '../MainNavigator.tsx'), 'utf8');
  const alpha = (re: RegExp) => Number(re.exec(src)?.[1]);
  const pill = alpha(/pill: \{[\s\S]*?backgroundColor: 'rgba\([^)]*, ([\d.]+)\)'/);
  const fill = alpha(/androidFill="rgba\([^)]*, ([\d.]+)\)"/);
  expect((1 - pill) * (1 - fill)).toBeLessThan(0.05);
});
