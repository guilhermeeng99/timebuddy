import type { SiteCityCode } from '../site/cities';

/**
 * What the landing page says. The app's own texts are in app.ts and panels.ts.
 *
 * A title is in two pieces: the first is written light and the second heavy.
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
    body: 'Put your cities on one screen and see, hour by hour, when it is a good time to call.',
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
    liveNote: 'Live, from where you are. Here everyone works 9 to 5. In the app, you choose.',
    liveNoteElsewhere: 'Live. Here everyone works 9 to 5. In the app, you choose.',
    exampleNote:
      'An example, on a day in January, with everyone working 9 to 5. In the app, you choose.',
  },

  ways: {
    title: ['One screen', 'is enough'],
    look: {
      title: 'Just look',
      body: 'It is a world clock. Every city has its time, always in sight.',
      example: 'An example, on a day in January.',
    },
    pick: {
      title: 'Pick an hour',
      body: 'Now it is a comparison. Slide along the day and see what time that is everywhere, to the minute.',
    },
    type: {
      title: 'Or type it',
      body: 'It converts too. Write “3pm in Lisbon” or “tomorrow 9am in Tokyo” and the whole screen goes there.',
      typed: '3pm in Lisbon',
    },
    best: {
      title: 'Or let it choose',
      body: 'One button goes to the best hour for everyone.',
      some: (count: number, total: number) => `${count} of ${total} can talk`,
      all: 'Everyone can talk',
    },
  },

  hours: {
    title: ['The taller the hour,', 'the better'],
    body: 'One whole day, with midnight at the top. Point at an hour and see if it is a good one to call.',
    work: { name: 'At work', body: 'The tallest. The best time to call.' },
    edge: { name: 'Almost', body: 'One hour before or after. Somebody is usually around.' },
    off: { name: 'Off work', body: 'Awake, but it is their own time.' },
    night: { name: 'Night', body: 'The lowest. Let them sleep.' },
    shared: {
      name: 'Works for everyone',
      body: 'Green, from the top of the board to the last city.',
    },
    /** How many hours of a day are of one kind. */
    count: (hours: number) => `${hours} <small>hours</small>`,
    yours: 'Nine to five is only where it starts. You set the working hours.',
  },

  care: {
    title: ['Time zones are odd.', 'Leave them to us.'],
    half: {
      title: 'Half hours sit where they belong',
      body: (here: string, there: string) =>
        `When it is ${here} in São Paulo, it is ${there} in Mumbai. So the whole row moves half a step to the side, and nothing is rounded.`,
    },
    change: {
      title: 'Clock changes come with a warning',
      body: 'When a city is about to move its clock, its row tells you how many days are left.',
    },
    rules: {
      title: 'Time zone rules checked every day',
      body: 'Governments change them, sometimes at short notice. Every day we check ours against IANA, the body that keeps them.',
      inUse: (release: string, date: string) => `In use: release ${release}, confirmed on ${date}.`,
    },
  },

  send: {
    title: ['Send the time', 'already converted'],
    link: 'A link that opens with your cities and the time you picked.',
    text: 'The times as text, ready to paste into a chat.',
    calendar: 'An event for Google Calendar, or an .ics file for any other.',
    reply: (time: string) => `${time} here. Make it quick.`,
  },

  keep: {
    title: ['Your cities', 'stay with you'],
    browser: 'Keep up to 20, plus your own. They are saved in your browser.',
    account: 'Want them on another device? Sign in with Google, only if you like.',
    choices: 'Light or dark, with a 12 or 24 hour clock.',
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
