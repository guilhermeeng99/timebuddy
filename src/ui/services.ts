import { createContext, useContext, useSyncExternalStore } from 'react';
import { type Board, savedName } from '../board/board';
import type { BoardStore } from '../board/board-store';
import { en, type Messages } from '../i18n/en';
import { type Language, pickLanguage } from '../i18n/language';
import { ptBR } from '../i18n/pt-BR';
import type { Preferences } from '../preferences/preferences';
import type { PreferencesStore } from '../preferences/preferences-store';
import type { Account, AccountState } from '../sync/account';
import type { Clock } from '../time/clock';
import { fromIsoDate, toIsoDate } from '../time/dates';
import { dayOf, type LocalHour, localHours, type Meeting, sharedHours } from '../time/hours';
import { zones } from '../time/zone-table';
import type { CalendarDate } from '../time/zones';
import type { Moment } from './moment';
import type { View, ViewStore } from './view';

/** Everything that lives outside React. Created once, in main.tsx. */
export interface Services {
  clock: Clock;
  board: BoardStore;
  preferences: PreferencesStore;
  account: Account;
  moment: Moment;
  view: ViewStore;
}

export const ServicesContext = createContext<Services | null>(null);

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('ServicesContext has no value');
  return services;
}

export function useView<T>(select: (view: View) => T): T {
  const { view } = useServices();
  return useSyncExternalStore(view.subscribe, () => select(view.getState()));
}

export function usePreferences(): Preferences {
  const { preferences } = useServices();
  return useSyncExternalStore(preferences.subscribe, preferences.getState);
}

export function useAccount(): AccountState {
  const { account } = useServices();
  return useSyncExternalStore(account.subscribe, account.getState);
}

export const languageOf = ({ language }: Preferences): Language =>
  language ?? pickLanguage(navigator.languages);

export const useLanguage = (): Language => languageOf(usePreferences());

/** For dates: somebody in London reads "30 Dec", and in Chicago "Dec 30". */
export function useLocale(): string {
  const language = useLanguage();
  if (language !== 'en') return language;
  return navigator.languages.find((tag) => tag.toLowerCase().startsWith('en')) ?? language;
}

export const messages: Record<Language, Messages> = { en, 'pt-BR': ptBR };

export const useText = (): Messages => messages[useLanguage()];

/** The person's own board, whatever is on the screen. */
export function useOwnBoard() {
  const { board } = useServices();
  return useSyncExternalStore(board.subscribe, board.getState);
}

/** The board on the screen: a shared one while it is being previewed. */
export function useBoard(): Board {
  const own = useOwnBoard();
  return useView(({ preview }) => preview)?.board ?? own.board;
}

/** The present, to the minute, or to the second when the person wants seconds. */
export function useNow(): number {
  const { clock } = useServices();
  return useSyncExternalStore(clock.subscribe, clock.now);
}

/** The chosen instant, or null while the screen follows the present. */
export function useChosen(): number | null {
  const { moment } = useServices();
  return useSyncExternalStore(moment.subscribe, moment.chosen);
}

export function useInstant(): number {
  const { moment } = useServices();
  return useSyncExternalStore(moment.subscribe, moment.instant);
}

/** The zone of the hours at the top. UTC stands in for a home we know nothing about. */
export function useGridZone(): string {
  const { zoneId } = useBoard().home;
  return zones.has(zoneId) ? zoneId : 'UTC';
}

/** Whose hours those are, for a sentence. Never the name of a home nobody can place. */
export function useGridName(): string {
  const { home } = useBoard();
  const language = useLanguage();
  return zones.has(home.zoneId) ? savedName(home, language) : 'UTC';
}

const dateIn = (zoneId: string, utcInstant: number) => toIsoDate(zones.localAt(zoneId, utcInstant));

function readDate(isoDate: string): CalendarDate {
  const date = fromIsoDate(isoDate);
  if (!date) throw new RangeError(`not a date: ${isoDate}`);
  return date;
}

/** Today in the home city. Its readers wake up once a day, at midnight. */
export function useToday(): CalendarDate {
  const { clock } = useServices();
  const zoneId = useGridZone();
  return readDate(useSyncExternalStore(clock.subscribe, () => dateIn(zoneId, clock.now())));
}

/** The date on the board. Its readers wake up when the date changes, not the hour. */
export function useShownDate(): CalendarDate {
  const { moment } = useServices();
  const zoneId = useGridZone();
  return readDate(useSyncExternalStore(moment.subscribe, () => dateIn(zoneId, moment.instant())));
}

export interface ShownDay {
  date: CalendarDate;
  from: number;
  until: number;
}

export function useShownDay(): ShownDay {
  const date = useShownDate();
  return { date, ...dayOf(zones, useGridZone(), date) };
}

/** When everybody on the board can talk, on the day it shows. */
export function useMeeting(): { meeting: Meeting; total: number } {
  const board = useBoard();
  const day = useShownDay();
  const { workingHours } = usePreferences();
  const rows: LocalHour[][] = [board.home, ...board.cities]
    .filter(({ zoneId }) => zones.has(zoneId))
    .map(({ zoneId }) => localHours(zones, zoneId, day, workingHours));
  return { meeting: sharedHours(rows, day), total: rows.length };
}
