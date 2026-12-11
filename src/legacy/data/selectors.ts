// Selector layer for Furniture & Decor — every derived stock, order and alert
// figure in the app comes from these functions over the shared store state, so
// Products, Inventory, Procurement, Sales, Reports and the Dashboard can never
// disagree. A Supabase view or RPC would take these over later.
import type { Product } from "./catalog";
import { LOCATIONS, type StockLevel, type StockStatus } from "./inventory";
import type { PurchaseOrder } from "./procurement";
import { SUPPLIERS, SUPPLIER_CERTIFICATIONS } from "./procurement";
import { promisedReady, type SalesOrder } from "./sales";
import { daysUntil } from "./dates";
import { formatNumber } from "../design-system/format";

/** Orders in these states hold stock aside (reserved) but have not yet taken it out of the building. */
const RESERVING: SalesOrder["status"][] = ["Pending", "Confirmed", "In Production"];
/** Open POs whose units are on their way into stock. */
const INBOUND: PurchaseOrder["status"][] = ["Draft", "Sent", "Confirmed"];

export const onHand = (levels: StockLevel[], productId: number) => levels.filter((l) => l.productId === productId).reduce((s, l) => s + l.qty, 0);
export const onHandAt = (levels: StockLevel[], productId: number, locationId: string) => levels.filter((l) => l.productId === productId && l.locationId === locationId).reduce((s, l) => s + l.qty, 0);

/** Units of a stocked product promised to open orders that have not been picked yet. */
export function reservedQty(orders: SalesOrder[], productId: number): number {
  return orders.filter((o) => RESERVING.includes(o.status)).reduce((s, o) => s + o.items.filter((l) => l.productId === productId && !l.madeToOrder).reduce((a, l) => a + l.qty, 0), 0);
}

/** Made-to-order units currently committed to the workshop (orders not yet ready). */
export function inProductionQty(orders: SalesOrder[], productId: number): number {
  return orders.filter((o) => RESERVING.includes(o.status)).reduce((s, o) => s + o.items.filter((l) => l.productId === productId && l.madeToOrder).reduce((a, l) => a + l.qty, 0), 0);
}

/** Units free to promise to a new order: on hand minus reserved. Never below zero for display. */
export const availableQty = (levels: StockLevel[], orders: SalesOrder[], productId: number) => Math.max(0, onHand(levels, productId) - reservedQty(orders, productId));

/** Units on the way in from open, non-production purchase orders. */
export function onOrderQty(pos: PurchaseOrder[], productId: number): number {
  return pos.filter((p) => !p.orderRef && INBOUND.includes(p.status)).reduce((s, p) => s + p.items.filter((l) => l.productId === productId).reduce((a, l) => a + l.qty, 0), 0);
}

export function stockStatus(p: Product, levels: StockLevel[], orders: SalesOrder[]): StockStatus {
  if (p.fulfilment === "Made-to-Order") return "Made-to-Order";
  const avail = availableQty(levels, orders, p.id);
  if (avail <= 0) return "Out of Stock";
  if (avail < p.reorderLevel) return "Low Stock";
  return "In Stock";
}

export const stockValue = (p: Product, levels: StockLevel[]) => onHand(levels, p.id) * p.costPrice;

export const locationTotals = (levels: StockLevel[], products: Product[]) =>
  LOCATIONS.map((loc) => {
    const rows = levels.filter((l) => l.locationId === loc.id && l.qty > 0);
    return { loc, units: rows.reduce((s, l) => s + l.qty, 0), value: rows.reduce((s, l) => s + l.qty * (products.find((p) => p.id === l.productId)?.costPrice ?? 0), 0) };
  });

// ─── Reorder suggestions ────────────────────────────────────────────────
export interface ReorderSuggestion {
  productId: number;
  name: string;
  sku: string;
  qty: number; // available
  reorderLevel: number;
  onOrder: number;
  suggestedQty: number;
  supplier: string;
  supplierId: number;
  unitCost: number;
}

/** Active, stocked products whose available stock is below reorder level. The
 *  suggested quantity tops availability back up to twice the reorder level
 *  (rounded up to an even number of pieces). Made-to-order products never reorder. */
export function reorderSuggestions(products: Product[], levels: StockLevel[], orders: SalesOrder[], pos: PurchaseOrder[]): ReorderSuggestion[] {
  return products
    .filter((p) => p.status === "Active" && p.fulfilment === "In Stock")
    .map((p) => ({ p, qty: availableQty(levels, orders, p.id) }))
    .filter(({ p, qty }) => qty < p.reorderLevel)
    .map(({ p, qty }) => {
      const supplier = SUPPLIERS.find((s) => s.id === p.supplierId)!;
      return {
        productId: p.id, name: p.name, sku: p.sku, qty, reorderLevel: p.reorderLevel, onOrder: onOrderQty(pos, p.id),
        suggestedQty: Math.max(2, Math.ceil((p.reorderLevel * 2 - qty) / 2) * 2),
        supplier: supplier.name, supplierId: supplier.id, unitCost: p.costPrice,
      };
    })
    .sort((a, c) => a.qty / a.reorderLevel - c.qty / c.reorderLevel);
}

