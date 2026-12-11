// Furniture & Decor procurement — mock seed data (stands in for future Supabase
// `suppliers`, `purchase_orders` and `purchase_order_lines` tables, §7). Same
// shapes as the other two divisions; the F&D-specific fields are `materials`,
// `leadWeeks` (workshop lead time), `madeToOrder`, the goods-in `damageRate`
// and the timber-legality / standards documents below. A purchase order that
// carries an `orderRef` is a *production order* raised for a made-to-order sale.
import type { SupplierStatus, POStatus } from "../design-system/status";
import { PRODUCTS, type Category } from "./catalog";
import { daysFromToday } from "./dates";
export type { SupplierStatus, POStatus };

export const DIVISION = "furniture-and-decor" as const;

export interface Supplier {
  id: number;
  name: string;
  categories: Category[];
  /** Principal materials the workshop supplies, e.g. mahogany, capiz shell. */
  materials: string[];
  contact: string;
  contactRole: string;
  email: string;
  phone: string;
  location: string;
  /** Workshop lead time in weeks for stocked re-orders: [min, max]. */
  leadWeeks: [number, number];
  /** Builds made-to-order pieces for customer orders. */
  madeToOrder: boolean;
  moq: number;
  /** % of units damaged or rejected at goods-in. */
  damageRate: number;
  qualityRating: number;
  status: SupplierStatus;
  paymentTerms: string;
  currency: string;
  contractExpiry: string;
  accountManager: string;
  contracts: { name: string; date: string; size: string }[];
  orderHistory: { po: string; date: string; items: number; value: number; status: POStatus }[];
  performance: { month: string; onTime: number; damage: number }[];
}

export interface POLineItem {
  productId: number;
  productName: string;
  sku: string;
  qty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: number;
  poNumber: string;
  supplierId: number;
  supplierName: string;
  items: POLineItem[];
  totalValue: number;
  status: POStatus;
  expectedDelivery: string;
  createdDate: string;
  notes: string;
  createdBy: string;
  /** Set when the PO is created in this session (seed POs use createdDate only). */
  createdAt?: string;
  /** Sales order this PO builds pieces for (made-to-order production PO). Such POs are never booked into stock. */
  orderRef?: string;
}

const MONTHS6 = ["Apr", "May", "Jun", "Jul", "Aug", "Sep"];
const perf = (onTime: number[], damage: number[]) => MONTHS6.map((month, i) => ({ month, onTime: onTime[i], damage: damage[i] }));
const leadText = (s: Pick<Supplier, "leadWeeks">) => (s.leadWeeks[0] === s.leadWeeks[1] ? `${s.leadWeeks[0]} weeks` : `${s.leadWeeks[0]}–${s.leadWeeks[1]} weeks`);
export { leadText as supplierLeadText };

