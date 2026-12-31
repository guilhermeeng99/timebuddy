import { foldLetters } from '../cities/fold';
import { MONTHS, PARTS_OF_DAY, WEEKDAYS } from './words';

/** The text still to be read. Each reader takes its part out of it. */
export interface Rest {
  text: string;
  impossible: string | null;
  /** What was read so far, piece by piece: "8 de janeiro", "15h". */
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

/** Two words that mean something else with an accent, settled before the accents go. */
function settleAccents(text: string): string {
  // Alone it may still become Pará or Paramaribo.
  if (text === 'para') return text;
  return (
    text
      // "Lá" is "there", and not Los Angeles.
      .replace(/(?<!\p{L})lá(?!\p{L})/gu, 'there')
      // "Para" is "to", unless what comes before says that it is a place.
      .replace(/(?<!\p{L}|(?<!\p{L})(?:no|do|em) )para(?!\p{L})/gu, 'pra')
  );
}

/** The sign of "+2h", "-2h" and "agora + 2h". In "- 15h Lisboa" it is only a dash. */
const SIGN = /(?<=^ *|(?<![a-z])(?:now|agora|agora mesmo) *)([+-])(?<!^ *-(?= )) *(?=\d)/;

/** "15 : 30" is one time. "Dia 3: 10 am" and "Dec 31: 10pm" are a day and then a time. */
const LOOSE_COLON = new RegExp(
  String.raw`(?<![\d/]|(?<![a-z])(?:dia|${Object.keys(MONTHS).join('|')}) )` +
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

/** "6ª feira" is a Friday, the sixth day from Sunday. */
const weekdayAt = (position: string) => Object.keys(WEEKDAYS)[Number(position) - 1] ?? '';

const TODAY_AT = new RegExp(`(?<![a-z])(?:this|n?es[ts]a) (?=(?:${PARTS_OF_DAY})(?![a-z]))`, 'g');

/** The different ways to write one thing, made into the one that the readers know. */
const respell = (text: string): string =>
  text
    .replace(/(?<=meio)-(?=dia)|(?<=meia)-(?=noite)/g, ' ')
    .replace(/(segunda|terca|quarta|quinta|sexta)[- ]feira/g, '$1')
    // It would be the first of February.
    .replace(/(?<![\w:./])(?:1\/2|½) ?(?:an )?(?:horas?|hours?|hrs?|h)(?![a-z])/g, 'meia hora')
    .replace(/(?<![\w/])([2-6])[ao]?[- ]feira/g, (_, position) => weekdayAt(position))
    .replace(/(?<![a-z])tonight(?![a-z])/g, 'hoje de noite')
    .replace(TODAY_AT, 'hoje de ');

/**
 * What was typed, without accents, capitals or the marks between the words.
 *
 * ```ts
 * plain('Amanhã, às 15 : 30 (Lisboa)'); // 'amanha as 15:30 lisboa'
 * ```
 */
export function plain(typed: string): string {
  const settled = settleAccents(tidy(typed.normalize('NFC').toLowerCase()));
  const folded = foldLetters(settled).replace(/[ºª]/g, 'o').replace(/[’‘]/g, "'");
  return tidy(respell(tidy(dropMarks(folded))));
}
