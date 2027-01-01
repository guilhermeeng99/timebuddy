/** Only the city names and numbers of our own dictionary come through, but "St. John's" is one. */
export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (symbol) => `&#${symbol.charCodeAt(0)};`);

/** Joins pieces of HTML made from a list. */
export const each = <T>(items: readonly T[], draw: (item: T, index: number) => string): string =>
  items.map(draw).join('');

/** Rounded so the page does not carry fifteen digits per hour. */
export const short = (value: number): string => String(Math.round(value * 1000) / 1000);

/**
 * A title in the two voices of the page: it starts light and ends heavy.
 *
 * ```ts
 * titleHtml(['One screen', 'is enough']); // '<span>One screen</span> <b>is enough</b>'
 * ```
 */
export const titleHtml = ([light = '', heavy = '']: readonly string[]): string =>
  `<span>${light}</span> <b>${heavy}</b>`;

/** Breaks the line where a person would: each piece moves to the next one whole. */
export const pieces = (words: string): string =>
  words
    .split(/(?<=[.,?]) /)
    .map((piece) => `<span class="piece">${piece}</span>`)
    .join(' ');
