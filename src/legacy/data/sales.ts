// Furniture & Decor sales & customers — mock seed data (stands in for future
// Supabase `customers`, `sales_orders`, `sales_order_lines` and
// `consultation_bookings` tables, §7). Order totals are derived from line
// items and service fees in the UI layer, not trusted from this seed. Dates are
// relative to today so the delivery schedule and production jobs always look
// current.
import { PRODUCTS, leadTimeDays, type Product } from "./catalog";
import { daysFromToday, stampDaysAgo } from "./dates";
import dataset from "./gfhcorp-3yr-dataset.json";

export const DIVISION = "furniture-and-decor" as const;

// ─── Order pipeline ─────────────────────────────────────────────────────
// F&D inserts an "In Production" step for made-to-order pieces. Orders that
// contain only stocked pieces skip it (see orderSteps).
export type OrderStatus = "Pending" | "Confirmed" | "In Production" | "Ready" | "Delivered" | "Paid";
export const ORDER_STEPS: OrderStatus[] = ["Pending", "Confirmed", "In Production", "Ready", "Delivered", "Paid"];

export type CustomerType = "Interior Designer" | "Retail Store" | "Hospitality & Corporate" | "Homeowner";
export type Segment = "VIP" | "High Value" | "Standard" | "New" | "At Risk";
export type Tier = "Platinum" | "Gold" | "Silver";
export const CUSTOMER_TYPES: CustomerType[] = ["Interior Designer", "Retail Store", "Hospitality & Corporate", "Homeowner"];
export const SEGMENTS: Segment[] = ["VIP", "High Value", "Standard", "New", "At Risk"];
export const TIERS: Tier[] = ["Platinum", "Gold", "Silver"];

/** Trade tiers (F&D named function): Gold is the catalogue trade price (about 25% off retail);
 *  Platinum is about 30% off and Silver about 20% off. Homeowners pay retail. */
export const TIER_DISCOUNT_LABEL: Record<Tier, string> = { Platinum: "≈30% off retail", Gold: "≈25% off retail", Silver: "≈20% off retail" };
const round50 = (n: number) => Math.round(n / 50) * 50;
export function tierPrice(p: Pick<Product, "retailPrice" | "tradePrice">, tier: Tier): number {
  if (tier === "Gold") return p.tradePrice;
  return round50(p.retailPrice * (tier === "Platinum" ? 0.7 : 0.8));
}
export function priceFor(customer: { type: CustomerType; tier: Tier | null }, p: Pick<Product, "retailPrice" | "tradePrice">): number {
  if (customer.type === "Homeowner" || !customer.tier) return p.retailPrice;
  return tierPrice(p, customer.tier);
}

// ─── Delivery, assembly and installation ───────────────────────────────
export type Zone = "Metro Manila" | "Luzon (outside NCR)" | "Visayas" | "Mindanao";
export const ZONES: Zone[] = ["Metro Manila", "Luzon (outside NCR)", "Visayas", "Mindanao"];
export const ZONE_TRANSIT_DAYS: Record<Zone, number> = { "Metro Manila": 2, "Luzon (outside NCR)": 4, Visayas: 6, Mindanao: 8 };
export const ZONE_FEE: Record<Zone, number> = { "Metro Manila": 1500, "Luzon (outside NCR)": 3500, Visayas: 6500, Mindanao: 8500 };
export type DeliveryMethod = "Customer Pickup" | "Standard Delivery" | "White-Glove Delivery";
export const DELIVERY_METHODS: DeliveryMethod[] = ["Customer Pickup", "Standard Delivery", "White-Glove Delivery"];
export const WHITE_GLOVE_FEE = 2500; // two-person team, in-room placement, packaging removed
export const ASSEMBLY_FEE_PER_UNIT = 400; // per assembly-required piece
export const INSTALL_FEE = 1200; // wall-mounting, hardwiring lights, levelling fitted units
export const DEPOSIT_PCT_MTO = 50; // deposit due on confirming made-to-order lines

export interface Fees { delivery: number; assembly: number; installation: number }

