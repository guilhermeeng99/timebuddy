/** What the sky looks like over a city. Dawn and dusk have the same colours. */
export type Sky = 'night' | 'dusk' | 'day';

/**
 * The sky at a local hour. By the clock and not by the sun, which would need the place and
 * the season: what it has to say is "early", "late" or "the middle of the day".
 *
 * ```ts
 * skyAt(19); // 'dusk'
 * ```
 */
export function skyAt(localHour: number): Sky {
  if (localHour < 6 || localHour >= 20) return 'night';
  return localHour < 8 || localHour >= 18 ? 'dusk' : 'day';
}

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** How people greet each other at a local hour. */
export function partOfDay(localHour: number): PartOfDay {
  if (localHour < 5 || localHour >= 22) return 'night';
  if (localHour < 12) return 'morning';
  return localHour < 18 ? 'afternoon' : 'evening';
}
