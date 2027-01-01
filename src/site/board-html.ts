import { siteText as text } from '../text/site';
import { DEFAULT_WORKING_HOURS, hourBand } from '../time/band';
import { daysBetween } from '../time/dates';
import {
  type ClockFormat,
  formatClock,
  formatDate,
  formatDifference,
  formatHour,
  halfOfDay,
} from '../time/format';
import type { Span } from '../time/hours';
import { MINUTE, type Zones } from '../time/zones';
import { levelHtml } from './art';
import { each, escapeHtml } from './html';
import {
  type BoardPlace,
  type BoardRow,
  type LiveBoard,
  longestSpan,
  workSpans,
} from './live-board';
import { bandAt, STEP } from './pick';
import {
  barsHtml,
  beadHtml,
  gridHtml,
  knobHtml,
  lineHtml,
  placeOf,
  rowsHtml,
  stretchHtml,
  trackHtml,
} from './track';

export interface BoardLook {
  zones: Zones;
  clock: ClockFormat;
  /**
   * The present, or null for the example written at build time. The example shows no
   * clock and no hand: a page that cannot know the hour does not pretend to.
   */
  now: number | null;
  /** The hour somebody picked on the live board. Its clocks show it instead of the present. */
  picked?: number | null;
}

/** The board of the first screen, as the app draws it. */
export function boardHtml(board: LiveBoard, look: BoardLook): string {
  const isVisitor = board.rows[0]?.code === null;
  const liveNote = isVisitor ? text.board.liveNote : text.board.liveNoteElsewhere;
  return `<p class="answer">${answerHtml(board, look)}</p>
${hoursHtml(board, look)}
<p class="note">${look.now === null ? text.board.exampleNote : liveNote}</p>`;
}

/** The ruler and one row for each city, with what crosses them all. */
function hoursHtml(board: LiveBoard, look: BoardLook): string {
  const { rows, day, meeting } = board;
  const { now } = look;
  const lanes = each(meeting.spans, (span) => stretchHtml('lane', span, day));
  // The dark one waits on the present, unseen, so it sets out from there.
  const lines = now === null ? '' : lineHtml('now', now, day) + lineHtml('string', now, day);
  const cities = each(rows, (row) => rowHtml(row, board, look));
  return gridHtml(
    day,
    look.clock,
    `${rulerHtml(board, look)}
${rowsHtml(lanes + lines, cities)}`,
  );
}

/** Cities with their level and a clock: in "Just look" and under the question that is typed. */
export function clocksHtml(rows: readonly BoardPlace[], look: BoardLook, utcInstant: number) {
  return each(rows, (row) => {
    const { hour } = look.zones.localAt(row.zoneId, utcInstant);
    const level = levelHtml(hourBand(hour, DEFAULT_WORKING_HOURS));
    const time = timeHtml(row.zoneId, utcInstant, look);
    return `<li>${level}${time}<span class="city">${escapeHtml(nameOf(row))}</span></li>`;
  });
}

function answerHtml({ rows, day, meeting }: LiveBoard, look: BoardLook): string {
  const [home] = rows;
  if (!home) return '';
  const whose = whoseTime(home);
  const mark = (span: Span) => `<mark>${spanText(span, home.zoneId, look)}</mark>`;
  const { shared, best } = text.board;
  const span = longestSpan(meeting);
  const [lead, rest] = span
    ? [shared.lead, shared.rest(mark(span), whose)]
    : [
        best.lead,
        best.rest(mark(meeting.best ?? day), whose, meeting.best?.count ?? 0, rows.length),
      ];
  // The stretch moves to the next line whole.
  return `<b>${lead}</b> ${rest.replace(/<mark>.*<\/mark>/, '<span class="piece">$&</span>')}`;
}

function rulerHtml(board: LiveBoard, look: BoardLook): string {
  const { rows, day, meeting } = board;
  const [home] = rows;
  if (!home) return '';
  const { now, zones } = look;
  const date = now === null ? '' : formatDate(zones.localAt(home.zoneId, now), 'en', 'long');
  const numbers = `<span class="ticks">${ticksHtml(home, day, look.clock)}</span>`;
  // Each carries its own copy of the numbers, so one half covered in green stays readable.
  const shared = each(meeting.spans, (span) => stretchHtml('shared', span, day, numbers));
  const knob = now === null ? '' : knobHtml(now, text.board.now, day);
  const range = now === null ? '' : rangeHtml(day);
  return `<div class="row ruler"><p class="date">${date}</p><div class="hours">${trackHtml(numbers + shared + knob)}${range}</div></div>`;
}