export function computeFees(lines: { qty: number; assemblyRequired: boolean }[], method: DeliveryMethod, zone: Zone, assembly: boolean, installation: boolean): Fees {
  const delivery = method === "Customer Pickup" ? 0 : ZONE_FEE[zone] + (method === "White-Glove Delivery" ? WHITE_GLOVE_FEE : 0);
  const units = lines.filter((l) => l.assemblyRequired).reduce((s, l) => s + l.qty, 0);
  return { delivery, assembly: assembly ? units * ASSEMBLY_FEE_PER_UNIT : 0, installation: installation ? INSTALL_FEE : 0 };
}

/** Earliest workable delivery date: the last made-to-order piece must be ready, then the zone's transit time applies. */
export function earliestDelivery(lines: { promisedDate: string | null }[], method: DeliveryMethod, zone: Zone): string {
  const ready = lines.reduce((mx, l) => (l.promisedDate && l.promisedDate > mx ? l.promisedDate : mx), daysFromToday(0));
  const [y, m, d] = ready.split("-").map(Number);
  const add = method === "Customer Pickup" ? 0 : ZONE_TRANSIT_DAYS[zone];
  const out = new Date(y, m - 1, d + add);
  return `${out.getFullYear()}-${String(out.getMonth() + 1).padStart(2, "0")}-${String(out.getDate()).padStart(2, "0")}`;
}

// ─── Types ──────────────────────────────────────────────────────────────
export interface OrderLine {
  productId: number;
  productName: string;
  sku: string;
  qty: number;
  unitPrice: number;
  /** Built after the order is confirmed instead of shipped from stock. */
  madeToOrder: boolean;
  /** Made-to-order lines: date the workshop is expected to finish (order date + lead time). */
  promisedDate: string | null;
  assemblyRequired: boolean;
}

export interface SalesOrder {
  id: number;
  orderNumber: string;
  customerId: number;
  customerName: string;
  date: string;
  items: OrderLine[];
  status: OrderStatus;
  deliveryMethod: DeliveryMethod;
  zone: Zone;
  deliveryDate: string;
  assembly: boolean;
  installation: boolean;
  fees: Fees;
  notes: string;
  rep: string;
  deliveredOn?: string;
  /** Set when the order is created in this session (seed orders use `date` only). */
  createdAt?: string;
}

export interface ActivityEntry { id: number; type: string; text: string; date: string; user: string }

export interface Customer {
  id: number;
  name: string;
  type: CustomerType;
  tier: Tier | null;
  segment: Segment;
  contactPerson: string;
  email: string;
  phone: string;
  address: string;
  creditTerms: string;
  creditLimit: number;
  orderFreq: string;
  /** Orders and value booked before the orders below (history from the previous system). */
  priorOrders: number;
  priorValue: number;
  joinDate: string;
  notes: string;
  activity: ActivityEntry[];
}

// ─── Derived helpers (a DB view would take these over) ──────────────────
export const itemsTotal = (o: Pick<SalesOrder, "items">) => o.items.reduce((s, l) => s + l.qty * l.unitPrice, 0);
export const feesTotal = (o: Pick<SalesOrder, "fees">) => o.fees.delivery + o.fees.assembly + o.fees.installation;
export const orderTotal = (o: SalesOrder) => itemsTotal(o) + feesTotal(o);
export const orderUnits = (o: Pick<SalesOrder, "items">) => o.items.reduce((s, l) => s + l.qty, 0);
export const hasMto = (o: Pick<SalesOrder, "items">) => o.items.some((l) => l.madeToOrder);
export const orderSteps = (o: Pick<SalesOrder, "items">): OrderStatus[] => (hasMto(o) ? ORDER_STEPS : ORDER_STEPS.filter((s) => s !== "In Production"));
export const isOpenOrder = (o: Pick<SalesOrder, "status">) => o.status !== "Paid";
/** Deposit due on confirmation: 50% of the made-to-order lines. */
export const depositDue = (o: Pick<SalesOrder, "items">) => Math.round((o.items.filter((l) => l.madeToOrder).reduce((s, l) => s + l.qty * l.unitPrice, 0) * DEPOSIT_PCT_MTO) / 100);

