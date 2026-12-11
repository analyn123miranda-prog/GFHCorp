// GFH Corp unified design system — formatting utilities
// Standard across all three systems: Philippine Peso (₱) currency, DD Mon YYYY
// dates, en-PH number grouping (§4.10). Every module should format money and
// dates through these functions rather than building its own `fmt()` helper,
// so the abbreviation threshold and date shape can never drift apart again.

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function toDate(input: string | Date): Date {
  if (typeof input !== "string") return input;
  // Date-only strings ("2026-09-03") are read as local dates so they never
  // shift a day depending on the viewer's timezone.
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(input);
}

/** Full grouped currency, e.g. formatCurrency(1234567) -> "₱1,234,567". Use in
 *  tables, detail views, and anywhere the exact figure matters. */
export function formatCurrency(amount: number): string {
  return `₱${Math.round(amount).toLocaleString("en-PH")}`;
}

/** Compact currency for KPI cards, chart axis ticks, and dense cells.
 *  Abbreviates at ₱100,000+ ("₱125K") and ₱1,000,000+ ("₱1.2M"); below that,
 *  falls back to the full grouped amount so small figures stay precise. */
let compactEnabled = true;
/** Admin > System Settings > "Compact figures". When off, compact amounts
 *  fall back to the full grouped form everywhere. */
export function setCompactFigures(on: boolean) {
  compactEnabled = on;
}
export function getCompactFigures() {
  return compactEnabled;
}

export function formatCurrencyCompact(amount: number): string {
  if (!compactEnabled) return formatCurrency(amount);
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) return `₱${(amount / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (abs >= 100_000) return `₱${Math.round(amount / 1_000)}K`;
  return formatCurrency(amount);
}

/** Plain grouped number, e.g. formatNumber(48000) -> "48,000". */
export function formatNumber(n: number): string {
  return Math.round(n).toLocaleString("en-PH");
}

/** DD Mon YYYY, e.g. "27 Sep 2026". Falls back to the raw input if unparsable. */
export function formatDate(input: string | Date): string {
  const d = toDate(input);
  if (isNaN(d.getTime())) return String(input);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Long form for page headers, e.g. "Monday, 28 September 2026". */
export function formatDateLong(input: string | Date): string {
  const d = toDate(input);
  if (isNaN(d.getTime())) return String(input);
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

/** DD Mon YYYY, H:MM AM/PM, e.g. "27 Sep 2026, 10:42 AM". */
export function formatDateTime(input: string | Date): string {
  const d = toDate(input);
  if (isNaN(d.getTime())) return String(input);
  let hours = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${formatDate(d)}, ${hours}:${minutes} ${ampm}`;
}

/** "2 min ago" / "3 hr ago" / "5 days ago" for activity feeds and audit logs;
 *  falls back to an absolute date once it's a week or older. */
export function formatRelativeTime(input: string | Date): string {
  const d = toDate(input);
  if (isNaN(d.getTime())) return String(input);
  const diffMin = Math.round((Date.now() - d.getTime()) / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hr ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 7) return `${diffDay} day${diffDay > 1 ? "s" : ""} ago`;
  return formatDate(d);
}

/** Percent with a sign, e.g. formatDelta(12.4) -> "+12.4%", formatDelta(-3) -> "-3%". */
export function formatDelta(pct: number): string {
  const sign = pct > 0 ? "+" : "";
  const rounded = Math.abs(pct % 1) < 0.05 ? Math.round(pct) : Math.round(pct * 10) / 10;
  return `${sign}${rounded}%`;
}
