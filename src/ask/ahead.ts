import { type Rest, take } from './text';
import { NUMBERS } from './words';

// A written one keeps its space, or the "am" of "in am" would be a minute.
const AMOUNT = String.raw`(\d{1,3}|(?:${Object.keys(NUMBERS).join('|')})(?= ))`;
const HOURS = '(?:hours?|hrs?|hs?)';
const MINUTES = '(?:minutes?|mins?|m)';

/** "Half an hour", "45 min", "2 hours", "1h30", "1:30", "1 hour and 30 minutes". */
const LENGTH = [
  '(half (?:an )?hour)',
  `${AMOUNT} ?${MINUTES}`,
  String.raw`${AMOUNT}(?: ?${HOURS} ?|:)(?:(?:and )?(\d{1,2}|a half)(?: ?(?:${MINUTES}|${HOURS}))?)?`,
].join('|');

const BEFORE = '(?:in|plus|now minus)';
const AFTER = '(?:from now|ago)';

const whole = (form: string) => new RegExp(String.raw`(?<![\w:./])${form}(?![\w:.])`);
const AHEAD = whole(`${BEFORE} (?:${LENGTH})(?: ${AFTER})?`);
const AHEAD_WITHOUT_BEFORE = whole(`(?:${LENGTH}) ${AFTER}`);
// "-2h". In "-15h London" it is the dash of a list, so nothing else may come with it.
const BACK = whole(`minus (?:${LENGTH})$`);
const PAST = /minus | ago$/;

const toNumber = (amount: string) => NUMBERS[amount] ?? Number(amount);

/**
 * Minutes from now, negative for the past: "in 2 hours", "+2h", "1h30 ago".
 * Read before the times, or "in 1h30" would be half past one in the morning.
 */
export function readAhead(rest: Rest): number | null {
  const match = take(rest, AHEAD) ?? take(rest, AHEAD_WITHOUT_BEFORE) ?? take(rest, BACK);
  if (!match) return null;
  const [phrase, half, minutes, hours, extra] = match;
  const length = half ? 30 : minutes ? toNumber(minutes) : hoursAndMore(hours, extra);
  return PAST.test(phrase) ? -length : length;
}

function hoursAndMore(hours = '', extra = '0'): number {
  return toNumber(hours) * 60 + (extra === 'a half' ? 30 : Number(extra));
}
