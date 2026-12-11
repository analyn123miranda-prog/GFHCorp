// Shared store for Furniture & Decor. Products, stock, sales orders, purchase
// orders, customers and consultations all live here, so a change made in one
// module (receiving a PO, confirming an order, editing a price) is instantly
// visible in every other module and on the Dashboard. It mirrors what Supabase
// tables + realtime subscriptions would provide later: swap the module-level
// `state` for queries and keep the same hook and action names.
import { useSyncExternalStore } from "react";
import { leadTimeDays, type Product, type ProductStatus } from "./catalog";
import { seedLevels, seedMovements, getLocation, binFor, type StockLevel, type Movement, type MoveType } from "./inventory";
import { INITIAL_POS, SUPPLIERS, type PurchaseOrder, type POStatus, type POLineItem } from "./procurement";
import {
  CUSTOMERS, INITIAL_ORDERS, INITIAL_CONSULTATIONS, computeFees, hasMto,
  type Customer, type SalesOrder, type OrderLine, type OrderStatus, type Consultation, type DeliveryMethod, type Zone,
} from "./sales";
import { productionDone, productionPOs } from "./selectors";
import { daysFromToday } from "./dates";

export interface ActivityEvent {
  id: number;
  category: "Order" | "Stock" | "Purchase Order" | "Consultation" | "Product";
  text: string;
  user: string;
  at: string; // ISO local "YYYY-MM-DDTHH:mm"
  notify?: boolean;
}

export interface StoreState {
  products: Product[];
  levels: StockLevel[];
  movements: Movement[];
  orders: SalesOrder[];
  pos: PurchaseOrder[];
  customers: Customer[];
  consultations: Consultation[];
  events: ActivityEvent[];
}

export type Result = { ok: boolean; message: string; tone?: "green" | "amber" | "red" };

let state: StoreState = {
  products: [],
  levels: seedLevels(),
  movements: seedMovements(),
  orders: INITIAL_ORDERS,
  pos: INITIAL_POS,
  customers: CUSTOMERS,
  consultations: INITIAL_CONSULTATIONS,
  events: [],
};
let nextId = 5000;
const listeners = new Set<() => void>();

