import entry from './fixtures/ibn-kathir-1-1.json';
import { tafsirText, tidyTafsir } from '../tidyTafsir';

const words = (s: string) => s.replace(/[\s`']/g, '');

describe('the real entry for 1:1', () => {
  const text = tafsirText(entry.html);

  it('puts the missing spaces back and leaves no stray marks', () => {
    expect(entry.html).toContain('(the Cure).It is');
    expect(text).toContain('(the Cure). It is');
    expect(text).not.toMatch(/`|<|[a-z)][.!?][A-Z]/);
  });

  it('changes no word', () => {
    const served = entry.html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ');
    expect(words(text)).toBe(words(served));
  });
});

it('keeps two paragraphs apart', () => {
  expect(tafsirText('<h1>The Opening</h1><p>Which was revealed</p><p>In Makkah</p>')).toBe(
    'The Opening Which was revealed In Makkah',
  );
});

it('does not split a word that is only partly emphasised', () => {
  expect(tafsirText('<p>Al<strong>lah</strong></p>')).toBe('Allah');
});

it('decodes entities', () => {
  expect(tafsirText('<p>Ibn&nbsp;Kathir &amp; Allah&#8217;s &ldquo;mercy&rdquo;</p>')).toBe(
    'Ibn Kathir & Allah’s "mercy"',
  );
});

it('turns backticks into apostrophes', () => {
  expect(tidyTafsir('Abu Sa`id said, `All praise')).toBe("Abu Sa'id said, 'All praise");
});

it.each(['3.5', '33:1-3', 'e.g. this', 'and so on...', 'the Prophet ﷺ said', 'i.e. mercy', 'A.H.'])(
  'leaves %s alone',
  (text) => {
    expect(tidyTafsir(text)).toBe(text);
  },
);
