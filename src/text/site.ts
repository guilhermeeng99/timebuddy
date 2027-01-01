import type { SiteCityCode } from '../site/cities';

/**
 * What the landing page says. The app's own texts are in app.ts and panels.ts.
 *
 * A title is in two pieces: the first is written light and the second heavy. The titles and the
 * drawings speak: what stands under them has one short line, or none.
 */
export const siteText = {
  meta: {
    title: 'TimeBuddy: find the hour that works for everyone',
    description:
      'A world clock, a comparison and a time zone converter on one screen. See when everyone can talk. Free, with no ads and no account needed.',
    imageAlt:
      'TimeBuddy: when can everyone talk? The hours of a day drawn as bars, with 3 PM in green.',
  },

  open: 'Open TimeBuddy',
  openShort: 'Open the app',
  free: 'Free. No ads, no account needed.',

  hero: {
    /** One piece for each line of a phone. On a wide screen the last two share a line. */
    title: ['When can', 'everyone', 'talk?'],
    body: 'Your cities on one screen, hour by hour.',
  },

  board: {
    label: 'The board',
    you: 'You',
    youNote: 'where you are',
    now: 'now',
    yourTime: 'your time',
    cityTime: (city: string) => `${city} time`,
    span: (from: string, until: string) => `between ${from} and ${until}`,
    shared: {
      lead: 'Everyone can talk',
      rest: (span: string, whose: string) => `${span} ${whose}.`,
    },
    best: {
      lead: 'No hour works for everyone today.',
      rest: (span: string, whose: string, count: number, total: number) =>
        `The best is ${span} ${whose}, with ${count} of ${total} cities.`,
    },
    works: (spans: string[], whose: string) =>
      `At work ${spans.join(' and ')}, ${whose}, on this day.`,
    sameHour: 'same time',
    yesterday: 'yesterday',
    tomorrow: 'tomorrow',
    liveNote: 'With everyone working 9 to 5.',
    exampleNote: 'An example, on a day in January, with everyone working 9 to 5.',
  },

  ways: {
    title: ['One screen', 'is enough'],
    look: { title: 'Just look', example: 'An example, on a day in January.' },
    pick: {
      title: 'Pick an hour',
      /** Only for a screen reader, from which the drawing is hidden. */
      heard: 'Slide along the day and read what time that is everywhere.',
    },
    type: { title: 'Or type it', typed: '3pm in Lisbon' },
    best: {
      title: 'Or let it choose',
      /** As above. */
      heard: 'One button goes to the best hour for everyone.',
      some: (count: number, total: number) => `${count} of ${total} can talk`,
      all: 'Everyone can talk',
    },
  },

  hours: {
    title: ['The taller the hour,', 'the better'],
    work: { name: 'At work', body: 'Best time to call.' },
    edge: { name: 'Almost', body: 'Just before or after.' },
    off: { name: 'Off work', body: 'Their own time.' },
    night: { name: 'Night', body: 'Let them sleep.' },
    shared: { name: 'Works for everyone' },
    /** How many hours of a day are of one kind. */
    count: (hours: number) => `${hours} <small>hours</small>`,
    yours: 'You set the working hours.',
  },

  care: {
    title: ['Time zones are odd.', 'Leave them to us.'],
    half: {
      title: 'Half hours sit where they belong',
      body: 'Nothing is rounded.',
    },
    change: {
      title: 'Clock changes come with a warning',
      body: 'You see how many days are left.',
    },
    rules: {
      title: 'Time zone rules checked every day',
      body: 'Against IANA, their source.',
    },
  },

  send: {
    title: ['Send the time', 'already converted'],
    link: 'As a link',
    text: 'As text for a chat',
    calendar: 'As a calendar event',
    reply: (time: string) => `${time} here. Make it quick.`,
  },

  keep: {
    title: ['Your cities', 'stay with you'],
    browser: 'Up to 20, saved in your browser',
    account: 'On every device, if you sign in',
    choices: 'Light or dark, 12 or 24 hours',
  },

  closing: { title: ['Which cities', 'do you talk to?'] },
  footer: { label: 'Elsewhere', code: 'Source code' },

  cities: {
    dubai: 'Dubai',
    lisbon: 'Lisbon',
    london: 'London',
    mumbai: 'Mumbai',
    nairobi: 'Nairobi',
    'new-york': 'New York',
    'sao-paulo': 'São Paulo',
    singapore: 'Singapore',
    'st-johns': "St. John's",
    sydney: 'Sydney',
    tokyo: 'Tokyo',
  } as Record<SiteCityCode, string>,
};
