/** Letters that Unicode does not split into a plain one and an accent. */
const LETTERS: Record<string, string> = {
  ß: 'ss',
  ł: 'l',
  ø: 'o',
  đ: 'd',
  ð: 'd',
  þ: 'th',
  æ: 'ae',
  œ: 'oe',
  ı: 'i',
};

/** Marks inside names. "Trinidad & Tobago" is also typed with the word. */
const MARKS: Record<string, string> = {
  ʻ: '',
  "'": '',
  '’': '',
  '.': '',
  '-': ' ',
  ',': ' ',
  '(': ' ',
  ')': ' ',
  '&': 'and',
};

/** Without accents or capitals, and with every mark still there: "15.30 in São Paulo" keeps its dot. */
export const foldLetters = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[ßłøđðþæœı]/g, (letter) => LETTERS[letter] ?? '');

/**
 * The form in which names are compared: no accents, no capitals, no punctuation.
 *
 * ```ts
 * fold('  São  Paulo '); // 'sao paulo'
 * ```
 */
export const fold = (text: string): string =>
  foldLetters(text)
    .replace(/[ʻ'’.,()&-]/g, (mark) => MARKS[mark] ?? '')
    .replace(/\s+/g, ' ')
    .trim();
