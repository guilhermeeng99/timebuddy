import type { Language } from '../i18n/language';
import type { SiteMessages } from '../i18n/site.en';
import { daysBetween } from '../time/dates';
import {
  type ClockFormat,
  formatClock,
  formatDate,
  formatDifference,
  formatHour,
  halfOfDay,
} from '../time/format';
import type { LocalHour, Span } from '../time/hours';
import { HOUR, type Zones } from '../time/zones';
import { each, escapeHtml, short } from './html';
import {
  type BoardPlace,
  type BoardRow,
  type LiveBoard,
  longestSpan,
  workSpans,
} from './live-board';
import { dotsHtml, hoursInto, lineHtml, stretchHtml, trackHtml } from './track';

export interface BoardLook {
  zones: Zones;
  text: SiteMessages;
  language: Language;
  clock: ClockFormat;
  /**
   * The present, or null for the example written at build time. The example shows no
   * clock and no red hand: a page that cannot know the hour does not pretend to.
   */
  now: number | null;
}

/** The board of the first screen, as the app draws it. */
export function boardHtml(board: LiveBoard, look: BoardLook): string {
  const { text, now } = look;
  const isVisitor = board.rows[0]?.code === null;
  const liveNote = isVisitor ? text.board.liveNote : text.board.liveNoteElsewhere;
  // The stretch and the comma after it move to the next line together.
  const answer = answerHtml(board, look).replace(
    /<mark>.*<\/mark>,?/,
    '<span class="piece">$&</span>',
  );
  return `<p class="answer">${answer}</p>
<div class="grid-lines">
${rulerHtml(board, look)}
<ul role="list">${each(board.rows, (row) => rowHtml(row, board, look))}</ul>
</div>
<p class="note">${now === null ? text.board.exampleNote : liveNote}</p>`;
}

/** The three clocks beside "Just look". */
export function clocksHtml(rows: readonly BoardPlace[], look: BoardLook, utcInstant: number) {
  return each(rows, (row) => {
    const time = timeHtml(row.zoneId, utcInstant, look);
    return `<li>${time}<span>${escapeHtml(nameOf(row, look.text))}</span></li>`;
  });
}

function answerHtml({ rows, day, meeting }: LiveBoard, look: BoardLook): string {
  const [home] = rows;
  if (!home) return '';
  const { text } = look;
  const whose = whoseTime(home, text);
  const mark = (span: Span) => `<mark>${spanText(span, home.zoneId, look)}</mark>`;
  const shared = longestSpan(meeting);
  if (shared) return text.board.shared(mark(shared), whose);
  return meeting.best
    ? text.board.best(mark(meeting.best), whose, meeting.best.count, rows.length)
    : text.board.best(mark(day), whose, 0, rows.length);
}

function rulerHtml({ rows, day, meeting }: LiveBoard, look: BoardLook): string {
  const [home] = rows;
  if (!home) return '';
  const date =
    look.now === null
      ? ''
      : formatDate(look.zones.localAt(home.zoneId, look.now), look.language, 'long');
  const ticks = each(home.hours, (hour) => tickHtml(hour, meeting.spans, day, look.clock));
  const yellow = each(meeting.spans, (span) => stretchHtml('shared', span, day));
  return `<div class="row ruler"><p class="date">${date}</p>${trackHtml(day, yellow + ticks)}</div>`;
}

/**
 * On a phone there is room for one number in six, plus the one where the yellow
 * begins. A number that would touch that one gives way to it.
 */
function tickHtml(hour: LocalHour, shared: readonly Span[], day: Span, clock: ClockFormat): string {
  const middle = (hour.from + hour.until) / 2;
  const isShared = shared.some(({ from, until }) => hour.from >= from && hour.until <= until);
  const opens = shared.some(({ from }) => hour.from <= from && from < hour.until);
  const crowded = shared.some(({ from }) => !opens && Math.abs(hour.from - from) < 2 * HOUR);
  const always = opens || (hour.hour % 6 === 0 && !crowded);
  const name = `tick${isShared ? ' hit' : ''}${always ? ' always' : ''}`;
  const at = short(hoursInto(day, middle));
  const half = clock === 'h12' ? `<small>${halfOfDay(hour.hour)}</small>` : '';
  return `<span class="${name}" style="--at:${at}">${formatHour(hour.hour, clock)}${half}</span>`;
}

function rowHtml(row: BoardRow, { rows, day, meeting }: LiveBoard, look: BoardLook): string {
  const [home = row] = rows;
  const { text, now } = look;
  const lanes = each(meeting.spans, (span) => stretchHtml('lane', span, day));
  const hand = now === null ? '' : lineHtml('now', now, day);
  const dots = dotsHtml(row.hours, day, look.clock, now);
  const spans = workSpans(row, day).map((span) => spanText(span, home.zoneId, look));
  return `<li class="row"><div class="who"><strong>${escapeHtml(nameOf(row, text))}</strong>
<span>${differenceText(row, home, day, look)}</span>${now === null ? '' : timeHtml(row.zoneId, now, look)}</div>
${trackHtml(day, lanes + hand + dots)}
<span class="sr-only">${text.board.works(spans, whoseTime(home, text))}</span></li>`;
}

const nameOf = ({ code }: BoardPlace, text: SiteMessages): string =>
  code ? text.cities[code] : text.board.you;

const whoseTime = ({ code }: BoardPlace, text: SiteMessages): string =>
  code ? escapeHtml(text.board.cityTime(text.cities[code])) : text.board.yourTime;

/** `+8h30, tomorrow`. Resolved for the instant shown, never kept (rule 2). */
function differenceText(row: BoardRow, home: BoardRow, day: Span, look: BoardLook): string {
  const { zones, text } = look;
  if (row === home) return row.code ? '' : text.board.youNote;
  const at = look.now ?? day.from;
  const minutes = zones.offsetAt(row.zoneId, at) - zones.offsetAt(home.zoneId, at);
  const difference = formatDifference(minutes) ?? text.board.sameHour;
  if (look.now === null) return difference;
  const days = daysBetween(zones.localAt(home.zoneId, at), zones.localAt(row.zoneId, at));
  if (days === 0) return difference;
  return `${difference}, ${days > 0 ? text.board.tomorrow : text.board.yesterday}`;
}

function spanText(
  { from, until }: Span,
  zoneId: string,
  { zones, text, clock }: BoardLook,
): string {
  // On a narrow screen "AM" would go to the next line on its own.
  const read = (at: number) => formatClock(zones.localAt(zoneId, at), clock).replace(' ', '\u00a0');
  return text.board.span(read(from), read(until));
}

/** AM and PM are smaller, so the numbers of every row line up. */
function timeHtml(zoneId: string, utcInstant: number, { zones, clock }: BoardLook): string {
  const [numbers = '', half] = formatClock(zones.localAt(zoneId, utcInstant), clock).split(' ');
  return `<time>${numbers}${half ? ` <small>${half}</small>` : ''}</time>`;
}
