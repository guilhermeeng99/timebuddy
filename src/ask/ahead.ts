import { type Rest, take } from './text';
import { NUMBERS } from './words';

// A written one keeps its space, or the "am" of "in am" would be a minute.
const AMOUNT = String.raw`(\d{1,3}|(?:${Object.keys(NUMBERS).join('|')})(?= ))`;
const HOURS = '(?:hours?|horas?|hrs?|hs?)';
const MINUTES = '(?:minutos?|minutes?|mins?|m)';

/** "Meia hora", "45 min", "2 hours", "1h30", "1:30", "1 hour and 30 minutes", "1 hora e meia". */
const LENGTH = [
  '(meia hora|half (?:an )?hour)',
  `${AMOUNT} ?${MINUTES}`,
  String.raw`${AMOUNT}(?: ?${HOURS} ?|:)(?:(?:e |and )?(\d{1,2}|meia|a half)(?: ?(?:${MINUTES}|${HOURS}))?)?`,
].join('|');

const BEFORE = '(?:em|in|daqui(?: a)?|dentro de|ha|faz|plus|(?:now|agora|agora mesmo) minus)';
// "15h 10 ago" is the tenth of August.
const AFTER = String.raw`(?:from now|a partir de agora|atras|(?<! \d{1,2} )ago)`;

const whole = (form: string) => new RegExp(String.raw`(?<![\w:./])${form}(?![\w:.])`);
const AHEAD = whole(`${BEFORE} (?:${LENGTH})(?: ${AFTER})?`);
const AHEAD_WITHOUT_BEFORE = whole(`(?:${LENGTH}) ${AFTER}`);
// "-2h". In "-15h Lisboa" it is the dash of a list, so nothing else may come with it.
const BACK = whole(`minus (?:${LENGTH})$`);
const PAST = /^(?:ha|faz) |minus | (?:ago|atras)$/;

const toNumber = (amount: string) => NUMBERS[amount] ?? Number(amount);

/**
 * Minutes from now, negative for the past: "in 2 hours", "+2h", "há 1h30".
 * Read before the times, or "em 1h30" would be half past one in the morning.
 */
export function readAhead(rest: Rest): number | null {
  const match = take(rest, AHEAD) ?? take(rest, AHEAD_WITHOUT_BEFORE) ?? take(rest, BACK);
  if (!match) return null;
  const [phrase, half, minutes, hours, extra] = match;
  const length = half ? 30 : minutes ? toNumber(minutes) : hoursAndMore(hours, extra);
  return PAST.test(phrase) ? -length : length;
}

function hoursAndMore(hours = '', extra = '0'): number {
  const isHalf = extra === 'meia' || extra === 'a half';
  return toNumber(hours) * 60 + (isHalf ? 30 : Number(extra));
}
