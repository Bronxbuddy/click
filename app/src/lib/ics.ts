import type { Gathering } from '../data/types';

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);

/** A calendar file, so a plan works in any calendar app, with or without Click. */
export function icsFor(g: Gathering): string {
  const start = g.start!;
  const end = g.end || new Date(new Date(start).getTime() + 2 * 3600_000).toISOString();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Click//Click app//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${g.id}@click`, `DTSTAMP:${stamp(new Date().toISOString())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(g.title)}`,
    g.place ? `LOCATION:${esc(g.place)}` : '',
    g.description ? `DESCRIPTION:${esc(g.description)}` : '',
    g.url ? `URL:${g.url}` : '',
    'END:VEVENT', 'END:VCALENDAR',
  ].filter(Boolean);
  return lines.join('\r\n');
}

export function downloadIcs(g: Gathering) {
  const blob = new Blob([icsFor(g)], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = g.title.replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.ics';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
