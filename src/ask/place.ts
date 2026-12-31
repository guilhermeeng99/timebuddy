import { FILLERS } from './words';

const SMALL = FILLERS.join('|');
const AT_THE_START = new RegExp(`^(?:(?:${SMALL})(?: |$))+`);
const AT_THE_END = new RegExp(`(?: (?:${SMALL}))+$`);

/** An emoji or a stray mark is no place. */
const isWord = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** What is left of "meeting at 3pm London time" once the time is out: "london". */
export function findPlace(text: string): string {
  const place = text.replace(AT_THE_START, '').replace(AT_THE_END, '');
  return isWord(place) ? place : '';
}

/** For a text with nothing else in it, where "at" is no small word but almost Athens. */
export const findStart = (text: string): string => findPlace(text) || (isWord(text) ? text : '');

/**
 * Whether the word before it says that a place comes next, as in "3pm in lon". Then a few
 * letters are a name still being typed, and not some other word.
 */
export function isBeingNamed(text: string): boolean {
  const place = findPlace(text);
  const before = text.slice(0, text.length - place.length);
  return text.endsWith(place) && /(?<![a-z])in $/.test(before);
}