/* ─── Seed data ──────────────────────────────────────────────── */
export const SUPPLIERS: Supplier[] = [
  {
    id: 1, name: "Mandaue Upholstery Co.", categories: ["Living Room"], materials: ["Kiln-dried acacia", "Hablon-weave linen", "Velvet", "Boucle"],
    contact: "Rowena Cabahug", contactRole: "Account Manager", email: "r.cabahug@mandaueupholstery.com.ph", phone: "+63 32 346 5100", location: "Mandaue City, Cebu",
    leadWeeks: [3, 5], madeToOrder: true, moq: 4, damageRate: 0.9, qualityRating: 4.6, status: "Active", paymentTerms: "Net 30", currency: "PHP",
    contractExpiry: daysFromToday(280), accountManager: "Dennis Uy",
    contracts: [
      { name: "Supply Agreement 2026", date: "2026-01-14", size: "1.9 MB" },
      { name: "Made-to-Order Production Addendum", date: "2026-02-06", size: "0.8 MB" },
    ],
    orderHistory: [
      { po: "PO-7801", date: daysFromToday(-96), items: 2, value: 452_000, status: "Closed" },
      { po: "PO-7796", date: daysFromToday(-118), items: 1, value: 330_000, status: "Closed" },
    ],
    performance: perf([93, 94, 92, 95, 94, 96], [0.9, 1.0, 0.8, 0.9, 1.1, 0.8]),
  },
  {
    id: 2, name: "Negros Woodcraft Inc.", categories: ["Bedroom", "Office"], materials: ["Mahogany", "Gmelina", "Hablon cotton"],
    contact: "Ernesto Gaston", contactRole: "Production Manager", email: "e.gaston@negroswoodcraft.com.ph", phone: "+63 34 433 2200", location: "Bacolod City, Negros Occidental",
    leadWeeks: [3, 5], madeToOrder: true, moq: 6, damageRate: 1.2, qualityRating: 4.4, status: "Active", paymentTerms: "Net 30", currency: "PHP",
    contractExpiry: daysFromToday(190), accountManager: "Dennis Uy",
    contracts: [
      { name: "Framework Supply Contract 2025", date: "2025-05-02", size: "2.1 MB" },
      { name: "Pricing Schedule FY2026", date: "2026-01-08", size: "0.5 MB" },
    ],
    orderHistory: [
      { po: "PO-7804", date: daysFromToday(-88), items: 2, value: 388_000, status: "Closed" },
      { po: "PO-7798", date: daysFromToday(-112), items: 1, value: 262_000, status: "Closed" },
    ],
    performance: perf([90, 91, 89, 92, 90, 88], [1.3, 1.1, 1.4, 1.2, 1.1, 1.3]),
  },
  {
    id: 3, name: "Pampanga Steel & Wood Works", categories: ["Dining", "Office"], materials: ["Acacia", "Powder-coated steel", "Rattan cord"],
    contact: "Ramil Manalastas", contactRole: "Sales Manager", email: "r.manalastas@pampangasteelwood.com.ph", phone: "+63 45 900 3300", location: "Guagua, Pampanga",
    leadWeeks: [2, 4], madeToOrder: false, moq: 10, damageRate: 1.6, qualityRating: 4.3, status: "Active", paymentTerms: "Net 30", currency: "PHP",
    contractExpiry: daysFromToday(330), accountManager: "Maria Santos",
    contracts: [{ name: "Distribution Agreement 2025", date: "2025-07-15", size: "1.7 MB" }],
    orderHistory: [
      { po: "PO-7806", date: daysFromToday(-64), items: 3, value: 512_000, status: "Closed" },
      { po: "PO-7799", date: daysFromToday(-102), items: 2, value: 296_000, status: "Closed" },
    ],
    performance: perf([88, 89, 87, 90, 88, 89], [1.7, 1.5, 1.8, 1.6, 1.5, 1.6]),
  },
  {
    id: 4, name: "Capiz Lumina Crafts", categories: ["Lighting"], materials: ["Capiz shell", "Brass", "Natural rattan"],
    contact: "Marilou Bernabe", contactRole: "Operations Head", email: "m.bernabe@capizlumina.com.ph", phone: "+63 36 621 4400", location: "Roxas City, Capiz",
    leadWeeks: [2, 3], madeToOrder: false, moq: 20, damageRate: 2.4, qualityRating: 4.0, status: "Under Review", paymentTerms: "Net 15", currency: "PHP",
    contractExpiry: daysFromToday(120), accountManager: "Maria Santos",
    contracts: [
      { name: "Supply Agreement 2026", date: "2026-03-01", size: "1.2 MB" },
      { name: "Breakage & Packaging Corrective Plan", date: daysFromToday(-9), size: "0.6 MB" },
    ],
    orderHistory: [
      { po: "PO-7805", date: daysFromToday(-71), items: 3, value: 184_000, status: "Closed" },
      { po: "PO-7800", date: daysFromToday(-99), items: 2, value: 141_000, status: "Closed" },
    ],
    performance: perf([86, 84, 85, 83, 85, 84], [2.1, 2.3, 2.6, 2.8, 2.5, 2.4]),
  },
  {
    id: 5, name: "Vigan Burnay Ceramics", categories: ["Decor & Accents"], materials: ["Burnay earthenware", "Glaze"],
    contact: "Lourdes Ancheta", contactRole: "Master Potter & Owner", email: "l.ancheta@viganburnay.com.ph", phone: "+63 77 722 5500", location: "Vigan City, Ilocos Sur",
    leadWeeks: [2, 3], madeToOrder: false, moq: 30, damageRate: 3.1, qualityRating: 4.2, status: "Active", paymentTerms: "Net 15", currency: "PHP",
    contractExpiry: daysFromToday(240), accountManager: "Maria Santos",
    contracts: [{ name: "Craft Supply Agreement 2026", date: "2026-02-12", size: "0.9 MB" }],
    orderHistory: [
      { po: "PO-7807", date: daysFromToday(-58), items: 2, value: 62_000, status: "Closed" },
      { po: "PO-7802", date: daysFromToday(-90), items: 2, value: 58_000, status: "Closed" },
    ],
    performance: perf([90, 91, 89, 92, 90, 93], [3.4, 3.2, 3.5, 3.0, 3.2, 2.9]),
  },
  {
    id: 6, name: "Paete Woodcarvers Guild Inc.", categories: ["Dining"], materials: ["Solid acacia", "Powder-coated steel"],
    contact: "Danilo Cagayat", contactRole: "Guild Master", email: "d.cagayat@paetewoodcarvers.com.ph", phone: "+63 49 557 6600", location: "Paete, Laguna",
    leadWeeks: [10, 12], madeToOrder: true, moq: 1, damageRate: 0.8, qualityRating: 4.8, status: "Active", paymentTerms: "50% deposit, balance on delivery", currency: "PHP",
    contractExpiry: daysFromToday(410), accountManager: "Dennis Uy",
    contracts: [
      { name: "Artisan Production Agreement", date: "2025-11-04", size: "1.4 MB" },
      { name: "Made-to-Order Specification Sheet", date: "2025-11-04", size: "0.7 MB" },
    ],
    orderHistory: [{ po: "PO-7797", date: daysFromToday(-150), items: 1, value: 120_000, status: "Closed" }],
    performance: perf([95, 96, 94, 97, 95, 96], [0.7, 0.9, 0.8, 0.7, 0.8, 0.8]),
  },
  {
    id: 7, name: "Iloilo Hablon Weavers Cooperative", categories: ["Decor & Accents"], materials: ["Hablon cotton"],
    contact: "Teresita Gonzales", contactRole: "Cooperative Manager", email: "t.gonzales@iloilohablon.coop.ph", phone: "+63 33 337 7700", location: "Iloilo City",
    leadWeeks: [2, 4], madeToOrder: false, moq: 20, damageRate: 0.4, qualityRating: 4.7, status: "Active", paymentTerms: "Net 15", currency: "PHP",
    contractExpiry: daysFromToday(300), accountManager: "Maria Santos",
    contracts: [{ name: "Weaving Supply Agreement 2026", date: "2026-01-20", size: "0.8 MB" }],
    orderHistory: [{ po: "PO-7803", date: daysFromToday(-84), items: 1, value: 31_200, status: "Closed" }],
    performance: perf([96, 95, 97, 96, 97, 98], [0.4, 0.5, 0.3, 0.4, 0.4, 0.3]),
  },
  {
    id: 8, name: "Romblon Stone & Brass Works", categories: ["Living Room", "Decor & Accents"], materials: ["Romblon marble", "Solid brass"],
    contact: "Nestor Fetalvero", contactRole: "Owner", email: "n.fetalvero@romblonstonebrass.com.ph", phone: "+63 42 567 8800", location: "Romblon, Romblon",
    leadWeeks: [4, 6], madeToOrder: false, moq: 4, damageRate: 1.4, qualityRating: 4.4, status: "Active", paymentTerms: "Net 30", currency: "PHP",
    contractExpiry: daysFromToday(220), accountManager: "Dennis Uy",
    contracts: [{ name: "Supply Agreement 2026", date: "2026-03-10", size: "1.1 MB" }],
    orderHistory: [
      { po: "PO-7808", date: daysFromToday(-52), items: 2, value: 94_000, status: "Closed" },
      { po: "PO-7795", date: daysFromToday(-125), items: 1, value: 57_000, status: "Closed" },
    ],
    performance: perf([89, 90, 88, 91, 90, 89], [1.6, 1.4, 1.5, 1.3, 1.4, 1.4]),
  },
];

