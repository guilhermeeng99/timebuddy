/** Words the box understands, already without accents or capitals. Both languages always. */

export const NOW = [
  'agora',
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
const MIDNIGHT = { hour: 0, minute: 0 };

/** Longer ones first, because the first that fits wins. */
export const NAMED_TIMES: Record<string, { hour: number; minute: number }> = {
  'meio dia e meia': HALF_PAST_NOON,
  'meio dia e meio': HALF_PAST_NOON,
  'meio dia': NOON,
  meiodia: NOON,
  noon: NOON,
  midday: NOON,
  'meia noite': MIDNIGHT,
  meianoite: MIDNIGHT,
  midnight: MIDNIGHT,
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
  thu: 4,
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

/** Dropped only from the ends of what is left: "Rio de Janeiro" keeps its "de". */
export const FILLERS = [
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
  'para',
  'proxima',
  'proximo',
  'next',
  'in',
  'at',
  'on',
  'the',
  'time',
  'hora',
  'horas',
];
