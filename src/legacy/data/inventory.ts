// Furniture & Decor inventory — units by location (mock data standing in for a
// future Supabase `stock_levels` + `stock_movements` pair, §7). Every stock
// figure in the app is derived from these rows by the selectors in
// data/selectors.ts. Made-to-order pieces hold no stock: they are built per
// order (see production jobs in data/sales.ts).
import { PRODUCTS, type Product } from "./catalog";
import { stampDaysAgo } from "./dates";
import dataset from "./gfhcorp-3yr-dataset.json";

export const DIVISION = "furniture-and-decor" as const;

export type LocationKind = "Warehouse" | "Showroom";
export interface StockLocation {
  id: string;
  code: string;
  name: string;
  kind: LocationKind;
  city: string;
}

export const LOCATIONS: StockLocation[] = [
  { id: "wh-cal", code: "CAL", name: "Calamba Warehouse", kind: "Warehouse", city: "Calamba, Laguna" },
  { id: "wh-man", code: "MAN", name: "Mandaue Warehouse", kind: "Warehouse", city: "Mandaue City, Cebu" },
  { id: "sr-bgc", code: "BGC", name: "BGC Showroom", kind: "Showroom", city: "Taguig, Metro Manila" },
  { id: "sr-ceb", code: "CEB", name: "Cebu Design Showroom", kind: "Showroom", city: "Cebu City" },
];
export const getLocation = (id: string): StockLocation => LOCATIONS.find((l) => l.id === id) ?? LOCATIONS[0];

/** Units of one product held at one location (a shelf, bay or showroom floor). */
export interface StockLevel {
  id: number;
  productId: number;
  locationId: string;
  bin: string;
  qty: number;
}

export type MoveType = "Received" | "Sold" | "Adjusted" | "Damaged" | "Transferred" | "Returned to Supplier";
/** Derived per product from available units (on hand minus units committed to open orders). */
export type StockStatus = "In Stock" | "Low Stock" | "Out of Stock" | "Made-to-Order";

export interface Movement {
  id: number;
  productId: number;
  locationId: string;
  type: MoveType;
  qty: number; // signed: + into the location, − out of it
  date: string; // "YYYY-MM-DD HH:mm"
  user: string;
  note: string;
}

export const STATUSES: StockStatus[] = ["In Stock", "Low Stock", "Out of Stock", "Made-to-Order"];
export const ADJUST_REASONS: { value: MoveType; label: string }[] = [
  { value: "Sold", label: "Sold / dispatched" },
  { value: "Damaged", label: "Damaged" },
  { value: "Returned to Supplier", label: "Return to supplier" },
  { value: "Adjusted", label: "Recount / correction" },
];

export const binFor = (product: Pick<Product, "sku">, locationId: string, n = 1): string => {
  const loc = getLocation(locationId);
  const bay = String(n).padStart(2, "0");
  return loc.kind === "Showroom" ? `${loc.code}-FLOOR-${product.sku.slice(0, 2)}` : `${loc.code}-${product.sku.slice(0, 2)}-${bay}`;
};

// productId → units at [Calamba, Mandaue, BGC showroom, Cebu showroom]
const SEED_UNITS: Record<number, [number, number, number, number]> = {
  1: [5, 3, 1, 1], 2: [6, 4, 1, 0], 3: [6, 3, 1, 0], 4: [7, 4, 0, 1], 5: [3, 2, 1, 0], 6: [30, 20, 4, 4], 7: [4, 2, 2, 1], 8: [14, 10, 2, 2],
  9: [8, 6, 2, 1], 10: [22, 14, 3, 3], 11: [30, 20, 4, 4], 12: [1, 1, 1, 0], 13: [7, 5, 2, 1], 15: [14, 9, 2, 2], 16: [16, 12, 2, 2],
  18: [0, 0, 0, 0], 19: [5, 4, 1, 1], 20: [36, 24, 6, 6], 23: [2, 0, 0, 0],
};