/**
 * Picks an hour with the keyboard, or with the gestures of a screen reader. Nobody sees it:
 * the knob on the ruler shows what it says, and a mouse or a finger goes to the bars.
 */
const rangeHtml = ({ from, until }: Span): string =>
  `<input type="range" class="range" aria-label="${text.ways.pick.title}" min="0" max="${(until - from - STEP) / MINUTE}" step="${STEP / MINUTE}" />`;

/** On a phone there is room for one number in three, and for one in six in very large letters. */
const ticksHtml = ({ hours }: BoardRow, day: Span, clock: ClockFormat): string =>
  each(hours, (hour) => {
    const rank = hour.hour % 3 ? ' minor' : hour.hour % 6 ? ' third' : '';
    const half = clock === 'h12' ? `<small>${halfOfDay(hour.hour)}</small>` : '';
    return `<span class="tick${rank}" style="${placeOf(hour, day)}">${formatHour(hour.hour, clock)}${half}</span>`;
  });

/** One city: who it is, and its bars. */
function rowHtml(row: BoardRow, board: LiveBoard, look: BoardLook): string {
  const { rows, day, meeting } = board;
  const [home = row] = rows;
  const shown = look.picked ?? look.now;
  const bead = shown === null ? '' : beadHtml(row.hours, day, shown, look.clock);
  // The example is at an hour that works, which is what its sentence talks about.
  const band = bandAt(row.hours, shown ?? longestSpan(meeting)?.from ?? day.from);
  const spans = workSpans(row, day).map((span) => spanText(span, home.zoneId, look));
  return `<li class="row"><div class="who">${levelHtml(band)}<div class="words">${whoHtml(row, home, day, look)}</div></div>
${trackHtml(barsHtml(row.hours, day, look.clock) + bead)}
<span class="sr-only">${text.board.works(spans, whoseTime(home))}</span></li>`;
}

/** Who a row is about, with their clock. Picking an hour writes only this again. */
export function whoHtml(row: BoardRow, home: BoardRow, day: Span, look: BoardLook): string {
  const at = look.picked ?? look.now;
  return `<strong>${escapeHtml(nameOf(row))}</strong>
<span>${differenceText(row, home, day, look)}</span>${at === null ? '' : timeHtml(row.zoneId, at, look)}`;
}

const nameOf = ({ code }: BoardPlace): string => (code ? text.cities[code] : text.board.you);

const whoseTime = ({ code }: BoardPlace): string =>
  code ? escapeHtml(text.board.cityTime(text.cities[code])) : text.board.yourTime;

/** `+8h30, tomorrow`. Resolved for the instant shown, never kept (rule 2). */
function differenceText(row: BoardRow, home: BoardRow, day: Span, look: BoardLook): string {
  const { zones } = look;
  if (row === home) return row.code ? '' : text.board.youNote;
  const at = look.picked ?? look.now ?? day.from;
  const minutes = zones.offsetAt(row.zoneId, at) - zones.offsetAt(home.zoneId, at);
  const difference = formatDifference(minutes) ?? text.board.sameHour;
  if (look.now === null) return difference;
  const days = daysBetween(zones.localAt(home.zoneId, at), zones.localAt(row.zoneId, at));
  if (days === 0) return difference;
  return `${difference}, ${days > 0 ? text.board.tomorrow : text.board.yesterday}`;
}

function spanText({ from, until }: Span, zoneId: string, { zones, clock }: BoardLook): string {
  // On a narrow screen "AM" would go to the next line on its own.
  const read = (at: number) => formatClock(zones.localAt(zoneId, at), clock).replace(' ', '\u00a0');
  return text.board.span(read(from), read(until));
}

/** AM and PM are smaller, so the numbers of every row line up. */
function timeHtml(zoneId: string, utcInstant: number, { zones, clock }: BoardLook): string {
  const [numbers = '', half] = formatClock(zones.localAt(zoneId, utcInstant), clock).split(' ');
  return `<time>${numbers}${half ? ` <small>${half}</small>` : ''}</time>`;
}