/** Latest promised finish date across the made-to-order lines. */
export const promisedReady = (o: Pick<SalesOrder, "items">): string | null => o.items.reduce<string | null>((mx, l) => (l.promisedDate && (!mx || l.promisedDate > mx) ? l.promisedDate : mx), null);

export function customerStats(c: Customer, orders: SalesOrder[]) {
  const mine = orders.filter((o) => o.customerId === c.id);
  const totalOrders = c.priorOrders + mine.length;
  const lifetimeValue = c.priorValue + mine.reduce((s, o) => s + orderTotal(o), 0);
  return { totalOrders, lifetimeValue, avgOrder: totalOrders ? Math.round(lifetimeValue / totalOrders) : 0 };
}

// ─── Consultations (Design Consultation Bookings) ───────────────────────
export type ConsultStatus = "Scheduled" | "Completed" | "Cancelled";
export const CONSULT_STATUSES: ConsultStatus[] = ["Scheduled", "Completed", "Cancelled"];
export const DESIGNERS = ["Isabel Torralba", "Marco Delgado", "Lyra Consunji"];
export const VENUES = ["BGC Showroom", "Cebu Design Showroom", "Video call", "Client site"] as const;
export type Venue = (typeof VENUES)[number];
export const CONSULT_TIMES = ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30"];

export interface Consultation {
  id: number;
  /** Existing customer, or null for a walk-in lead. */
  customerId: number | null;
  customerName: string;
  contact: string;
  designer: string;
  venue: Venue;
  date: string;
  time: string;
  durationMin: number;
  topic: string;
  status: ConsultStatus;
  /** Filled in when the visit is completed or cancelled (visit log). */
  outcome: string;
  notes: string;
  createdBy: string;
  createdAt?: string;
}

/* ─── Seed data ──────────────────────────────────────────────── */
const act = (id: number, type: string, text: string, ago: number, time: string, user: string): ActivityEntry => ({ id, type, text, date: stampDaysAgo(ago, time), user });

export const CUSTOMERS: Customer[] = (dataset.customers ?? []).map((c: any) => ({
  id: c.id,
  name: c.name,
  type: c.type as CustomerType,
  tier: (c.tier ?? null) as Tier | null,
  segment: c.segment as Segment,
  contactPerson: c.name,
  email: c.email,
  phone: c.phone,
  address: `${c.city}, ${c.zone}`,
  creditTerms: c.type === "Homeowner" ? "Due on order" : "Net 30",
  creditLimit: c.tier === "Platinum" ? 2_500_000 : c.tier === "Gold" ? 1_200_000 : c.tier === "Silver" ? 500_000 : 0,
  orderFreq: c.segment === "VIP" ? "Monthly" : "Quarterly",
  priorOrders: 0,
  priorValue: 0,
  joinDate: c.createdAt ?? "2023-01-01",
  notes: "",
  activity: [],
}));

