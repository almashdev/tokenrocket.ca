import { icsEscape, icsFold, icsUtc } from '@almash/kit/calendar';

/** An .ics file of all-day events for any calendar app. `end` is the last day of the event; the format wants the day after. */
export function calendarFile(name: string, events: Array<{ uid: string; start: string; end: string; title: string; note?: string }>, stamp: Date = new Date()): string {
  const day = (d: string) => d.replace(/-/g, ''), after = (d: string) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//TokenRocket//Tools//EN', 'CALSCALE:GREGORIAN', icsFold(`X-WR-CALNAME:${icsEscape(name)}`),
    ...events.flatMap((e) => ['BEGIN:VEVENT', `UID:${e.uid}@tokenrocket.ca`, `DTSTAMP:${icsUtc(stamp)}`, `DTSTART;VALUE=DATE:${day(e.start)}`, `DTEND;VALUE=DATE:${day(after(e.end))}`, icsFold(`SUMMARY:${icsEscape(e.title)}`),
      ...(e.note ? [icsFold(`DESCRIPTION:${icsEscape(e.note)}`)] : []), 'TRANSP:TRANSPARENT', 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}