// ─── Production jobs (made-to-order) ────────────────────────────────────
export const productionPOs = (pos: PurchaseOrder[], orderNumber: string) => pos.filter((p) => p.orderRef === orderNumber);
/** Production is finished when every production PO for the order has been received. */
export const productionDone = (pos: PurchaseOrder[], orderNumber: string) => {
  const list = productionPOs(pos, orderNumber);
  return list.length > 0 && list.every((p) => p.status === "Received" || p.status === "Closed");
};

/** Days past the promised finish date for an order still in production; 0 if on time. */
export function productionLateDays(o: SalesOrder): number {
  if (o.status !== "In Production") return 0;
  const due = promisedReady(o);
  return due ? Math.max(0, -daysUntil(due)) : 0;
}
export const inProduction = (orders: SalesOrder[]) => orders.filter((o) => o.status === "In Production");
export const delayedProduction = (orders: SalesOrder[]) => inProduction(orders).filter((o) => productionLateDays(o) > 0);

// ─── Alerts (Dashboard panel + notification bell) ───────────────────────
export interface Alert {
  id: string;
  kind: "Stock" | "Production" | "Delivery" | "PO" | "Supplier";
  title: string;
  ref: string;
  note: string;
  severity: "red" | "amber";
  label: string;
  rank: number;
}

export function buildAlerts(products: Product[], levels: StockLevel[], orders: SalesOrder[], pos: PurchaseOrder[]): Alert[] {
  const out: Alert[] = [];
  for (const r of reorderSuggestions(products, levels, orders, pos)) {
    const out0 = r.qty <= 0;
    const critical = r.qty < r.reorderLevel * 0.3;
    out.push({
      id: `s${r.productId}`, kind: "Stock", title: r.name, ref: r.sku, severity: out0 || critical ? "red" : "amber",
      label: out0 ? "Out of stock" : critical ? "Critical" : "Low stock", rank: out0 ? 1 : critical ? 2 : 6,
      note: `${formatNumber(r.qty)} available against a reorder level of ${formatNumber(r.reorderLevel)}${r.onOrder > 0 ? `; ${formatNumber(r.onOrder)} already on order` : ""}.`,
    });
  }
  for (const o of delayedProduction(orders)) {
    const late = productionLateDays(o);
    const po = productionPOs(pos, o.orderNumber)[0];
    out.push({
      id: `p${o.id}`, kind: "Production", title: `${o.orderNumber} · ${o.customerName}`, ref: po?.poNumber ?? "Production", severity: "red", label: "Production delayed", rank: 0,
      note: `Made-to-order build is ${late} day${late > 1 ? "s" : ""} past its promised date${po ? ` (${po.supplierName})` : ""}. Contact the workshop and update the customer.`,
    });
  }
  for (const p of pos) {
    if (p.orderRef || (p.status !== "Sent" && p.status !== "Confirmed")) continue;
    const late = -daysUntil(p.expectedDelivery);
    if (late > 0) out.push({ id: `o${p.id}`, kind: "PO", title: p.poNumber, ref: p.supplierName, severity: "amber", label: "PO overdue", rank: 4, note: `Expected ${late} day${late > 1 ? "s" : ""} ago and not yet received.` });
  }
  for (const o of orders) {
    if (o.status === "Delivered" || o.status === "Paid") continue;
    const d = daysUntil(o.deliveryDate);
    if (o.status === "Ready" && d < 0) out.push({ id: `d${o.id}`, kind: "Delivery", title: `${o.orderNumber} · ${o.customerName}`, ref: o.zone, severity: "red", label: "Delivery overdue", rank: 3, note: `Ready for dispatch and ${-d} day${-d > 1 ? "s" : ""} past its delivery date.` });
    else if (o.status === "Ready" && d <= 1) out.push({ id: `d${o.id}`, kind: "Delivery", title: `${o.orderNumber} · ${o.customerName}`, ref: o.zone, severity: "amber", label: d === 0 ? "Delivery today" : "Delivery tomorrow", rank: 5, note: `${o.deliveryMethod} to ${o.zone}${o.assembly ? " with assembly" : ""}${o.installation ? " and installation" : ""}.` });
  }
  for (const s of SUPPLIERS) {
    for (const c of SUPPLIER_CERTIFICATIONS[s.id] ?? []) {
      const d = daysUntil(c.validUntil);
      if (d < 0) out.push({ id: `c${s.id}-${c.name}`, kind: "Supplier", title: s.name, ref: c.name, severity: "red", label: "Document expired", rank: 2, note: `${c.name} lapsed ${-d} day${-d > 1 ? "s" : ""} ago. Hold new purchase orders until it is renewed.` });
      else if (d <= 60) out.push({ id: `c${s.id}-${c.name}`, kind: "Supplier", title: s.name, ref: c.name, severity: "amber", label: "Expiring soon", rank: 7, note: `${c.name} expires in ${d} days. Ask the supplier for the renewed copy.` });
    }
  }
  return out.sort((a, b) => a.rank - b.rank);
}