/* Legacy inline customers removed — loaded from gfhcorp-3yr-dataset.json */
const _UNUSED_CUSTOMERS: Customer[] = [
  { id: 1, name: "Casa Verano Interiors", type: "Interior Designer", tier: "Platinum", segment: "VIP", contactPerson: "Bianca Verano", email: "bianca@casaverano.ph", phone: "+63 2 8845 1200", address: "18 Jupiter St, Bel-Air, Makati City",
    creditTerms: "Net 30", creditLimit: 2_500_000, orderFreq: "Twice a month", priorOrders: 22, priorValue: 5_100_000, joinDate: "2023-02-14", notes: "Hotel fit-out client. Sends spec sheets a week ahead; always request white-glove delivery.",
    activity: [
      act(1, "order", "Order SO-9211 confirmed: Batanes 3-seater sofas and a Romblon side table", 1, "09:20", "Joel Padilla"),
      act(2, "note", "Lobby seating shortlist agreed. Sectional placed on made-to-order (SO-9205)", 21, "14:00", "Trina Salcedo"),
      act(3, "payment", "SO-9186 paid, full amount received", 3, "10:30", "Carmela Villanueva"),
    ] },
  { id: 2, name: "Habi Living Boutique", type: "Retail Store", tier: "Gold", segment: "High Value", contactPerson: "Kristine Abella", email: "k.abella@habiliving.ph", phone: "+63 32 255 4410", address: "Ayala Center Cebu, Cebu City",
    creditTerms: "Net 30", creditLimit: 1_200_000, orderFreq: "Monthly", priorOrders: 15, priorValue: 2_700_000, joinDate: "2023-08-01", notes: "Stocks decor and lighting for resale. Prefers consolidated shipments to Cebu.",
    activity: [
      act(1, "order", "Order SO-9214 placed: capiz lamps and rattan pendants", 0, "08:40", "Joel Padilla"),
      act(2, "note", "Asked about a Burnay vase collection exclusive for Cebu", 7, "11:15", "Trina Salcedo"),
      act(3, "payment", "SO-9188 paid, full amount received", 5, "15:00", "Carmela Villanueva"),
    ] },
  { id: 3, name: "Forma Filipina Studio", type: "Interior Designer", tier: "Gold", segment: "High Value", contactPerson: "Andrea Lucero", email: "andrea@formafilipina.ph", phone: "+63 2 8856 7723", address: "5th Ave, Bonifacio Global City, Taguig",
    creditTerms: "Net 15", creditLimit: 900_000, orderFreq: "Monthly", priorOrders: 18, priorValue: 3_300_000, joinDate: "2023-05-22", notes: "Residential projects across Metro Manila. Needs site-measure visits before any sectional order.",
    activity: [
      act(1, "order", "Order SO-9212 placed: velvet chaises (made-to-order) and a boucle chair", 0, "10:05", "Trina Salcedo"),
      act(2, "call", "Confirmed site-measure visit for the sectional fit", 3, "13:20", "Trina Salcedo"),
      act(3, "payment", "SO-9192 delivered, awaiting payment", 2, "16:00", "Carmela Villanueva"),
    ] },
  { id: 4, name: "Studio Verde Interiors", type: "Interior Designer", tier: "Silver", segment: "Standard", contactPerson: "Paolo Vergara", email: "paolo@studioverde.ph", phone: "+63 2 8931 0044", address: "72 Tomas Morato Ave, Quezon City",
    creditTerms: "Net 15", creditLimit: 500_000, orderFreq: "Every 6 weeks", priorOrders: 9, priorValue: 1_450_000, joinDate: "2024-01-09", notes: "",
    activity: [
      act(1, "note", "Informed of bookshelf production delay; new date agreed with the workshop", 4, "15:30", "Trina Salcedo"),
      act(2, "order", "Order SO-9190 delivered: rattan pendants and hablon throws", 3, "09:00", "Joel Padilla"),
    ] },
  { id: 5, name: "Harbourfront Living", type: "Hospitality & Corporate", tier: "Gold", segment: "High Value", contactPerson: "Gerald Tan", email: "g.tan@harbourfrontliving.ph", phone: "+63 2 8635 9000", address: "Shaw Blvd, Mandaluyong City",
    creditTerms: "Net 30", creditLimit: 1_800_000, orderFreq: "Per project", priorOrders: 11, priorValue: 4_000_000, joinDate: "2023-10-03", notes: "Corporate serviced residences. Deliveries must be scheduled with building admin 3 days ahead.",
    activity: [
      act(1, "order", "Order SO-9213 confirmed: standing desks and task chairs, 12-seat floor", 1, "11:00", "Joel Padilla"),
      act(2, "payment", "SO-9184 delivered, awaiting payment", 5, "14:00", "Carmela Villanueva"),
      act(3, "note", "Building admin requires loading-dock booking 3 days ahead", 6, "10:10", "Joel Padilla"),
    ] },
  { id: 6, name: "Bahay Kubo Furnishings", type: "Retail Store", tier: "Silver", segment: "Standard", contactPerson: "Melchor Aragon", email: "m.aragon@bahaykubo.ph", phone: "+63 82 227 6650", address: "J.P. Laurel Ave, Davao City",
    creditTerms: "Net 15", creditLimit: 400_000, orderFreq: "Every 2 months", priorOrders: 8, priorValue: 690_000, joinDate: "2024-03-18", notes: "Ships to Davao; consolidate with Mindanao deliveries where possible.",
    activity: [
      act(1, "order", "Order SO-9194 ready for dispatch: Burnay vases", 6, "14:15", "Joel Padilla"),
      act(2, "call", "Asked for a Mindanao freight quote for the larger lots", 12, "10:45", "Joel Padilla"),
    ] },
  { id: 7, name: "Atelier Sampaguita", type: "Interior Designer", tier: "Silver", segment: "Standard", contactPerson: "Jocelyn Ledesma", email: "jocelyn@ateliersampaguita.ph", phone: "+63 33 335 1290", address: "Rizal St, Iloilo City",
    creditTerms: "Net 15", creditLimit: 350_000, orderFreq: "Every 2 months", priorOrders: 5, priorValue: 540_000, joinDate: "2024-06-02", notes: "Postponed her latest consultation; check in on the Jaro residence project.",
    activity: [
      act(1, "order", "Order SO-9196 delivered: Romblon marble side tables", 1, "09:30", "Joel Padilla"),
      act(2, "note", "Consultation cancelled: client postponed the project", 8, "11:00", "Trina Salcedo"),
    ] },
  { id: 8, name: "Studio Alon Design", type: "Interior Designer", tier: "Silver", segment: "New", contactPerson: "Mika Alonzo", email: "mika@studioalon.ph", phone: "+63 35 225 4488", address: "Rizal Blvd, Dumaguete City",
    creditTerms: "Pay before delivery", creditLimit: 0, orderFreq: "New account", priorOrders: 0, priorValue: 0, joinDate: daysFromToday(-34),
    notes: "New account: first order paid up front. Review credit terms after the second order.",
    activity: [
      act(1, "order", "Order SO-9200 ready for dispatch: arc floor lamps with installation", 6, "15:10", "Joel Padilla"),
      act(2, "call", "Video consultation held; lighting selection made", 1, "16:30", "Trina Salcedo"),
    ] },
  { id: 9, name: "Ramon & Bea Villareal", type: "Homeowner", tier: null, segment: "Standard", contactPerson: "Bea Villareal", email: "bea.villareal@gmail.com", phone: "+63 917 555 0142", address: "Ayala Alabang, Muntinlupa City",
    creditTerms: "Pay before delivery", creditLimit: 0, orderFreq: "One-off", priorOrders: 1, priorValue: 96_000, joinDate: "2025-11-20", notes: "Furnishing a new house. Prefers weekday deliveries with assembly.",
    activity: [
      act(1, "order", "Order SO-9215 placed: dining table and six chairs", 0, "09:50", "Trina Salcedo"),
      act(2, "note", "Dining set decided at the showroom visit", 6, "15:00", "Trina Salcedo"),
    ] },
  { id: 10, name: "Lantaw Resort Cebu", type: "Hospitality & Corporate", tier: "Gold", segment: "High Value", contactPerson: "Vanessa Uytiepo", email: "v.uytiepo@lantawresort.ph", phone: "+63 32 495 2100", address: "Punta Engaño, Lapu-Lapu City, Cebu",
    creditTerms: "Net 30", creditLimit: 1_500_000, orderFreq: "Per project", priorOrders: 4, priorValue: 1_800_000, joinDate: "2025-04-11", notes: "Phase 2 of the guest-room refit is in design. Herringbone tables are for the new dining pavilion.",
    activity: [
      act(1, "order", "Order SO-9208 in production: herringbone dining tables and chairs", 20, "10:00", "Trina Salcedo"),
      act(2, "note", "Phase 2 guest-room casegoods spec call scheduled", 2, "13:00", "Trina Salcedo"),
    ] },
  { id: 11, name: "Balay Ilonggo Interiors", type: "Interior Designer", tier: "Silver", segment: "At Risk", contactPerson: "Roel Java", email: "roel@balayilonggo.ph", phone: "+63 33 320 8811", address: "Diversion Road, Iloilo City",
    creditTerms: "Net 15", creditLimit: 300_000, orderFreq: "Was monthly", priorOrders: 7, priorValue: 610_000, joinDate: "2024-02-05", notes: "Order frequency has dropped since a delayed delivery in Q2. Offer a Silver-to-Gold review.",
    activity: [
      act(1, "call", "Engagement call completed; delivery-delay concerns raised", 10, "11:00", "Carmela Villanueva"),
      act(2, "order", "Order SO-9121 paid: last transaction on file", 66, "09:00", "Joel Padilla"),
    ] },
];

