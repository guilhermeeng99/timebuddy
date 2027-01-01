/**
 * What a screen reader is going to say. The same words twice in a row would not be read again,
 * so the second time they end in a space that nobody hears.
 */
export const afresh = (said: string, last: string): string =>
  said === last ? `${said}\u00a0` : said;
