import type { AddProblem } from '../board/board';
import type { HourBand } from '../time/band';
import type { PartOfDay } from '../time/sky';

/** Joins names the way people say them: "a, b and c". */
export const list = (names: string[]): string =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** What the board and the box say. The texts of the panels are in panels.ts. */
export const text = {
  close: 'Close',
  cancel: 'Cancel',

  bar: {
    share: 'Share',
    settings: 'Settings',
  },

  sky: {
    greeting: {
      morning: 'Good morning,',
      afternoon: 'Good afternoon,',
      evening: 'Good evening,',
      night: 'Good night,',
    } satisfies Record<PartOfDay, string>,
    /** When nobody knows the zone of the home city, there is nobody to greet. */
    utc: 'The time in',
  },

  talk: {
    label: 'Who can talk',
    /** The number before it is drawn apart, much larger. */
    some: (total: number) => `of ${total} can talk`,
    all: 'Everyone can talk',
    both: 'Both can talk',
    best: 'Best hour for everyone',
    bestFor: (count: number, total: number) => `Best for ${count} of ${total}`,
    /** For cities that are never at work together: one of them is, and as few as possible sleep. */
    kindest: 'Kindest hour',
    atTomorrow: (time: string) => `tomorrow, ${time}`,
    send: 'Send this hour',
    /** Only for a screen reader, after the best hour was chosen. */
    chosen: (time: string, city: string, ready: number, total: number) =>
      `${time} in ${city}: ${ready} of ${total} can talk.`,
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
    home: 'Your city',
    changeHome: (city: string) => `Your city: ${city}. Change it`,
    makeHome: (city: string) => `Make ${city} my city`,
    move: (city: string) => `Move ${city}: drag it, or press the up and down arrows`,
    /** Only for a screen reader, after a line changed places. */
    moved: (city: string, place: number, total: number) => `${city}: line ${place} of ${total}.`,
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
    addCity: 'Add a city',
    unknownHome: 'We do not know the time zone of your city, so the hours at the top are in UTC.',
    empty: 'Which cities do you talk to?',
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
    newHome: (city: string) => `${city} is your city now.`,
    cannotLead: (city: string) =>
      `We do not know the time zone of ${city}, so it cannot be your city.`,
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