interface OrderOpts { zone: Zone; method: DeliveryMethod; deliveryIn: number; assembly?: boolean; installation?: boolean; notes?: string; rep?: string; deliveredAgo?: number }

function order(id: number, orderNumber: string, customerId: number, ago: number, status: OrderStatus, lines: [number, number][], o: OrderOpts): SalesOrder {
  const customer = CUSTOMERS.find((c) => c.id === customerId)!;
  const items: OrderLine[] = lines.map(([productId, qty]) => {
    const p = PRODUCTS.find((x) => x.id === productId)!;
    const mto = p.fulfilment === "Made-to-Order";
    return {
      productId, productName: p.name, sku: p.sku, qty, unitPrice: priceFor(customer, p), madeToOrder: mto,
      promisedDate: mto ? daysFromToday(-ago + leadTimeDays(p)) : null, assemblyRequired: p.assemblyRequired,
    };
  });
  const assembly = !!o.assembly;
  const installation = !!o.installation;
  return {
    id, orderNumber, customerId, customerName: customer.name, date: daysFromToday(-ago), items, status,
    deliveryMethod: o.method, zone: o.zone, deliveryDate: daysFromToday(o.deliveryIn), assembly, installation,
    fees: computeFees(items, o.method, o.zone, assembly, installation), notes: o.notes ?? "", rep: o.rep ?? "Joel Padilla",
    deliveredOn: o.deliveredAgo !== undefined ? daysFromToday(-o.deliveredAgo) : undefined,
  };
}

