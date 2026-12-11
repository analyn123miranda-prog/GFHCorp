// Furniture & Decor sales ledger — mock, deterministic (stands in for a future
// Supabase view over `sales_order_lines`, §7). Every Reports and Dashboard
// figure is derived from these daily rows by the selector layer, so changing a
// filter or date range recomputes the KPIs and charts for real.
import { PRODUCTS, type Category, type Collection } from "./catalog";

export const DIVISION = "furniture-and-decor" as const;

export type Channel = "Showroom" | "Trade" | "Online";
export const CHANNELS: Channel[] = ["Showroom", "Trade", "Online"];

export interface LedgerRow {
  date: string; // YYYY-MM-DD
  productId: number;
  category: Category;
  collection: Collection;
  channel: Channel;
  madeToOrder: boolean;
  units: number;
  revenue: number;
  cost: number;
  returned: number; // units returned or damaged after sale (fractional expectation)
  returnCost: number; // returned × unit cost
}

const SHARE: Record<Channel, number> = { Showroom: 0.42, Trade: 0.38, Online: 0.2 };

// Network-wide average units per day, by product id (calibrated so a 30-day
// window is roughly ₱12M of revenue).
const BASE_DAILY: Record<number, number> = {
  1: 0.9, 2: 0.9, 3: 0.7, 4: 0.7, 5: 0.5, 6: 3.2, 7: 1.0, 8: 2.2, 9: 1.4, 10: 3.5, 11: 4.5, 12: 0.5,
  13: 0.9, 14: 0.28, 15: 1.3, 16: 1.6, 17: 0.16, 18: 0.9, 19: 0.6, 20: 4.0, 21: 0.3, 22: 0.18, 23: 0.25,
};

// Month (0-11) at which each category peaks; drives a gentle seasonal wave.
const PEAK_MONTH: Record<Category, number> = {
  "Living Room": 11, // festive season, home refresh
  Bedroom: 4, // moving and wedding season
  Dining: 11,
  Office: 8, // back-to-school and home-office refresh
  Lighting: 10,
  "Decor & Accents": 11,
};

// Fragile or handled-often categories come back more often (returns + damage claims), in % of units.
const RETURN_RATE: Record<Category, number> = { "Living Room": 1.8, Bedroom: 1.4, Dining: 2.0, Office: 1.2, Lighting: 3.0, "Decor & Accents": 3.5 };
export const returnRateFor = (c: Category) => RETURN_RATE[c];

// Showrooms trade hardest at weekends, trade accounts on weekdays.
const WEEKDAY: Record<Channel, number[]> = {
  Showroom: [1.5, 0.8, 0.8, 0.85, 0.85, 1.0, 1.4],
  Trade: [0.3, 1.2, 1.2, 1.2, 1.2, 1.1, 0.6],
  Online: [1.2, 0.95, 0.95, 0.95, 0.95, 1.0, 1.1],
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Ledger from 1 Jan of last year through `today` (so YTD can compare with the
 *  same span of the prior year). Deterministic for a given calendar day. */
export function buildLedger(today: Date): LedgerRow[] {
  const rand = mulberry32(20260101);
  const start = new Date(today.getFullYear() - 1, 0, 1);
  const rows: LedgerRow[] = [];
  let t = 0;
  for (let d = new Date(start); d <= today; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1), t++) {
    const key = dateKey(d);
    const growth = 1 + 0.1 * (t / 365); // ~10% year-on-year growth
    const dow = d.getDay();
    for (const p of PRODUCTS) {
      if (p.status === "Draft") continue; // not released yet
      if (p.discontinuedOn && key >= p.discontinuedOn) continue; // no sales after discontinuation
      const base = BASE_DAILY[p.id] ?? 0.5;
      const season = 1 + 0.18 * Math.cos(((d.getMonth() - PEAK_MONTH[p.category]) / 12) * 2 * Math.PI);
      for (const channel of CHANNELS) {
        const expected = base * SHARE[channel] * season * WEEKDAY[channel][dow] * growth * (0.75 + rand() * 0.5);
        // Low-volume furniture sells a piece or two a day: draw a whole number whose average equals `expected`.
        const whole = Math.floor(expected);
        const units = whole + (rand() < expected - whole ? 1 : 0);
        if (units === 0) continue;
        const price = channel === "Trade" ? p.tradePrice : p.retailPrice;
        const returned = (units * RETURN_RATE[p.category]) / 100;
        rows.push({
          date: key, productId: p.id, category: p.category, collection: p.collection, channel,
          madeToOrder: p.fulfilment === "Made-to-Order", units, revenue: units * price, cost: units * p.costPrice,
          returned, returnCost: returned * p.costPrice,
        });
      }
    }
  }
  return rows;
}
