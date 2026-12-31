import type { Theme } from '../preferences/preferences';
import type { ClockFormat } from '../time/format';
import { list } from './app';

/** The texts of what loads after the board. Kept apart, so the board does not wait. */
export const panelText = {
  city: {
    now: (time: string, day: string) => `${time}, ${day}`,
    offset: 'From UTC',
    difference: (home: string) => `From ${home}`,
    nextChange: 'Next clock change',
    noChange: 'None in the next 12 months',
    change: (date: string, forward: boolean, size: string) =>
      `${date}: ${forward ? 'forward' : 'back'}\u00a0${size}`,
    size: (minutes: number) => (minutes % 60 ? `${minutes} min` : `${minutes / 60}h`),
    nickname: 'Name for this line',
    nicknameHint: 'For example, who you talk to there. It stays out of shared links.',
    up: 'Move up',
    down: 'Move down',
    makeHome: 'Make it my city',
    remove: 'Remove from the board',
    replace: 'Choose the city again',
    replaceHint: 'We kept this line because we do not know its time zone. Pick the right city:',
    nothing: (typed: string) => `Nothing found for “${typed}”. Try a city or a country.`,
  },

  home: {
    title: 'Which city is yours?',
    body: 'It leads the board: the hours at the top are its own, and every difference is counted from it.',
    search: 'Look for another city',
    here: 'The time zone of this device',
  },

  settings: {
    title: 'Settings',
    home: 'Your city',
    changeHome: 'Change',
    theme: 'Theme',
    themes: { light: 'Light', dark: 'Dark', system: 'System' } satisfies Record<Theme, string>,
    clock: 'Clock',
    clocks: { h24: '15:00', h12: '3:00 PM' } satisfies Record<ClockFormat, string>,
    seconds: 'Show seconds',
    working: 'Working hours',
    workingHint: 'The same for every city, each on its own clock.',
    from: 'From',
    until: 'to',
    about: 'About',
    zones: (release: string, date: string) => `Time zone rules ${release}, checked on ${date}.`,
    zonesOld: 'That is a while ago, so we also compare your cities with the browser.',
  },

  account: {
    title: 'Account',
    why: 'Sign in to have the same cities on your other devices. You do not need an account to use TimeBuddy.',
    signIn: 'Sign in with Google',
    checking: 'Looking for your account…',
    sync: {
      idle: 'Your cities are saved in your account.',
      syncing: 'Saving…',
      offline: 'No connection. We will save when it comes back.',
      'only-here':
        'Your account was not fully deleted, and your cities may be only in this browser. Delete it again to finish, or change something to keep it.',
      'no-room':
        'This browser is not letting us save, so your last changes are not in your account either.',
      failed: 'We could not save to your account. Your cities are safe in this browser.',
    },
    signOut: 'Sign out',
    signOutHint: 'Your cities leave this browser and stay in your account.',
    unsentTitle: 'Sign out without saving?',
    unsentBody:
      'Your last changes have not reached your account. If you sign out now, they are lost.',
    unsentLeftovers: (cities: string[]) =>
      `You have not added to your board: ${list(cities)}. If you sign out now, this is lost.`,
    unsentConfirm: 'Sign out anyway',
    unsentNotice: 'You are still signed in: something here is not in your account yet.',
    working: 'One moment…',
    remove: 'Delete account',
    removeTitle: 'Delete your account?',
    removeBody:
      'This erases your cities and settings from your account and from this browser. It cannot be undone.',
    removeConfirm: 'Delete for good',
    replaceTitle: 'Replace the cities in this browser?',
    replaceBody: (email: string) =>
      `They belong to another account and may not be saved anywhere else. If you go on as ${email}, they are erased from this browser.`,
    replaceConfirm: 'Erase and go on',
    // No verb here agrees with the city either: see `notice` in app.ts.
    leftovers: (cities: string[]) => `Only this browser had ${list(cities)}.`,
    addLeftovers: 'Add them to my board',
    dismissLeftovers: 'Leave out',
    problem: {
      'popup-blocked':
        'The browser blocked the Google window. Allow pop-ups for this site and try again.',
      'popup-closed': 'The Google window closed before you signed in.',
      offline: 'No connection. Try again when it comes back.',
      unauthorized: 'Google did not allow signing in from this address.',
      'needs-recent-login':
        'To delete the account, Google needs you to sign in again. Try once more.',
      'no-room': 'This browser is not letting us save, so you cannot sign in here.',
      unknown: 'Something went wrong. Try again in a moment.',
    },
  },

  share: {
    title: 'Share',
    now: 'You have not picked an hour, so this uses the present.',
    link: 'Link',
    linkHint: 'It opens with your cities and the hour you picked. Line names stay out.',
    linkHintNow: 'It opens with your cities, showing what time it is when somebody opens it.',
    copyLink: 'Copy link',
    text: 'Text',
    copyText: 'Copy times',
    copied: 'Copied',
    copyFailed: 'The browser did not let us copy. Select the text and copy it yourself.',
    calendar: 'Calendar',
    eventTitle: 'Title',
    eventDefault: 'Meeting',
    duration: 'Length',
    minutes: (minutes: number) =>
      minutes < 60
        ? `${minutes} min`
        : minutes % 60
          ? `${Math.floor(minutes / 60)}h${minutes % 60}`
          : `${minutes / 60}h`,
    google: 'Google Calendar',
    file: '.ics file',
    lineDay: (city: string, time: string, day: string) => `${city}: ${time} (${day})`,
  },
};
