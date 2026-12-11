// Relative-date helpers for mock seed data. Purchase orders, sales orders,
// deliveries, production promises and consultations are dated relative to
// "today" so overdue, delayed and due-soon states stay meaningful whenever the
// prototype is opened (a fixed calendar date would slowly turn every open order
// into an overdue one).

export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** ISO date `n` days from today (negative = in the past). */
export function daysFromToday(n: number): string {
  const t = new Date();
  return isoDate(new Date(t.getFullYear(), t.getMonth(), t.getDate() + n));
}

/** "YYYY-MM-DD HH:mm" stamp `n` days ago at a given time of day. */
export function stampDaysAgo(n: number, time = "09:00"): string {
  return `${daysFromToday(-n)} ${time}`;
}

/** Whole days from today until `iso` (negative = already past). */
export function daysUntil(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date();
  const today = new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  return Math.round((new Date(y, m - 1, d).getTime() - today) / 86_400_000);
}