const MM: Zone = "Metro Manila";
const VIS: Zone = "Visayas";
const MIN: Zone = "Mindanao";
const STD: DeliveryMethod = "Standard Delivery";
const WG: DeliveryMethod = "White-Glove Delivery";

export const INITIAL_ORDERS: SalesOrder[] = (dataset.sales_orders ?? []).map((o: any) => {
  const items: OrderLine[] = (o.lines ?? []).map((l: any) => ({
    productId: l.productId,
    productName: l.productName,
    sku: l.sku,
    qty: l.qty,
    unitPrice: l.unitPrice,
    madeToOrder: Boolean(l.madeToOrder),
    promisedDate: l.promisedDate ?? null,
    assemblyRequired: Boolean(l.assemblyRequired),
  }));
  const method = (o.deliveryMethod ?? "Standard Delivery") as DeliveryMethod;
  const zone = (o.zone ?? "Metro Manila") as Zone;
  const assembly = Boolean(o.assembly);
  const installation = Boolean(o.installation);
  const fees = computeFees(items, method, zone, assembly, installation);
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    customerId: o.customerId,
    customerName: o.customerName,
    date: o.date,
    items,
    status: o.status as OrderStatus,
    deliveryMethod: method,
    zone,
    deliveryDate: o.date,
    assembly,
    installation,
    fees,
    notes: "",
    rep: "Trina Salcedo",
    deliveredOn: o.status === "Delivered" || o.status === "Paid" ? o.date : undefined,
  };
});