function set(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
let productsHydrated = false;
export function hydrateProducts(products: Product[]) {
  if (productsHydrated) return;
  state = { ...state, products };
  productsHydrated = true;
}
/** Non-reactive read, for one-off seeding (for example the first notifications). */
export const getStoreState = () => state;

const pad = (n: number) => String(n).padStart(2, "0");
const stamp = () => {
  const n = new Date();
  return `${daysFromToday(0)} ${pad(n.getHours())}:${pad(n.getMinutes())}`;
};
const nowIso = () => stamp().replace(" ", "T");

function ev(category: ActivityEvent["category"], text: string, user: string, notify = false): ActivityEvent {
  return { id: nextId++, category, text, user, at: nowIso(), notify };
}
const withEvent = (e: ActivityEvent) => [...state.events, e];

const numFrom = (s: string) => parseInt(s.replace(/\D/g, ""), 10) || 0;
export const nextOrderNumber = () => `SO-${state.orders.reduce((m, o) => Math.max(m, numFrom(o.orderNumber)), 9100) + 1}`;
export const nextPONumber = () => `PO-${state.pos.reduce((m, p) => Math.max(m, numFrom(p.poNumber)), 7800) + 1}`;

/** Take `qty` units of a product out of stock for an order: warehouses first (largest stock first),
 *  showroom display pieces only as a last resort. Returns the updated levels, the movements and any shortfall. */
function pick(levels: StockLevel[], productId: number, qty: number, note: string, user: string) {
  const rank = (l: StockLevel) => (getLocation(l.locationId).kind === "Warehouse" ? 0 : 1);
  const candidates = levels.filter((l) => l.productId === productId && l.qty > 0).sort((a, b) => rank(a) - rank(b) || b.qty - a.qty);
  let left = qty;
  const take = new Map<number, number>();
  const mvs: Movement[] = [];
  for (const l of candidates) {
    if (left <= 0) break;
    const n = Math.min(l.qty, left);
    take.set(l.id, n);
    left -= n;
    mvs.push({ id: nextId++, productId, locationId: l.locationId, type: "Sold", qty: -n, date: stamp(), user, note });
  }
  return { levels: levels.map((l) => (take.has(l.id) ? { ...l, qty: l.qty - (take.get(l.id) ?? 0) } : l)), movements: mvs, short: left };
}

function addToLocation(levels: StockLevel[], p: Pick<Product, "id" | "sku">, locationId: string, qty: number, bin: string): StockLevel[] {
  const existing = levels.find((l) => l.productId === p.id && l.locationId === locationId);
  if (existing) return levels.map((l) => (l.id === existing.id ? { ...l, qty: l.qty + qty, bin: bin || l.bin } : l));
  return [...levels, { id: nextId++, productId: p.id, locationId, bin: bin || binFor(p, locationId), qty }];
}

export const actions = {
  // ─── Products ─────────────────────────────────────────────────────────
  saveProduct(p: Product, user: string): Product {
    const exists = state.products.some((x) => x.id === p.id);
    const saved = exists ? p : { ...p, id: state.products.reduce((m, x) => Math.max(m, x.id), 0) + 1 };
    set({
      products: exists ? state.products.map((x) => (x.id === p.id ? p : x)) : [...state.products, saved],
      events: withEvent(ev("Product", exists ? `${saved.name} updated` : `${saved.name} added to the catalogue as ${saved.status.toLowerCase()}`, user)),
    });
    return saved;
  },
  importProducts(list: Omit<Product, "id">[], user: string): void {
    let id = state.products.reduce((m, x) => Math.max(m, x.id), 0);
    const added = list.map((p) => ({ ...p, id: ++id }));
    set({ products: [...state.products, ...added], events: withEvent(ev("Product", `${added.length} product${added.length > 1 ? "s" : ""} imported as drafts`, user)) });
  },
  setProductStatus(ids: Set<number>, status: ProductStatus, user: string): void {
    set({
      products: state.products.map((p) => (ids.has(p.id) ? { ...p, status, discontinuedOn: status === "Discontinued" ? daysFromToday(0) : p.discontinuedOn } : p)),
      events: withEvent(ev("Product", `${ids.size} product${ids.size > 1 ? "s" : ""} set to ${status}`, user)),
    });
  },
  deleteProduct(id: number, user: string): void {
    const product = state.products.find((item) => item.id === id);
    set({
      products: state.products.filter((item) => item.id !== id),
      events: product
        ? withEvent(ev("Product", `${product.name} deleted from the catalogue`, user))
        : state.events,
    });
  },

  // ─── Inventory ────────────────────────────────────────────────────────
  /** Book units into a location (showroom delivery, warehouse receipt, returned goods). */
  receiveStock(a: { productId: number; locationId: string; qty: number; bin: string; ref: string; user: string }): void {
    const p = state.products.find((x) => x.id === a.productId)!;
    const mv: Movement = { id: nextId++, productId: a.productId, locationId: a.locationId, type: "Received", qty: a.qty, date: stamp(), user: a.user, note: a.ref ? `Goods-in: ${a.ref}` : "Goods-in" };
    set({
      levels: addToLocation(state.levels, p, a.locationId, a.qty, a.bin),
      movements: [...state.movements, mv],
      events: withEvent(ev("Stock", `${a.qty} × ${p.name} received into ${getLocation(a.locationId).name}`, a.user)),
    });
  },

  /** Take units out of (or correct) the stock held at one location. `qty` is always positive. */
  adjustLevel(a: { levelId: number; qty: number; direction: "add" | "remove"; type: MoveType; note: string; user: string }): void {
    const target = state.levels.find((l) => l.id === a.levelId);
    if (!target) return;
    const delta = a.direction === "add" ? a.qty : -Math.min(a.qty, target.qty);
    const mv: Movement = { id: nextId++, productId: target.productId, locationId: target.locationId, type: a.direction === "add" ? "Adjusted" : a.type, qty: delta, date: stamp(), user: a.user, note: a.note };
    const p = state.products.find((x) => x.id === target.productId);
    set({
      levels: state.levels.map((l) => (l.id === a.levelId ? { ...l, qty: Math.max(0, l.qty + delta) } : l)),
      movements: [...state.movements, mv],
      events: a.direction === "remove" && (a.type === "Damaged" || a.type === "Returned to Supplier") ? withEvent(ev("Stock", `${Math.abs(delta)} × ${p?.name ?? "item"} ${a.type === "Damaged" ? "written off as damaged" : "returned to supplier"} at ${getLocation(target.locationId).name}`, a.user)) : state.events,
    });
  },

  /** Move units between locations, for example warehouse to showroom floor. */
  transfer(a: { productId: number; fromId: string; toId: string; qty: number; user: string }): Result {
    const from = state.levels.find((l) => l.productId === a.productId && l.locationId === a.fromId);
    const p = state.products.find((x) => x.id === a.productId)!;
    if (!from || from.qty < a.qty || a.fromId === a.toId || a.qty <= 0) return { ok: false, message: "Nothing to transfer", tone: "amber" };
    const out: Movement = { id: nextId++, productId: a.productId, locationId: a.fromId, type: "Transferred", qty: -a.qty, date: stamp(), user: a.user, note: `Transferred to ${getLocation(a.toId).name}` };
    const inn: Movement = { id: nextId++, productId: a.productId, locationId: a.toId, type: "Transferred", qty: a.qty, date: stamp(), user: a.user, note: `Transferred from ${getLocation(a.fromId).name}` };
    const reduced = state.levels.map((l) => (l.id === from.id ? { ...l, qty: l.qty - a.qty } : l));
    set({ levels: addToLocation(reduced, p, a.toId, a.qty, ""), movements: [...state.movements, out, inn], events: withEvent(ev("Stock", `${a.qty} × ${p.name} moved from ${getLocation(a.fromId).name} to ${getLocation(a.toId).name}`, a.user)) });
    return { ok: true, message: `${a.qty} moved to ${getLocation(a.toId).name}` };
  },

  // ─── Sales orders ─────────────────────────────────────────────────────
  createOrder(a: { customerId: number; lines: { productId: number; qty: number; unitPrice: number }[]; method: DeliveryMethod; zone: Zone; deliveryDate: string; assembly: boolean; installation: boolean; notes: string; rep: string }): SalesOrder {
    const customer = state.customers.find((c) => c.id === a.customerId)!;
    const items: OrderLine[] = a.lines.map((l) => {
      const p = state.products.find((x) => x.id === l.productId)!;
      const mto = p.fulfilment === "Made-to-Order";
      return { productId: p.id, productName: p.name, sku: p.sku, qty: l.qty, unitPrice: l.unitPrice, madeToOrder: mto, promisedDate: mto ? daysFromToday(leadTimeDays(p)) : null, assemblyRequired: p.assemblyRequired };
    });
    const order: SalesOrder = {
      id: nextId++, orderNumber: nextOrderNumber(), customerId: customer.id, customerName: customer.name, date: daysFromToday(0), items, status: "Pending",
      deliveryMethod: a.method, zone: a.zone, deliveryDate: a.deliveryDate, assembly: a.assembly, installation: a.installation,
      fees: computeFees(items, a.method, a.zone, a.assembly, a.installation), notes: a.notes, rep: a.rep, createdAt: nowIso(),
    };
    set({ orders: [order, ...state.orders], events: withEvent(ev("Order", `Order ${order.orderNumber} placed by ${customer.name}: ${items.reduce((s, l) => s + l.qty, 0)} units`, a.rep, true)) });
    return order;
  },

  /** Move an order one step along its pipeline, with the stock and production side effects. */
  advanceOrder(id: number, user: string): Result {
    const o = state.orders.find((x) => x.id === id);
    if (!o) return { ok: false, message: "Order not found", tone: "red" };
    const set1 = (status: OrderStatus, extra: Partial<SalesOrder> = {}) => state.orders.map((x) => (x.id === id ? { ...x, status, ...extra } : x));
    const mto = hasMto(o);

    if (o.status === "Pending") {
      set({ orders: set1("Confirmed"), events: withEvent(ev("Order", `Order ${o.orderNumber} confirmed for ${o.customerName}`, user)) });
      return { ok: true, message: `${o.orderNumber} confirmed${mto ? ". Made-to-order lines are ready to go to production" : ""}` };
    }

    if (o.status === "Confirmed" && mto) {
      // Raise one production PO per workshop for the made-to-order lines.
      const bySupplier = new Map<number, OrderLine[]>();
      for (const l of o.items.filter((x) => x.madeToOrder)) {
        const p = state.products.find((x) => x.id === l.productId)!;
        bySupplier.set(p.supplierId, [...(bySupplier.get(p.supplierId) ?? []), l]);
      }
      const created: PurchaseOrder[] = [];
      let n = numFrom(nextPONumber());
      for (const [supplierId, lines] of bySupplier) {
        const supplier = SUPPLIERS.find((s) => s.id === supplierId)!;
        const items: POLineItem[] = lines.map((l) => ({ productId: l.productId, productName: l.productName, sku: l.sku, qty: l.qty, unitCost: state.products.find((x) => x.id === l.productId)?.costPrice ?? 0 }));
        created.push({
          id: nextId++, poNumber: `PO-${n++}`, supplierId, supplierName: supplier.name, items, totalValue: items.reduce((s, l) => s + l.qty * l.unitCost, 0), status: "Sent",
          expectedDelivery: lines.reduce((mx, l) => (l.promisedDate && l.promisedDate > mx ? l.promisedDate : mx), daysFromToday(0)), createdDate: daysFromToday(0), createdAt: nowIso(),
          notes: `Production order for ${o.orderNumber} (${o.customerName}).`, createdBy: user, orderRef: o.orderNumber,
        });
      }
      set({ orders: set1("In Production"), pos: [...created, ...state.pos], events: withEvent(ev("Order", `Order ${o.orderNumber} in production: ${created.map((p) => p.poNumber).join(", ")} sent to ${created.map((p) => p.supplierName).join(", ")}`, user)) });
      return { ok: true, message: `${o.orderNumber} in production. ${created.map((p) => p.poNumber).join(", ")} sent to the workshop` };
    }

    if (o.status === "In Production" && !productionDone(state.pos, o.orderNumber)) {
      const waiting = productionPOs(state.pos, o.orderNumber).filter((p) => p.status !== "Received" && p.status !== "Closed").map((p) => p.poNumber).join(", ");
      return { ok: false, message: `Production is not finished yet. Receive ${waiting || "the production PO"} in Supplier & Procurement first`, tone: "amber" };
    }

    if (o.status === "Confirmed" || o.status === "In Production") {
      // Ready: the stocked lines leave the building. Made-to-order pieces were never in stock.
      let levels = state.levels;
      const mvs: Movement[] = [];
      let short = 0;
      for (const l of o.items.filter((x) => !x.madeToOrder)) {
        const r = pick(levels, l.productId, l.qty, `${o.orderNumber} — ${o.customerName}`, user);
        levels = r.levels;
        mvs.push(...r.movements);
        short += r.short;
      }
      set({ orders: set1("Ready"), levels, movements: [...state.movements, ...mvs], events: withEvent(ev("Order", `Order ${o.orderNumber} ready for dispatch to ${o.zone}`, user)) });
      return short > 0
        ? { ok: true, message: `${o.orderNumber} marked Ready, but ${short} unit${short > 1 ? "s were" : " was"} not in stock and need${short > 1 ? "" : "s"} back-ordering`, tone: "amber" }
        : { ok: true, message: `${o.orderNumber} ready for dispatch. Stock picked from the warehouse` };
    }

    if (o.status === "Ready") {
      set({ orders: set1("Delivered", { deliveredOn: daysFromToday(0) }), events: withEvent(ev("Order", `Order ${o.orderNumber} delivered to ${o.customerName}`, user)) });
      return { ok: true, message: `${o.orderNumber} marked as Delivered` };
    }
    if (o.status === "Delivered") {
      set({ orders: set1("Paid"), events: withEvent(ev("Order", `Order ${o.orderNumber} paid by ${o.customerName}`, user)) });
      return { ok: true, message: `${o.orderNumber} marked as Paid` };
    }
    return { ok: false, message: "Order is already complete", tone: "amber" };
  },

  addNote(customerId: number, text: string, user: string): void {
    const date = stamp();
    set({ customers: state.customers.map((c) => (c.id === customerId ? { ...c, activity: [{ id: nextId++, type: "note", text, date, user }, ...c.activity] } : c)) });
  },

  // ─── Purchase orders ──────────────────────────────────────────────────
  createPO(po: Omit<PurchaseOrder, "id" | "poNumber" | "createdAt" | "totalValue">): PurchaseOrder {
    const created: PurchaseOrder = { ...po, id: nextId++, poNumber: nextPONumber(), createdAt: nowIso(), totalValue: po.items.reduce((s, l) => s + l.qty * l.unitCost, 0) };
    set({ pos: [created, ...state.pos], events: withEvent(ev("Purchase Order", `${created.poNumber} ${created.status === "Sent" ? "sent to" : "drafted for"} ${created.supplierName}`, created.createdBy)) });
    return created;
  },
  advancePO(id: number, status: POStatus, user: string): void {
    const po = state.pos.find((p) => p.id === id);
    if (!po) return;
    set({ pos: state.pos.map((p) => (p.id === id ? { ...p, status } : p)), events: withEvent(ev("Purchase Order", `${po.poNumber} marked ${status.toLowerCase()} (${po.supplierName})`, user)) });
  },
  /** Goods-in for a stock PO: each line is booked into a location, with any damaged units written off on arrival. */
  receivePO(a: { poId: number; lines: { productId: number; qty: number; damaged: number; locationId: string; bin: string }[]; user: string }): void {
    const po = state.pos.find((p) => p.id === a.poId);
    if (!po) return;
    let levels = state.levels;
    const mvs: Movement[] = [];
    for (const l of a.lines) {
      const p = state.products.find((x) => x.id === l.productId)!;
      levels = addToLocation(levels, p, l.locationId, l.qty - l.damaged, l.bin);
      mvs.push({ id: nextId++, productId: l.productId, locationId: l.locationId, type: "Received", qty: l.qty, date: stamp(), user: a.user, note: `${po.poNumber} — ${po.supplierName}` });
      if (l.damaged > 0) mvs.push({ id: nextId++, productId: l.productId, locationId: l.locationId, type: "Damaged", qty: -l.damaged, date: stamp(), user: a.user, note: `Damaged on arrival (${po.poNumber}); held for supplier claim` });
    }
    const damaged = a.lines.reduce((s, l) => s + l.damaged, 0);
    set({
      pos: state.pos.map((p) => (p.id === a.poId ? { ...p, status: "Received" as const } : p)),
      levels, movements: [...state.movements, ...mvs],
      events: withEvent(ev("Purchase Order", `${po.poNumber} received from ${po.supplierName}${damaged > 0 ? `, ${damaged} damaged unit${damaged > 1 ? "s" : ""} written off` : ""}`, a.user)),
    });
  },
  /** A production PO is finished when the workshop hands the pieces over. They go to the customer's order, never into general stock. */
  receiveProduction(poId: number, user: string): void {
    const po = state.pos.find((p) => p.id === poId);
    if (!po) return;
    const pos = state.pos.map((p) => (p.id === poId ? { ...p, status: "Received" as const } : p));
    const done = po.orderRef ? productionDone(pos, po.orderRef) : false;
    set({ pos, events: withEvent(ev("Purchase Order", `${po.poNumber} received from ${po.supplierName}${po.orderRef ? `: ${po.orderRef} production complete${done ? ", ready to mark Ready" : ""}` : ""}`, user, done)) });
  },

  // ─── Design consultations ─────────────────────────────────────────────
  bookConsultation(c: Omit<Consultation, "id" | "status" | "outcome" | "createdAt">): Consultation {
    const created: Consultation = { ...c, id: nextId++, status: "Scheduled", outcome: "", createdAt: nowIso() };
    set({ consultations: [created, ...state.consultations], events: withEvent(ev("Consultation", `Consultation booked: ${c.customerName} with ${c.designer} at ${c.venue}`, c.createdBy)) });
    return created;
  },
  updateConsultation(id: number, patch: Partial<Consultation>, user: string, eventText?: string): void {
    const c = state.consultations.find((x) => x.id === id);
    if (!c) return;
    set({ consultations: state.consultations.map((x) => (x.id === id ? { ...x, ...patch } : x)), events: eventText ? withEvent(ev("Consultation", eventText.replace("{name}", c.customerName), user)) : state.events });
  },
};
