/** Words the box understands, already without accents or capitals. Both languages always. */

export const NOW = [
  'agora mesmo',
  'agora',
  'right now',
  'now',
  'que horas sao',
  'que hora e',
  'what time is it',
  'what is the time',
  "what's the time",
];

/** Turn "Wednesday" into the one that is not today. */
export const NEXT = ['proxima', 'proximo', 'next', 'que vem'];

const HALF_PAST_NOON = { hour: 12, minute: 30 };
const NOON = { hour: 12, minute: 0 };
/** The end of the day: "today at midnight" is still to come. */
const MIDNIGHT = { hour: 24, minute: 0 };
const HALF_PAST_MIDNIGHT = { hour: 24, minute: 30 };

/** Longer ones first, because the first that fits wins. */
export const NAMED_TIMES: Record<string, { hour: number; minute: number }> = {
  'meio dia e meia': HALF_PAST_NOON,
  'meio dia e meio': HALF_PAST_NOON,
  'meio dia': NOON,
  meiodia: NOON,
  noon: NOON,
  midday: NOON,
  'meia noite e meia': HALF_PAST_MIDNIGHT,
  'meia noite': MIDNIGHT,
  meianoite: MIDNIGHT,
  midnight: MIDNIGHT,
};

/** Which hours the half of a day is about. */
export const HALVES: Record<string, 'morning' | 'afternoon' | 'night'> = {
  manha: 'morning',
  madrugada: 'morning',
  morning: 'morning',
  tarde: 'afternoon',
  afternoon: 'afternoon',
  noite: 'night',
  evening: 'night',
  night: 'night',
};

export const PARTS_OF_DAY = Object.keys(HALVES).join('|');

/** Amounts written out, for "in two hours" and "daqui a meia hora". */
export const NUMBERS: Record<string, number> = {
  uma: 1,
  um: 1,
  an: 1,
  a: 1,
  one: 1,
  duas: 2,
  dois: 2,
  two: 2,
  tres: 3,
  three: 3,
  quatro: 4,
  four: 4,
  cinco: 5,
  five: 5,
  seis: 6,
  six: 6,
  sete: 7,
  seven: 7,
  oito: 8,
  eight: 8,
  nove: 9,
  nine: 9,
  dez: 10,
  ten: 10,
  onze: 11,
  eleven: 11,
  doze: 12,
  twelve: 12,
  quinze: 15,
  fifteen: 15,
  vinte: 20,
  twenty: 20,
  trinta: 30,
  thirty: 30,
  quarenta: 40,
  forty: 40,
};

/** Days from today. Longer ones first: "depois de amanha" holds "amanha". */
export const NAMED_DAYS: [string, number][] = [
  ['depois de amanha', 2],
  ['day after tomorrow', 2],
  ['amanha', 1],
  ['tomorrow', 1],
  ['hoje', 0],
  ['today', 0],
  ['ontem', -1],
  ['yesterday', -1],
];

/** 0 is Sunday. */
export const WEEKDAYS: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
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
  dom: 0,
  seg: 1,
  ter: 2,
  qua: 3,
  qui: 4,
  sex: 5,
  sab: 6,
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
  janeiro: 1,
  january: 1,
  jan: 1,
  fevereiro: 2,
  february: 2,
  fev: 2,
  feb: 2,
  marco: 3,
  march: 3,
  mar: 3,
  abril: 4,
  april: 4,
  abr: 4,
  apr: 4,
  maio: 5,
  may: 5,
  mai: 5,
  junho: 6,
  june: 6,
  jun: 6,
  julho: 7,
  july: 7,
  jul: 7,
  agosto: 8,
  august: 8,
  ago: 8,
  aug: 8,
  setembro: 9,
  september: 9,
  set: 9,
  sep: 9,
  sept: 9,
  outubro: 10,
  october: 10,
  out: 10,
  oct: 10,
  novembro: 11,
  november: 11,
  nov: 11,
  dezembro: 12,
  december: 12,
  dez: 12,
  dec: 12,
};

/**
 * Also a meeting, and that is what most people mean: "reunião amanhã 15h". The island
 * is meant for sure only after "na", "em" or "in".
 */
export const MEETINGS = ['reuniao', 'reunion'];

/** Dropped only from the ends of what is left: "Rio de Janeiro" keeps its "de". */
export const FILLERS = [
  // Whole, because BOM is also the airport of Mumbai.
  'bom dia',
  // Whole too, because "casa" is also the start of Casablanca.
  'em casa',
  'at home',
  'em ponto',
  'sharp',
  // The dash of a list: "-15h Lisboa".
  'minus',
  'quando forem',
  'quando for',
  'when it is',
  'em',
  'no',
  'na',
  'nos',
  'nas',
  'as',
  'a',
  'ao',
  'o',
  'de',
  'do',
  'da',
  'dia',
  'pra',
  'ate',
  'pelo',
  'esta',
  'este',
  'essa',
  'esse',
  'nesta',
  'neste',
  'nessa',
  'nesse',
  'proxima',
  'proximo',
  'hora',
  'horas',
  'horario',
  'in',
  'at',
  'on',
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