/* Legacy inline orders removed — loaded from gfhcorp-3yr-dataset.json */
const _UNUSED_INITIAL_ORDERS: SalesOrder[] = [
  // Open orders
  order(1, "SO-9215", 9, 0, "Pending", [[5, 1], [6, 6]], { zone: MM, method: WG, deliveryIn: 9, assembly: true, notes: "Add-on to SO-9198: matching table and chairs for the second dining area.", rep: "Trina Salcedo" }),
  order(2, "SO-9214", 2, 0, "Pending", [[9, 4], [8, 6]], { zone: VIS, method: STD, deliveryIn: 9, notes: "Consolidate with the next Cebu freight run." }),
  order(3, "SO-9212", 3, 0, "Pending", [[14, 2], [13, 1]], { zone: MM, method: WG, deliveryIn: 74, assembly: true, notes: "Chaise cover colour to be confirmed with the client before production starts.", rep: "Trina Salcedo" }),
  order(4, "SO-9213", 5, 1, "Confirmed", [[15, 6], [16, 6]], { zone: MM, method: STD, deliveryIn: 6, assembly: true, notes: "Book the loading dock with building admin 3 days ahead." }),
  order(5, "SO-9211", 1, 1, "Confirmed", [[1, 4], [12, 1]], { zone: MM, method: WG, deliveryIn: 5, assembly: true, notes: "Hotel suite delivery. Placement per the designer's floor plan." }),
  order(6, "SO-9208", 10, 20, "In Production", [[17, 2], [6, 16]], { zone: VIS, method: WG, deliveryIn: 70, assembly: true, notes: "Dining pavilion. Tables ship with the chairs in one delivery.", rep: "Trina Salcedo" }),
  order(7, "SO-9205", 1, 25, "In Production", [[22, 1], [13, 2]], { zone: MM, method: WG, deliveryIn: 47, assembly: true, notes: "Sectional: oatmeal cover, right-hand return.", rep: "Trina Salcedo" }),
  order(8, "SO-9169", 4, 48, "In Production", [[21, 3]], { zone: MM, method: STD, deliveryIn: 3, assembly: true, notes: "Workshop delayed by a lacquer shortage. Customer informed; delivery rescheduled.", rep: "Trina Salcedo" }),
  // Ready to dispatch (stock already picked)
  order(9, "SO-9200", 8, 6, "Ready", [[7, 6]], { zone: VIS, method: STD, deliveryIn: 3, installation: true, notes: "First order for a new account, paid up front." }),
  order(10, "SO-9198", 9, 7, "Ready", [[5, 2]], { zone: MM, method: WG, deliveryIn: 2, assembly: true, rep: "Trina Salcedo" }),
  order(11, "SO-9195", 1, 8, "Ready", [[3, 2], [19, 2]], { zone: MM, method: WG, deliveryIn: 1, assembly: true }),
  order(12, "SO-9194", 6, 9, "Ready", [[10, 8]], { zone: MIN, method: STD, deliveryIn: 2, notes: "Pack vases in double-walled cartons for Mindanao freight." }),
  // Delivered / paid
  order(13, "SO-9196", 7, 10, "Delivered", [[12, 2]], { zone: VIS, method: STD, deliveryIn: -1, deliveredAgo: 1 }),
  order(14, "SO-9192", 3, 11, "Delivered", [[2, 3], [13, 3]], { zone: MM, method: WG, deliveryIn: -2, assembly: true, deliveredAgo: 2 }),
  order(15, "SO-9190", 4, 12, "Delivered", [[8, 10], [20, 18]], { zone: MM, method: STD, deliveryIn: -3, deliveredAgo: 3 }),
  order(16, "SO-9184", 5, 15, "Delivered", [[15, 6], [16, 8]], { zone: MM, method: WG, deliveryIn: -5, assembly: true, deliveredAgo: 5 }),
  order(17, "SO-9186", 1, 12, "Paid", [[6, 24]], { zone: MM, method: STD, deliveryIn: -4, assembly: true, deliveredAgo: 4, notes: "Hotel project: chairs delivered in one drop." }),
  order(18, "SO-9188", 2, 13, "Paid", [[1, 2]], { zone: VIS, method: STD, deliveryIn: -6, assembly: true, deliveredAgo: 6 }),
  order(19, "SO-9182", 2, 17, "Paid", [[18, 5]], { zone: VIS, method: STD, deliveryIn: -9, deliveredAgo: 9 }),
  order(20, "SO-9176", 2, 84, "Paid", [[14, 1]], { zone: VIS, method: WG, deliveryIn: -14, assembly: true, deliveredAgo: 14, notes: "Made to order in midnight green velvet." }),
  order(21, "SO-9121", 11, 66, "Paid", [[6, 10], [8, 4]], { zone: VIS, method: STD, deliveryIn: -60, assembly: true, deliveredAgo: 60 }),
];

