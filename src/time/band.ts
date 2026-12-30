/** How reachable somebody is at an hour of their own day. Drawn as size and fill. */
export type HourBand = 'work' | 'edge' | 'off' | 'night';

/** From `start` (0 to 23) until `end` (1 to 24). It may cross midnight, as in 22 to 6. */
export interface WorkingHours {
  start: number;
  end: number;
}

export const DEFAULT_WORKING_HOURS: WorkingHours = { start: 9, end: 17 };
const LONGEST_WORKDAY = 16;

export function workingHoursLength({ start, end }: WorkingHours): number {
  const span = end - start;
  return span > 0 ? span : span + 24;
}

export function areWorkingHoursValid({ start, end }: WorkingHours): boolean {
  const inRange = (value: number, low: number, high: number) =>
    Number.isInteger(value) && value >= low && value <= high;
  return (
    inRange(start, 0, 23) &&
    inRange(end, 1, 24) &&
    workingHoursLength({ start, end }) <= LONGEST_WORKDAY
  );
}

/**
 * Classifies a local hour. Working hours are tested before the night on purpose:
 * for someone on a 22 to 6 shift, 23:00 is work, not sleep.
 *
 * ```ts
 * hourBand(8, { start: 9, end: 17 }); // 'edge'
 * ```
 */
export function hourBand(localHour: number, workingHours: WorkingHours): HourBand {
  const length = workingHoursLength(workingHours);
  const isWork = (hour: number) => (hour - workingHours.start + 48) % 24 < length;
  if (isWork(localHour)) return 'work';
  if (isWork(localHour + 1) || isWork(localHour - 1)) return 'edge';
  return localHour >= 23 || localHour < 7 ? 'night' : 'off';
}

/** Whether the hour is good enough to meet: at work, or one hour from it. */
export const isReachable = (band: HourBand): boolean => band === 'work' || band === 'edge';
