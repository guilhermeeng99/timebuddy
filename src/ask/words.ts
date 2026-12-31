/** Words the box understands, already without accents or capitals. */

export const NOW = ['right now', 'now', 'what time is it', 'what is the time', "what's the time"];

const NOON = { hour: 12, minute: 0 };
/** The end of the day: "today at midnight" is still to come. */
const MIDNIGHT = { hour: 24, minute: 0 };

export const NAMED_TIMES: Record<string, { hour: number; minute: number }> = {
  noon: NOON,
  midday: NOON,
  midnight: MIDNIGHT,
};

/** Which hours the half of a day is about. */
export const HALVES: Record<string, 'morning' | 'afternoon' | 'night'> = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'night',
  night: 'night',
};

export const PARTS_OF_DAY = Object.keys(HALVES).join('|');

/** Amounts written out, for "in two hours" and "an hour ago". */
export const NUMBERS: Record<string, number> = {
  an: 1,
  a: 1,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  forty: 40,
};

/** Days from today. Longer ones first: "day after tomorrow" holds "tomorrow". */
export const NAMED_DAYS: [string, number][] = [
  ['day after tomorrow', 2],
  ['tomorrow', 1],
  ['today', 0],
  ['yesterday', -1],
];

/** 0 is Sunday. */
export const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};

/** They also begin the names of places, so they count only beside a time. */
export const SHORT_WEEKDAYS: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  tues: 2,
  wed: 3,
  weds: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  fri: 5,
  sat: 6,
};

export const MONTHS: Record<string, number> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

/** Dropped only from the ends of what is left, where the name of a city may be. */
export const FILLERS = [
  'at home',
  'sharp',
  // The dash of a list: "-15h London".
  'minus',
  'when it is',
  'in',
  'at',
  'on',
  'a',
  'the',
  'for',
  'by',
  'until',
  'this',
  'next',
  'current time',
  'time',
  'meeting',
];
