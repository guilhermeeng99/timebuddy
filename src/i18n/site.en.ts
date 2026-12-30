import type { SiteCityCode } from '../site/cities';

/**
 * The landing page in English. Its shape is what `site.pt-BR.ts` must fill. The
 * app's own strings are in `en.ts`.
 */
export const siteEn = {
  meta: {
    title: 'TimeBuddy: find the hour that works for everyone',
    description:
      'A world clock, a comparison and a time zone converter on one screen. See when everyone can talk. Free, with no ads and no account needed.',
    imageAlt:
      'TimeBuddy: when can everyone talk? A row of dots, one per hour, that swell during working hours.',
  },

  /** The link to the page in the other language, in that language. */
  otherLanguage: { name: 'Português', offer: 'Ver em português' },
  open: 'Open TimeBuddy',
  openShort: 'Open the app',
  free: 'Free. No ads, no account needed.',

  hero: {
    title: 'When can everyone talk?',
    body: 'Put your cities on one screen. Each dot is an hour. It swells while people are at work and shrinks while they sleep.',
  },

  board: {
    label: 'The board',
    you: 'You',
    youNote: 'where you are',
    yourTime: 'your time',
    cityTime: (city: string) => `${city} time`,
    span: (from: string, until: string) => `between ${from} and ${until}`,
    shared: (span: string, whose: string) => `Everyone can talk ${span}, ${whose}.`,
    best: (span: string, whose: string, count: number, total: number) =>
      `No hour works for everyone today. The best is ${span}, ${whose}, with ${count} of ${total} cities.`,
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
    title: 'One screen is enough',
    look: {
      title: 'Just look',
      body: 'It is a world clock. Every city shows its time, and a red hand marks now.',
      example: 'An example, on a day in January.',
    },
    pick: {
      title: 'Pick an hour',
      body: 'Now it is a comparison. Tap any dot and see what time that is everywhere, to the minute.',
    },
    type: {
      title: 'Or type it',
      body: 'It converts too. Write “3pm in Lisbon” or “tomorrow 9am in Tokyo” and the whole screen goes there.',
      typed: '3pm in Lisbon',
    },
  },

  dots: {
    title: 'The bigger the dot, the better the hour',
    body: 'One day, with midnight at the top. You read it by size, not by shade.',
    midnight: 'midnight',
    noon: 'noon',
    work: { name: 'At work', body: 'Big, with the hour inside. The best time to call.' },
    edge: { name: 'Almost', body: 'One hour before or after. Somebody is usually around.' },
    off: { name: 'Off work', body: 'Awake, but it is their own time.' },
    night: { name: 'Night', body: 'An empty ring. Let them sleep.' },
    shared: {
      name: 'Works for everyone',
      body: 'Yellow, at the top of the board. It is the first thing you see.',
    },
    hours: 'Nine to five is only where it starts. You set the working hours.',
  },

  care: {
    title: 'Time zones are odd. Leave them to us.',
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
    title: 'Send the time already converted',
    link: 'A link that opens with your cities and the time you picked.',
    text: 'The times as text, ready to paste into a chat.',
    calendar: 'An event for Google Calendar, or an .ics file for any other.',
  },

  keep: {
    title: 'Your cities stay with you',
    browser: 'Keep up to 20, plus your own. They are saved in your browser.',
    account: 'Want them on another device? Sign in with Google, only if you like.',
    choices: 'In English and Portuguese. Light and dark.',
  },

  closing: { title: 'Which cities do you talk to?' },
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

export type SiteMessages = typeof siteEn;
