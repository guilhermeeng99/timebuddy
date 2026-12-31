import { foldLetters } from '../cities/fold';
import { MONTHS, PARTS_OF_DAY } from './words';

/** The text still to be read. Each reader takes its part out of it. */
export interface Rest {
  text: string;
  impossible: string | null;
  /** What was read so far, piece by piece: "8 January", "3pm". */
  taken: string[];
}

export const toRead = (text: string): Rest => ({ text, impossible: null, taken: [] });

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Takes the first match out of the text and returns it. */
export function take(rest: Rest, pattern: RegExp): RegExpMatchArray | null {
  const match = rest.text.match(pattern);
  if (match?.index === undefined) return null;
  // Cut by position: in "Montreal mon" the first "mon" is not the Monday.
  const after = rest.text.slice(match.index + match[0].length);
  rest.text = tidy(`${rest.text.slice(0, match.index)} ${after}`);
  rest.taken.push(match[0]);
  return match;
}

export function refuse(rest: Rest, typed: string): null {
  rest.impossible = typed.trim();
  return null;
}

/** Any of these, as whole words. */
export const anyOf = (words: string[]) => new RegExp(`(?<![a-z])(${words.join('|')})(?![a-z])`);

/** The sign of "+2h", "-2h" and "now + 2h". In "- 15h London" it is only a dash. */
const SIGN = /(?<=^ *|(?<![a-z])now *)([+-])(?<!^ *-(?= )) *(?=\d)/;

/** "15 : 30" is one time. "Dec 31: 10 am" is a day and then a time. */
const LOOSE_COLON = new RegExp(
  String.raw`(?<![\d/]|(?<![a-z])(?:${Object.keys(MONTHS).join('|')}) )` +
    String.raw`(\d{1,2}) ?: ?(\d{2})(?![\d:.h])`,
  'g',
);

/** The marks around the words go. The ones inside 15:30, 8/1 and 2027-03-04 stay. */
const dropMarks = (text: string): string =>
  text
    .replace(/[,;?!()[\]"“”«»–—…]/g, ' ')
    .replace(SIGN, (_, sign) => (sign === '+' ? ' plus ' : ' minus '))
    .replace(LOOSE_COLON, '$1:$2')
    .replace(/(?<![a-z])([ap])\. ?m(?![a-z])/g, '$1m')
    // "Washington D.C."
    .replace(/(?<=(?<![a-z\d])[a-z])\.(?=[a-z](?![a-z]))/g, '')
    .replace(/(?<!\d)[.:/]|[.:/](?!\d)|(?<![a-z\d])-|-(?![a-z\d])/g, ' ')
    // The one of "o'clock" and "St. John's" stays.
    .replace(/(?<![a-z])'|'(?![a-z])/g, ' ');

const THIS_PART = new RegExp(`(?<![a-z])this (?=(?:${PARTS_OF_DAY})(?![a-z]))`, 'g');

/** The different ways to write one thing, made into the one that the readers know. */
const respell = (text: string): string =>
  text
    // It would be the first of February.
    .replace(/(?<![\w:./])(?:1\/2|½) ?(?:an )?(?:hours?|hrs?|h)(?![a-z])/g, 'half an hour')
    .replace(/(?<![a-z])tonight(?![a-z])/g, 'today at night')
    .replace(THIS_PART, 'today in the ');

/**
 * What was typed, without accents, capitals or the marks between the words.
 *
 * ```ts
 * plain('Tomorrow, at 15 : 30 (São Paulo)'); // 'tomorrow at 15:30 sao paulo'
 * ```
 */
export function plain(typed: string): string {
  const folded = tidy(foldLetters(typed)).replace(/[’‘]/g, "'");
  return tidy(respell(tidy(dropMarks(folded))));
}