// Purchase orders are built from the catalog so names, SKUs and unit costs can
// never drift from the Products module. Dates are relative to today.
const line = (productId: number, qty: number): POLineItem => {
  const p = PRODUCTS.find((x) => x.id === productId)!;
  return { productId, productName: p.name, sku: p.sku, qty, unitCost: p.costPrice };
};

function po(id: number, poNumber: string, supplierId: number, items: POLineItem[], status: POStatus, createdAgo: number, expectedIn: number, createdBy: string, notes: string, orderRef?: string): PurchaseOrder {
  const supplier = SUPPLIERS.find((s) => s.id === supplierId)!;
  return {
    id, poNumber, supplierId, supplierName: supplier.name, items,
    totalValue: items.reduce((s, l) => s + l.qty * l.unitCost, 0),
    status, expectedDelivery: daysFromToday(expectedIn), createdDate: daysFromToday(-createdAgo), notes, createdBy, orderRef,
  };
}

export const INITIAL_POS: PurchaseOrder[] = [
  po(1, "PO-7829", 3, [line(5, 6)], "Confirmed", 3, 9, "Dennis Uy", "Restock Vigan extendable tables ahead of the next sale window. Crate each top separately."),
  po(2, "PO-7828", 8, [line(12, 6), line(18, 8)], "Draft", 0, 21, "Miguel Aquino", "Marble side tables are below reorder level and brass mirrors are out of stock. Confirm marble slab colour matching before sending."),
  po(3, "PO-7827", 1, [line(1, 10)], "Sent", 2, 18, "Dennis Uy", "3-seater sofa is below reorder level. Deliver to Calamba Warehouse."),
  po(4, "PO-7826", 6, [line(17, 2)], "Confirmed", 19, 64, "Trina Salcedo", "Production order for SO-9208 (Lantaw Resort Cebu). 50% deposit paid on confirmation.", "SO-9208"),
  po(5, "PO-7825", 4, [line(7, 8), line(9, 6)], "Sent", 2, 6, "Miguel Aquino", "Arc lamps are below reorder level. Double-box every capiz shade."),
  po(6, "PO-7824", 1, [line(22, 1)], "Confirmed", 24, 45, "Trina Salcedo", "Production order for SO-9205 (Casa Verano Interiors). Oatmeal cover, right-hand return.", "SO-9205"),
  po(7, "PO-7823", 5, [line(10, 20), line(11, 20)], "Received", 6, -2, "Miguel Aquino", "Received into Calamba Warehouse."),
  po(8, "PO-7822", 2, [line(21, 3)], "Confirmed", 46, -6, "Trina Salcedo", "Production order for SO-9169 (Studio Verde Interiors). Lacquer supply delayed at the workshop; supplier re-promised the build.", "SO-9169"),
  po(9, "PO-7820", 1, [line(2, 8)], "Closed", 30, -11, "Dennis Uy", ""),
  po(10, "PO-7819", 2, [line(3, 8), line(4, 6), line(19, 6)], "Closed", 34, -12, "Dennis Uy", ""),
  po(11, "PO-7818", 1, [line(1, 8), line(13, 8)], "Closed", 38, -13, "Dennis Uy", ""),
  po(12, "PO-7817", 3, [line(5, 6), line(6, 40)], "Closed", 40, -15, "Miguel Aquino", ""),
  po(13, "PO-7816", 7, [line(20, 60)], "Closed", 42, -22, "Miguel Aquino", ""),
  po(14, "PO-7815", 5, [line(10, 30), line(11, 30)], "Closed", 39, -17, "Miguel Aquino", ""),
  po(15, "PO-7814", 3, [line(15, 15), line(16, 20)], "Closed", 41, -19, "Miguel Aquino", ""),
  po(16, "PO-7812", 4, [line(7, 10), line(8, 24), line(9, 12)], "Closed", 44, -18, "Miguel Aquino", ""),
  po(17, "PO-7810", 1, [line(14, 1)], "Closed", 82, -14, "Dennis Uy", "Production order for SO-9176 (Habi Living Boutique). Midnight green velvet.", "SO-9176"),
  po(18, "PO-7809", 8, [line(12, 4), line(18, 6)], "Closed", 46, -21, "Dennis Uy", ""),
];

