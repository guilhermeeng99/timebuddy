import type { HourBand } from '../time/band';

/** What is drawn on the tiles and says nothing: nobody hears about it from a screen reader. */

interface LevelLook {
  /** Its place among others that stand in a row, for the stylesheet. */
  at?: number;
  name?: string;
  /** What is written on its bar. */
  words?: string;
}

/**
 * How good the hour is, as one bar: as tall and as full as that kind of hour on the board. The
 * bar itself is drawn in src/ui/level.css.
 *
 * ```ts
 * levelHtml('night'); // '<span class="level" data-band="night" …'
 * ```
 */
export function levelHtml(band: HourBand, { at, name, words = '' }: LevelLook = {}): string {
  const place = at === undefined ? '' : ` style="--at:${at}"`;
  return `<span class="level${name ? ` ${name}` : ''}" data-band="${band}"${place} aria-hidden="true">${words}</span>`;
}

const ICONS = {
  link: 'M10 14l4-4M9 7l1.5-1.5a4 4 0 0 1 6 6L15 13M15 17l-1.5 1.5a4 4 0 0 1-6-6L9 11',
  text: 'M5 7h14M5 12h14M5 17h8',
  calendar: 'M5 7h14v12H5zM5 11h14M9 4v4M15 4v4',
  browser: 'M4 6h16v12H4zM4 10h16',
  account: 'M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5',
  choices: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 4v16M12 8h6.8M12 12h8M12 16h6.8',
  go: 'M5 12h14M13 6l6 6-6 6',
} as const;

export const iconHtml = (name: keyof typeof ICONS): string =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
