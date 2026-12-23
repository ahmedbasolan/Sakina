/**
 * Repairs the marks and spaces in quran.com's tafsir text. Never a word: the
 * commentary is a scholar's, and only its typesetting is ours to touch.
 */
export function tidyTafsir(text: string): string {
  return (
    text
      .replace(/`/g, "'")
      // "(the Cure).It is" → "(the Cure). It is". A capital must follow, so
      // "3.5", "33:1" and "e.g." stay whole.
      .replace(/([\p{Ll}ﷺ)\]][.!?;:])(?=\p{Lu})/gu, '$1 ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Readable text from a tafsir entry's HTML. */
export function tafsirText(html: string): string {
  const text = html
    // The source puts nothing between paragraphs; without a space their words join.
    .replace(/<\/(?:p|h\d|div|li)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, c) => String.fromCharCode(Number(c)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&amp;/g, '&');
  return tidyTafsir(text);
}
