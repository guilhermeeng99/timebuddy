import { type Rest, refuse, take } from './text';
import { HALVES, NAMED_TIMES, PARTS_OF_DAY } from './words';

/**
 * 24:00 is the midnight that ends the date, and 00:00 the one that starts it. "Meia-noite
 * e meia" is 24:30: half an hour after that end.
 */
export interface AskedTime {
  hour: number;
  minute: number;
}

const PART = `(?:(?:da|de|a|na|at|in the) )?(?:${PARTS_OF_DAY})`;
const HALF = `(?<half>am|pm|${PART})`;
// "Amanhã + 2h" is no hour of tomorrow.
const HOUR = String.raw`(?<![\w:./]|(?:^| )\+ ?)(?<hour>\d{1,2})`;
const UNIT = '(?:hs|hrs|horas|hora|hours|h)';

const PATTERNS = [
  // 15:30, 15.30, 15:30h, 3:30 pm
  String.raw`${HOUR}[:.](?<minute>\d{2})(?!\d)(?: ?(?:hs|hrs|h|min)\b)? ?${HALF}?\b`,
  // 15h30, 15 h 30, 15h30min, 15h30h. "15h 16h" is two hours, and not one.
  String.raw`${HOUR} ?h(?! \d{2} ?${UNIT}\b) ?(?<minute>\d{2})(?!\d)(?: ?(?:hs|hrs|h|min)\b)? ?${HALF}?\b`,
  String.raw`${HOUR}(?<minute> e meia)? ?${HALF}\b`,
  String.raw`${HOUR}(?<minute> e meia)\b`,
  String.raw`${HOUR} ?(?:${UNIT}|o'clock|oclock)(?<minute> e meia)? ?${HALF}?\b`,
  String.raw`(?<![a-z])(?:as|at) (?<hour>\d{1,2})\b`,
  // "9 Lisboa", but not "15 mins".
  String.raw`^(?<hour>\d{1,2})(?= (?!min)[a-z])`,
  String.raw`^(?<hour>\d{1,2})$`,
].map((pattern) => new RegExp(pattern));

const NAMED = new RegExp(
  String.raw`(?<![\w:./])(?:12(?::00)? )?(${Object.keys(NAMED_TIMES).join('|')})(?![a-z])`,
);
/** Away from its hour: "tomorrow morning at 9". */
const LOOSE_PART = new RegExp(`(?<![a-z])${PART}(?![a-z])`);

export function readTime(rest: Rest): AskedTime | null {
  const named = NAMED_TIMES[take(rest, NAMED)?.[1] ?? ''];
  if (named) return withPart(rest, named, true);
  for (const pattern of PATTERNS) {
    const match = take(rest, pattern);
    if (match) return checkTime(rest, match);
  }
  return null;
}

function checkTime(rest: Rest, match: RegExpMatchArray): AskedTime | null {
  const { hour: typed, minute: minutes, half = '' } = match.groups ?? {};
  const minute = minutes === ' e meia' ? 30 : Number(minutes ?? 0);
  const hour = toTwentyFour(Number(typed), half);
  // 24:30 is no time in digits, though "12:30 da noite" is that moment.
  const isReal = hour <= 24 && minute <= 59 && Number(typed) * 60 + minute <= 24 * 60;
  return isReal ? withPart(rest, { hour, minute }, half !== '') : refuse(rest, match[0]);
}

/**
 * Applies the half of the day said elsewhere, as in "hoje à noite às 8". An hour that
 * already had its own half has to agree: "9am tonight" leaves a word that nobody
 * understands, and so no answer.
 */
function withPart(rest: Rest, time: AskedTime, isSettled: boolean): AskedTime {
  const [part] = rest.text.match(LOOSE_PART) ?? [];
  if (!part) return time;
  const hour = toTwentyFour(time.hour, part);
  // "1am tonight" is already tomorrow for whoever says it, so it gets no answer either.
  const isPastMidnight = hour < FIRST_OF_NIGHT && sideOf(part) === 'night';
  if (isPastMidnight || (isSettled && hour !== time.hour)) return time;
  take(rest, LOOSE_PART);
  return { ...time, hour };
}

/** "5 da noite" is already evening, and "4 da noite" is not said of the afternoon. */
const FIRST_OF_NIGHT = 5;

const sideOf = (part: string) => HALVES[part.split(' ').at(-1) ?? ''];

/** Past 24 when the hour does not fit its half of the day: "15am", "0pm". */
function toTwentyFour(hour: number, half: string): number {
  if (half === 'am' || half === 'pm') {
    if (hour > 12 || (half === 'pm' && hour === 0)) return Number.POSITIVE_INFINITY;
    return (hour % 12) + (half === 'pm' ? 12 : 0);
  }
  const side = sideOf(half);
  if (side === 'morning') return hour === 12 ? 0 : hour;
  if (side === 'afternoon') return hour < 12 ? hour + 12 : hour;
  if (side !== 'night') return hour;
  if (hour === 12) return 24;
  // "1 da noite" is an hour after midnight, and never one in the afternoon.
  return hour >= FIRST_OF_NIGHT && hour < 12 ? hour + 12 : hour;
}
