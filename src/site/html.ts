/** Only the city names and numbers of our own dictionary come through, but "St. John's" is one. */
export const escapeHtml = (text: string): string =>
  text.replace(/[&<>"']/g, (symbol) => `&#${symbol.charCodeAt(0)};`);

/** Joins pieces of HTML made from a list. */
export const each = <T>(items: readonly T[], draw: (item: T, index: number) => string): string =>
  items.map(draw).join('');

/** Rounded so the page does not carry fifteen digits per dot. */
export const short = (value: number): string => String(Math.round(value * 1000) / 1000);
