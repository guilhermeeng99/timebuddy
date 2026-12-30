import { readAhead } from './ahead';
import { type AskedDate, readDate, readShortWeekday } from './date';
import { findPlace, findStart, mayBeMeeting } from './place';
import { anyOf, plain, type Rest, take } from './text';
import { type AskedTime, readTime } from './time';
import { NOW } from './words';

export interface Reading {
  time: AskedTime | null;
  date: AskedDate | null;
  /** Minutes from now, negative for the past: "in 2 hours", "há 2 horas". */
  ahead: number | null;
  /** They asked about the present, or to go back to it. */
  now: boolean;
  /** What is left: probably a city. */
  place: string;
  /** The place may as well be a meeting: "reunião 15h". */
  isDoubtful: boolean;
  /** A time or a date that does not exist, as typed: "25h", "31/2". */
  impossible: string | null;
}

/** What somebody typed in the box, taken apart. */
export interface Asked extends Reading {
  /**
   * The same request for a line with this nickname, or null when it is not about that
   * line alone. The nickname goes before anything is read, because "Dom Pedro" has a
   * Sunday inside and "Time Brasil" a small word.
   */
  about: (nickname: string) => Reading | null;
}

interface Context {
  /** Whether 3/4 is 4 March, as in the United States, or 3 April. */
  monthFirst: boolean;
}

/**
 * Reads a request in either language, whatever the screen's.
 *
 * ```ts
 * readRequest('amanhã 15h30 em Lisboa', { monthFirst: false });
 * // { time: { hour: 15, minute: 30 }, date: <the day after today>, place: 'lisboa', … }
 * ```
 */
export function readRequest(typed: string, context: Context): Asked {
  const text = plain(typed);
  const about = (nickname: string) => {
    const rest: Rest = { text, impossible: null };
    const name = wholeName(nickname);
    if (!name || !take(rest, name)) return null;
    const reading = readPlain(rest.text, context);
    return reading.place ? null : reading;
  };
  return { ...readPlain(text, context), about };
}

/**
 * Finds a nickname whatever the marks between its words: "Ana, RH" is also "ana rh".
 * Null for one that is only marks, such as "...", which would be in every text.
 */
function wholeName(nickname: string): RegExp | null {
  const name = plain(nickname);
  if (!name) return null;
  // One made only of signs, such as an emoji, has to be there as it is.
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [name.replace(/[^\s]/gu, String.raw`\$&`)];
  return new RegExp(`(?<![a-z0-9])${words.join('[^a-z0-9]+')}(?![a-z0-9])`);
}

const NOW_WORDS = anyOf(NOW);

function readPlain(text: string, { monthFirst }: Context): Reading {
  const rest: Rest = { text, impossible: null };
  // "In 2 hours" is a whole answer. A time beside it stays as something not understood.
  const ahead = readAhead(rest);
  let now = false;
  while (take(rest, NOW_WORDS)) now = true;
  const longDate = ahead === null ? readDate(rest, monthFirst) : null;
  const time = ahead === null ? readTime(rest) : null;
  const date = longDate ?? (time && readShortWeekday(rest));
  return {
    time,
    date,
    ahead,
    now,
    place: rest.text === text ? findStart(text) : findPlace(rest.text),
    isDoubtful: mayBeMeeting(rest.text),
    impossible: rest.impossible,
  };
}
