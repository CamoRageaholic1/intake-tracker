/**
 * Local date helpers. The API stores the date and time the user consumed
 * something as plain strings, so everything here is deliberately local time,
 * never UTC. A drink at 11pm should land on that day, not tomorrow.
 */

function pad(n: number): string {
  return n.toString().padStart(2, '0');
}

export function toIso(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayIso(): string {
  return toIso(new Date());
}

export function nowHm(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function shiftIso(iso: string, days: number): string {
  const d = fromIso(iso);
  d.setDate(d.getDate() + days);
  return toIso(d);
}

/** "Today", "Yesterday", or a short weekday and date. */
export function dayLabel(iso: string): string {
  const today = todayIso();
  if (iso === today) return 'Today';
  if (iso === shiftIso(today, -1)) return 'Yesterday';
  return fromIso(iso).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function weekdayLetter(iso: string): string {
  return fromIso(iso).toLocaleDateString(undefined, { weekday: 'narrow' });
}

/** Turns "14:05" into a local-style clock string. */
export function clock(hm: string): string {
  const [h, m] = hm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
