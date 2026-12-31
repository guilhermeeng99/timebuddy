import { asFields, type Fields, oneOf } from '../storage/storage';
import { areWorkingHoursValid, DEFAULT_WORKING_HOURS, type WorkingHours } from '../time/band';
import type { ClockFormat } from '../time/format';

export type Theme = 'light' | 'dark' | 'system';

export interface Preferences {
  theme: Theme;
  clock: ClockFormat;
  workingHours: WorkingHours;
  showSeconds: boolean;
}

export const THEMES = ['light', 'dark', 'system'] as const satisfies readonly Theme[];
export const CLOCKS = ['h24', 'h12'] as const satisfies readonly ClockFormat[];

/** What somebody who never opened the settings gets. Only the clock depends on them. */
export const defaultPreferences = (locale: string): Preferences => ({
  theme: 'light',
  clock: usesTwelveHours(locale) ? 'h12' : 'h24',
  workingHours: DEFAULT_WORKING_HOURS,
  showSeconds: false,
});

function usesTwelveHours(locale: string): boolean {
  try {
    return new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions().hour12 === true;
  } catch {
    return false;
  }
}

/**
 * Reads stored preferences. A field that makes no sense costs only itself, and one that is
 * no setting any more, such as the `language` of the first version, is left behind.
 */
export function readPreferences(value: unknown, defaults: Preferences): Preferences {
  const fields: Fields = asFields(value) ?? {};
  return {
    theme: oneOf(fields.theme, THEMES) ?? defaults.theme,
    clock: oneOf(fields.clock, CLOCKS) ?? defaults.clock,
    workingHours: readWorkingHours(fields.workingHours) ?? defaults.workingHours,
    showSeconds: fields.showSeconds === true,
  };
}

/** Both ends or nothing: half a window is worse than the default one. */
export function readWorkingHours(value: unknown): WorkingHours | null {
  const { start, end } = asFields(value) ?? {};
  if (typeof start !== 'number' || typeof end !== 'number') return null;
  return areWorkingHoursValid({ start, end }) ? { start, end } : null;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Joins the choices made here with the account's: each setting changed here since
 * `base` stays, and the others follow the account.
 */
export function mergePreferences(
  base: Preferences,
  mine: Preferences,
  theirs: Preferences,
): Preferences {
  const pick = <K extends keyof Preferences>(key: K): Preferences[K] =>
    same(base[key], mine[key]) ? theirs[key] : mine[key];
  return {
    theme: pick('theme'),
    clock: pick('clock'),
    workingHours: pick('workingHours'),
    showSeconds: pick('showSeconds'),
  };
}
