import type { AddProblem } from '../board/board';
import type { HourBand } from '../time/band';

/** Joins names the way people say them: "a, b and c". */
export const list = (names: string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/**
 * The reference dictionary: its shape is what every other language must fill. The texts
 * of the panels are in panels.en.ts.
 */
export const en = {
  close: 'Close',
  cancel: 'Cancel',

  bar: {
    share: 'Share',
    settings: 'Settings',
  },

  ask: {
    label: 'Type a city, or a time and a city',
    placeholder: 'A city, or 3pm in Lisbon',
    clear: 'Clear',
    options: 'Suggestions',
    moment: (time: string, city: string) => `See ${time} in ${city}`,
    momentHere: (time: string, day: string, home: string) => `${time}, ${day}, in ${home}`,
    add: (city: string) => `Add ${city}`,
    show: (city: string) => `Go to ${city}`,
    compare: (city: string) => `Compare with ${city}`,
    alreadyThere: 'Already on your board',
    onScreen: 'Already on the screen',
    now: 'Back to now',
    nothing: (typed: string) =>
      `Nothing found for “${typed}”. Try a city, a country or “3pm in Lisbon”.`,
    impossible: (typed: string) => `“${typed}” does not exist. Check the time or the date.`,
  },

  summary: {
    alone: 'Type a city to compare the hours.',
    shared: (spans: string[], home: string) => `Everyone can talk ${list(spans)}, ${home} time.`,
    span: (from: string, until: string) => `from ${from} to ${until}`,
    best: (from: string, until: string, count: number, total: number) =>
      `No hour works for everyone. The best is from ${from} to ${until}, with ${count} of ${total} cities.`,
    noneAtAll: 'No hour of this day works for two cities at once.',
    works: (time: string, home: string) => `At ${time} in ${home}, everyone can talk.`,
    fails: (time: string, home: string, cities: string[]) =>
      `At ${time} in ${home}, it is off hours for ${list(cities)}.`,
    // The space does not break, or the number would be alone on a line.
    moreCities: (count: number) => `${count}\u00a0more`,
    /** Lines whose zone nobody knows, so the sentence cannot speak for them. */
    without: (cities: string[]) => `Not counting ${list(cities)}.`,
  },

  day: {
    label: 'Day on the board',
    previous: 'Previous day',
    next: 'Next day',
    backToNow: 'Back to now',
    limit: 'The board goes ten years to each side.',
    pick: 'Pick a date',
    delta: { yesterday: 'yesterday', tomorrow: 'tomorrow' },
  },

  board: {
    label: 'Your cities',
    sharedLabel: 'Shared cities',
    hoursOf: (city: string) => `Hours of ${city}`,
    ruler: (city: string) => `Hour to compare, in ${city}`,
    home: 'your city',
    band: {
      work: 'working hours',
      edge: 'almost working hours',
      off: 'off hours',
      night: 'late night',
    } satisfies Record<HourBand, string>,
    hour: (hour: string, band: string) => `${hour}, ${band}`,
    shared: 'works for everyone',
    now: 'now',
    open: (city: string) => `${city}: details and options`,
    sameHour: 'same time',
    clockChange: (days: number) =>
      days === 0
        ? 'clock changes today'
        : days === 1
          ? 'clock changes tomorrow'
          : `clock changes in ${days} days`,
    clockChanged: 'clock changed today',
    /** For when the board is on another date: days would be counted from today. */
    clockChangeOn: (date: string) => `clock changes on ${date}`,
    clockChangeThatDay: 'clock changes on this day',
    unknownZone: 'This time zone is not in our table. Pick the city again.',
    doubtful: 'Your browser shows another time here. Check before you trust it.',
    visitor: 'Not on your board',
    justToCompare: 'Just to compare',
    addVisitor: 'Add',
    unknownHome: 'We do not know the time zone of your city, so the hours at the top are in UTC.',
    empty: 'Which cities do you talk to?',
    emptyHint: 'Type one at the top, or start with one of these:',
    skipped: (time: string, city: string) => `The clock in ${city} jumps over ${time} on that day.`,
    hourAfter: 'This is the hour right after.',
    twice: (time: string, city: string) =>
      `${time} happens twice in ${city} on that day. This is the first one.`,
    seeSecond: 'See the second',
  },

  notice: {
    // No verb here agrees with the city: "Azores is" and "Azores are" both sound wrong.
    removed: (city: string) => `${city} left the board.`,
    undo: 'Undo',
    added: (city: string) => `${city} joined the board.`,
    problem: {
      'already-there': (city: string) => `Your board already has ${city}.`,
      full: () => 'The board already has 20 cities besides yours. Remove one to add another.',
    } satisfies Record<AddProblem, (city: string) => string>,
    unsaved:
      'This browser is not letting us save. Your cities will be gone when you close the tab.',
    savedShared: (count: number) =>
      count === 1 ? 'One city joined your board.' : `${count} cities joined your board.`,
    noRoom: (cities: string[]) =>
      `There was no room for ${list(cities)}: the limit is 20 cities besides yours.`,
    nothingNew: 'Your board already had all of them.',
    brokenLink: 'This link arrived incomplete. Ask for it again.',
    notLoaded: 'We could not open this. Check your connection and reload the page.',
  },

  preview: {
    title: 'Somebody shared these cities with you',
    body: 'Your own board is safe. This one is only a preview.',
    save: 'Add to my board',
    leave: 'Go to my board',
  },
};

export type Messages = typeof en;
