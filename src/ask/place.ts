import { FILLERS, MEETINGS } from './words';

const SMALL = FILLERS.join('|');
const MEETING = MEETINGS.join('|');

// A meeting is dropped only next to something else, or nobody could ask for the island.
const AT_THE_START = new RegExp(`^(?:(?:${SMALL})(?: |$)|(?:${MEETING}) (?=.))+`);
const AT_THE_END = new RegExp(`(?: (?:${SMALL}|${MEETING}))+$`);

/** An emoji or a stray mark is no place. */
const isWord = (text: string) => /[\p{L}\p{N}]/u.test(text);

/** What is left of "às 15h no horário de Brasília" once the time is out: "brasilia". */
export function findPlace(text: string): string {
  const place = text.replace(AT_THE_START, '').replace(AT_THE_END, '');
  return isWord(place) ? place : '';
}

/** For a text with nothing else in it, where "de" is no small word but almost Denver. */
export const findStart = (text: string): string => findPlace(text) || (isWord(text) ? text : '');

const BEFORE_A_PLACE = /(?<![a-z])(?:em|in|no|na|nos|nas) $/;

/**
 * Whether the word before it says that a place comes next, as in "15h em lon". Then a few
 * letters are a name still being typed, and not some other word.
 */
export function isBeingNamed(text: string): boolean {
  const place = findPlace(text);
  const before = text.slice(0, text.length - place.length);
  return text.endsWith(place) && BEFORE_A_PLACE.test(before);
}

const SURE = new RegExp(`(?<![a-z])(?:na|em|in) (?:${MEETING})(?![a-z])`);

/** Whether the island in this text may well be a meeting. */
export const mayBeMeeting = (text: string): boolean =>
  MEETINGS.includes(findPlace(text)) && !SURE.test(text);