const cons = (id: number, customerId: number | null, customerName: string, contact: string, designer: string, venue: Venue, dayOffset: number, time: string, durationMin: number, topic: string, status: ConsultStatus, outcome = "", notes = "", createdBy = "Trina Salcedo"): Consultation => ({
  id, customerId, customerName, contact, designer, venue, date: daysFromToday(dayOffset), time, durationMin, topic, status, outcome, notes, createdBy,
});

export const INITIAL_CONSULTATIONS: Consultation[] = [
  cons(1, 9, "Ramon & Bea Villareal", "+63 917 555 0142", "Marco Delgado", "BGC Showroom", 0, "14:00", 60, "Living room layout for the Alabang house", "Scheduled", "", "Bring the floor plan. Interested in the Batanes range."),
  cons(2, 10, "Lantaw Resort Cebu", "+63 32 495 2100", "Isabel Torralba", "Video call", 1, "10:30", 90, "Phase 2 guest-room casegoods spec", "Scheduled"),
  cons(3, null, "Dr. Camille Ortega", "+63 918 555 0177", "Lyra Consunji", "Cebu Design Showroom", 2, "15:00", 60, "Home office and library shelving", "Scheduled", "", "Walk-in lead from the Cebu showroom."),
  cons(4, 3, "Forma Filipina Studio", "+63 2 8856 7723", "Marco Delgado", "Client site", 4, "09:30", 90, "Site measure to check the sectional fit", "Scheduled"),
  cons(5, 1, "Casa Verano Interiors", "+63 2 8845 1200", "Isabel Torralba", "BGC Showroom", 7, "11:00", 90, "Hotel lobby seating shortlist", "Scheduled"),
  cons(6, 8, "Studio Alon Design", "+63 35 225 4488", "Lyra Consunji", "Video call", -1, "16:00", 60, "Lighting selection for a Dumaguete cafe", "Completed", "Selected the arc floor lamps with installation. SO-9200 placed."),
  cons(7, 5, "Harbourfront Living", "+63 2 8635 9000", "Marco Delgado", "BGC Showroom", -3, "10:00", 60, "Workstations for the 12-seat floor", "Completed", "Agreed on standing desks and task chairs. SO-9213 followed."),
  cons(8, 9, "Ramon & Bea Villareal", "+63 917 555 0142", "Isabel Torralba", "BGC Showroom", -6, "14:30", 60, "Dining set for the new house", "Completed", "Chose the Vigan extendable table with six chairs. SO-9198 placed, add-on SO-9215 to follow."),
  cons(9, 7, "Atelier Sampaguita", "+63 33 335 1290", "Isabel Torralba", "Video call", -8, "13:00", 60, "Jaro residence living room", "Cancelled", "Client postponed the project to next quarter."),
  cons(10, 6, "Bahay Kubo Furnishings", "+63 82 227 6650", "Lyra Consunji", "Video call", -12, "10:00", 60, "Burnay vase range for Davao", "Completed", "Agreed on an initial lot of eight large vases. SO-9194 placed."),
  cons(11, 2, "Habi Living Boutique", "+63 32 255 4410", "Lyra Consunji", "Cebu Design Showroom", -20, "11:30", 60, "Capiz and rattan lighting for the boutique", "Completed", "Trial order agreed; follow-up order SO-9214 placed today."),
];