export function seedLevels(): StockLevel[] {
  const rows: StockLevel[] = (dataset.stock_levels ?? []).map((row, idx) => ({
    id: idx + 1,
    productId: row.productId,
    locationId: row.locationId,
    bin: row.bin,
    qty: row.qty,
  }));
  let nextId = rows.length + 1;
  const covered = new Set(rows.map((r) => r.productId));
  for (let idx = 0; idx < PRODUCTS.length; idx++) {
    const p = PRODUCTS[idx];
    if (p.fulfilment !== "In Stock" || covered.has(p.id)) continue;
    const isLow = idx % 4 === 0;
    const defaults = isLow ? [2, 1, 0, 0] : [18, 12, 6, 4];
    LOCATIONS.forEach((loc, i) => {
      rows.push({
        id: nextId++,
        productId: p.id,
        locationId: loc.id,
        bin: binFor(p, loc.id, ((p.id + i) % 6) + 1),
        qty: defaults[i] ?? 8,
      });
    });
  }
  return rows;
}

const m = (id: number, productId: number, locationId: string, type: MoveType, qty: number, ago: number, time: string, user: string, note: string): Movement => ({
  id, productId, locationId, type, qty, date: stampDaysAgo(ago, time), user, note,
});

// References to PO-/SO- numbers below match data/procurement.ts and data/sales.ts.
export function seedMovements(): Movement[] {
  return [
    m(1, 1, "wh-cal", "Received", 8, 14, "09:10", "Miguel Aquino", "PO-7818 — Mandaue Upholstery Co."),
    m(2, 1, "wh-cal", "Sold", -2, 9, "13:20", "Joel Padilla", "SO-9188 — Habi Living Boutique"),
    m(3, 1, "sr-bgc", "Transferred", 1, 7, "10:00", "Miguel Aquino", "Floor model moved from Calamba Warehouse"),
    m(4, 2, "wh-cal", "Received", 8, 11, "08:40", "Miguel Aquino", "PO-7820 — Mandaue Upholstery Co."),
    m(5, 2, "wh-cal", "Sold", -3, 6, "15:30", "Joel Padilla", "SO-9192 — Forma Filipina Studio"),
    m(6, 3, "wh-cal", "Received", 8, 12, "09:00", "Miguel Aquino", "PO-7819 — Negros Woodcraft Inc."),
    m(7, 3, "wh-cal", "Sold", -2, 5, "11:15", "Joel Padilla", "SO-9195 — Casa Verano Interiors"),
    m(8, 4, "wh-man", "Received", 6, 13, "08:30", "Miguel Aquino", "PO-7819 — Negros Woodcraft Inc."),
    m(9, 5, "wh-cal", "Received", 6, 16, "10:20", "Miguel Aquino", "PO-7817 — Pampanga Steel & Wood Works"),
    m(10, 5, "wh-cal", "Sold", -2, 4, "14:00", "Joel Padilla", "SO-9198 — Ramon & Bea Villareal"),
    m(11, 5, "wh-man", "Damaged", -1, 10, "09:45", "Miguel Aquino", "Tabletop chipped in transit — held for supplier claim"),
    m(12, 6, "wh-man", "Received", 40, 15, "09:00", "Miguel Aquino", "PO-7817 — Pampanga Steel & Wood Works"),
    m(13, 6, "wh-cal", "Sold", -24, 8, "13:00", "Joel Padilla", "SO-9186 — Casa Verano Interiors (hotel project)"),
    m(14, 7, "wh-cal", "Received", 10, 18, "08:50", "Miguel Aquino", "PO-7812 — Capiz Lumina Crafts"),
    m(15, 7, "sr-bgc", "Transferred", 2, 9, "10:30", "Miguel Aquino", "Showroom display update"),
    m(16, 7, "wh-cal", "Sold", -6, 3, "16:10", "Joel Padilla", "SO-9200 — Studio Alon Design"),
    m(17, 8, "wh-cal", "Received", 24, 18, "09:15", "Miguel Aquino", "PO-7812 — Capiz Lumina Crafts"),
    m(18, 8, "wh-cal", "Sold", -10, 7, "11:45", "Joel Padilla", "SO-9190 — Studio Verde Interiors"),
    m(19, 9, "wh-cal", "Received", 12, 18, "09:20", "Miguel Aquino", "PO-7812 — Capiz Lumina Crafts"),
    m(20, 10, "wh-cal", "Received", 30, 17, "10:00", "Miguel Aquino", "PO-7815 — Vigan Burnay Ceramics"),
    m(21, 10, "wh-cal", "Sold", -8, 6, "12:30", "Joel Padilla", "SO-9194 — Bahay Kubo Furnishings"),
    m(22, 10, "wh-man", "Damaged", -2, 12, "08:40", "Miguel Aquino", "Cracked in handling — written off"),
    m(23, 11, "wh-cal", "Received", 30, 17, "10:05", "Miguel Aquino", "PO-7815 — Vigan Burnay Ceramics"),
    m(24, 12, "wh-cal", "Received", 4, 21, "09:30", "Miguel Aquino", "PO-7809 — Romblon Stone & Brass Works"),
    m(25, 12, "wh-cal", "Sold", -2, 5, "10:10", "Joel Padilla", "SO-9196 — Atelier Sampaguita"),
    m(26, 13, "wh-cal", "Received", 8, 13, "08:55", "Miguel Aquino", "PO-7818 — Mandaue Upholstery Co."),
    m(27, 13, "wh-cal", "Sold", -3, 6, "14:20", "Joel Padilla", "SO-9192 — Forma Filipina Studio"),
    m(28, 15, "wh-cal", "Received", 15, 19, "09:40", "Miguel Aquino", "PO-7814 — Pampanga Steel & Wood Works"),
    m(29, 15, "wh-cal", "Sold", -6, 10, "13:10", "Joel Padilla", "SO-9184 — Harbourfront Living (corporate)"),
    m(30, 16, "wh-man", "Received", 20, 19, "09:45", "Miguel Aquino", "PO-7814 — Pampanga Steel & Wood Works"),
    m(31, 16, "wh-man", "Sold", -8, 10, "13:15", "Joel Padilla", "SO-9184 — Harbourfront Living (corporate)"),
    m(32, 18, "wh-cal", "Received", 6, 25, "10:00", "Miguel Aquino", "PO-7809 — Romblon Stone & Brass Works"),
    m(33, 18, "wh-cal", "Sold", -5, 12, "11:30", "Joel Padilla", "SO-9182 — Habi Living Boutique"),
    m(34, 18, "sr-bgc", "Sold", -1, 2, "15:05", "Trina Salcedo", "Showroom walk-in sale"),
    m(35, 19, "wh-cal", "Received", 6, 12, "09:05", "Miguel Aquino", "PO-7819 — Negros Woodcraft Inc."),
    m(36, 19, "wh-cal", "Sold", -2, 5, "12:00", "Joel Padilla", "SO-9195 — Casa Verano Interiors"),
    m(37, 20, "wh-cal", "Received", 60, 22, "09:00", "Miguel Aquino", "PO-7816 — Iloilo Hablon Weavers Cooperative"),
    m(38, 20, "wh-cal", "Sold", -18, 6, "11:00", "Joel Padilla", "SO-9190 — Studio Verde Interiors"),
    m(40, 10, "wh-cal", "Received", 20, 2, "09:30", "Miguel Aquino", "PO-7823 — Vigan Burnay Ceramics"),
    m(41, 11, "wh-cal", "Received", 20, 2, "09:35", "Miguel Aquino", "PO-7823 — Vigan Burnay Ceramics"),
    m(39, 23, "wh-cal", "Adjusted", -3, 30, "10:00", "Miguel Aquino", "Recount — remaining units after discontinuation"),
  ];
}
