import { MINUTE } from '../time/zones';

export interface CalendarEvent {
  title: string;
  details: string;
  utcInstant: number;
  minutes: number;
}

/** `20270304T150000Z`: both calendars take the instant in UTC, so no zone is sent. */
const stamp = (utcInstant: number) =>
  new Date(utcInstant).toISOString().replace(/[-:]|\.\d{3}/g, '');

export function googleCalendarUrl({ title, details, utcInstant, minutes }: CalendarEvent): string {
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    details,
    dates: `${stamp(utcInstant)}/${stamp(utcInstant + minutes * MINUTE)}`,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

const escapeText = (text: string) =>
  text.replace(/[\\;,]/g, (symbol) => `\\${symbol}`).replace(/\r?\n/g, '\\n');

/** Lines hold at most 75 bytes; a longer one goes on in the next, after a space. */
function foldLine(line: string): string {
  const bytes = new TextEncoder();
  const lines = [''];
  for (const symbol of line) {
    const last = lines.length - 1;
    const room = last ? 74 : 75;
    if (bytes.encode(`${lines[last]}${symbol}`).length > room) lines.push(symbol);
    else lines[last] += symbol;
  }
  return lines.join('\r\n ');
}

/** The text of an .ics file, which every calendar app opens (RFC 5545). */
export function icsFile(event: CalendarEvent, createdAt: number): string {
  const { title, details, utcInstant, minutes } = event;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TimeBuddy//EN',
    'BEGIN:VEVENT',
    `UID:${stamp(utcInstant)}-${stamp(createdAt)}@timebuddy`,
    `DTSTAMP:${stamp(createdAt)}`,
    `DTSTART:${stamp(utcInstant)}`,
    `DTEND:${stamp(utcInstant + minutes * MINUTE)}`,
    `SUMMARY:${escapeText(title)}`,
    `DESCRIPTION:${escapeText(details)}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ]
    .map(foldLine)
    .join('\r\n');
}
