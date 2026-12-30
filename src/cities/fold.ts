/** Letters that Unicode does not split into a plain one and an accent. */
const PLAIN: Record<string, string> = {
  ß: 'ss',
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
  ʻ: '',
  "'": '',
  '’': '',
  '.': '',
  '-': ' ',
};

/**
 * The form in which names are compared: no accents, no capitals, no punctuation.
 *
 * ```ts
 * fold('  São  Paulo '); // 'sao paulo'
 * ```
 */
export const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[ßłøđðþæœıʻ'’.-]/g, (letter) => PLAIN[letter] ?? '')
    .replace(/\s+/g, ' ')
    .trim();