// Only Active products can be ordered; unit cost defaults from the catalog.
export const ALL_PRODUCTS = PRODUCTS.filter((p) => p.status === "Active").map((p) => ({ id: p.id, name: p.name, sku: p.sku, unitCost: p.costPrice, supplierId: p.supplierId }));

// Timber-legality, quality and trade documents per supplier (shown on the
// supplier Documents tab). Dates are relative so the "Valid / Expiring soon /
// Expired" badges always demonstrate all three states.
export const SUPPLIER_CERTIFICATIONS: Record<number, { name: string; issuer: string; validUntil: string }[]> = {
  1: [
    { name: "DENR Wood Processing Plant Permit", issuer: "DENR Region 7", validUntil: daysFromToday(320) },
    { name: "FSC Chain of Custody", issuer: "SGS Philippines", validUntil: daysFromToday(240) },
    { name: "ISO 9001:2015", issuer: "Bureau Veritas", validUntil: daysFromToday(410) },
  ],
  2: [
    { name: "DENR Wood Processing Plant Permit", issuer: "DENR Region 6", validUntil: daysFromToday(280) },
    { name: "FSC Chain of Custody", issuer: "SGS Philippines", validUntil: daysFromToday(46) },
    { name: "PNS Mark License", issuer: "BPS-DTI", validUntil: daysFromToday(200) },
  ],
  3: [
    { name: "DENR Wood Processing Plant Permit", issuer: "DENR Region 3", validUntil: daysFromToday(360) },
    { name: "PNS Mark License", issuer: "BPS-DTI", validUntil: daysFromToday(150) },
    { name: "ISO 9001:2015", issuer: "TÜV SÜD", validUntil: daysFromToday(520) },
  ],
  4: [
    { name: "BFAR Shell Craft Accreditation", issuer: "Bureau of Fisheries and Aquatic Resources", validUntil: daysFromToday(-25) },
    { name: "PNS Mark License", issuer: "BPS-DTI", validUntil: daysFromToday(75) },
  ],
  5: [
    { name: "PNS Mark License", issuer: "BPS-DTI", validUntil: daysFromToday(260) },
    { name: "NCCA Heritage Craft Certification", issuer: "National Commission for Culture and the Arts", validUntil: daysFromToday(600) },
  ],
  6: [
    { name: "DENR Tree Plantation Registration", issuer: "DENR Region 4A", validUntil: daysFromToday(430) },
    { name: "FSC Chain of Custody", issuer: "SGS Philippines", validUntil: daysFromToday(190) },
    { name: "DENR Wood Processing Plant Permit", issuer: "DENR Region 4A", validUntil: daysFromToday(300) },
  ],
  7: [
    { name: "CDA Certificate of Good Standing", issuer: "Cooperative Development Authority", validUntil: daysFromToday(160) },
    { name: "PTRI Hablon Authenticity Certificate", issuer: "Philippine Textile Research Institute", validUntil: daysFromToday(380) },
  ],
  8: [
    { name: "MGB Quarry Permit (Marble)", issuer: "Mines and Geosciences Bureau", validUntil: daysFromToday(210) },
    { name: "ISO 9001:2015", issuer: "Bureau Veritas", validUntil: daysFromToday(350) },
  ],
};
