// Small date helpers. Everything is shown in the person's own time zone.

export const DAY = 24 * 60 * 60 * 1000;

export function isoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** "2026-12-18" + "19:30" -> ISO string in local time */
export function at(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm).toISOString();
}

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(undefined, opts);

export const weekday = (d: Date) => fmt({ weekday: 'long' }).format(d);
export const weekdayShort = (d: Date) => fmt({ weekday: 'short' }).format(d);
export const dayMonth = (d: Date) => fmt({ day: 'numeric', month: 'long' }).format(d);
export const monthShort = (d: Date) => fmt({ month: 'short' }).format(d).toUpperCase();
export const clock = (d: Date) => fmt({ hour: '2-digit', minute: '2-digit' }).format(d);

/** "Today", "Tomorrow", "Friday" this week, or "Friday 18 December" further away */
export function dayLabel(d: Date, now = new Date()): string {
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff > 1 && diff < 7) return weekday(d);
  return `${weekday(d)} ${dayMonth(d)}`;
}

export function fromDate(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function ago(iso: string, now = new Date()): string {
  const mins = Math.round((now.getTime() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}
