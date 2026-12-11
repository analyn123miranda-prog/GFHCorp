// Furniture & Decor product catalog — mock seed data (stands in for a future
// Supabase `products` table, §7). Kept separate from the JSX that renders it.
// Stock quantities are NOT stored here: units on hand come from the shared
// stock store (data/inventory.ts, data/store.ts), so Products, Inventory,
// Procurement, Sales and the Dashboard can never disagree. Prices live only
// here — order forms, POs and the sales ledger all read them from this file.
import { daysFromToday } from "./dates";

export const DIVISION = "furniture-and-decor" as const;

export type ProductStatus = "Active" | "Discontinued" | "Draft";
export type Category = "Living Room" | "Bedroom" | "Dining" | "Office" | "Lighting" | "Decor & Accents";
/** Stocked pieces ship from inventory; made-to-order pieces are built after the order is confirmed. */
export type Fulfilment = "In Stock" | "Made-to-Order";

export const CATEGORIES: Category[] = ["Living Room", "Bedroom", "Dining", "Office", "Lighting", "Decor & Accents"];
export const FULFILMENTS: Fulfilment[] = ["In Stock", "Made-to-Order"];

export const COLLECTIONS = [
  "Batanes Living",
  "Negros Bedroom",
  "Vigan Dining",
  "Capiz Lighting",
  "Burnay Edit",
  "Romblon Accents",
  "Iloilo Workspace",
  "Hablon Textiles",
] as const;
export type Collection = (typeof COLLECTIONS)[number];

export interface Finish {
  name: string;
  hex: string;
}

export interface PriceHistoryPoint {
  date: string;
  cost: number;
  retail: number;
  trade: number;
}

export interface Product {
  id: number;
  payloadId?: string;
  name: string;
  sku: string;
  category: Category;
  collection: Collection;
  status: ProductStatus;
  description: string;
  material: string;
  finishes: Finish[];
  /** e.g. "220 × 90 × 78 cm" (width × depth × height) */
  dimensions: string;
  weightKg: number;
  assemblyRequired: boolean;
  fulfilment: Fulfilment;
  /** Made-to-order only: [min, max] weeks from order confirmation to ready-for-delivery. */
  leadTimeWeeks: [number, number] | null;
  costPrice: number;
  /** Direct-consumer price. */
  retailPrice: number;
  /** Price for interior designers / trade and retail buyers. */
  tradePrice: number;
  reorderLevel: number;
  supplierId: number;
  discontinuedOn?: string;
  priceHistory: PriceHistoryPoint[];
  hue: string;
  image?: string;
  imageId?: string;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];

// Deterministic 9-month price history (no Math.random): cost and prices creep
// up a little each month, with a list-price step in June.
function history(cost: number, retail: number, trade: number): PriceHistoryPoint[] {
  return MONTHS.map((date, i) => {
    const ramp = 0.95 + (i * 0.05) / 8;
    const step = i >= 5 ? 1 : 0.97;
    return {
      date,
      cost: Math.round(cost * (0.93 + (i * 0.07) / 8)),
      retail: Math.round((retail * ramp * step) / 100) * 100,
      trade: Math.round((trade * ramp * step) / 100) * 100,
    };
  });
}

export function leadTimeText(p: Pick<Product, "leadTimeWeeks">): string {
  if (!p.leadTimeWeeks) return "Ships from stock";
  const [a, b] = p.leadTimeWeeks;
  return a === b ? `${a} weeks` : `${a}–${b} weeks`;
}

/** Days from confirmation to promised date for a made-to-order piece (upper end of the range). */
export function leadTimeDays(p: Pick<Product, "leadTimeWeeks">): number {
  return p.leadTimeWeeks ? p.leadTimeWeeks[1] * 7 : 0;
}

const F = (name: string, hex: string): Finish => ({ name, hex });

/* ─── Seed data ──────────────────────────────────────────────── */
export const PRODUCTS: Product[] = [
  {
    id: 1, name: "Batanes 3-Seater Sofa", sku: "LR-BAT-03", category: "Living Room", collection: "Batanes Living", status: "Active",
    description: "A low-profile three-seater with kiln-dried acacia legs and a hablon-weave linen cover. High-resilience foam keeps its shape in humid conditions; covers zip off for laundering.",
    material: "Kiln-dried acacia / hablon-weave linen", finishes: [F("Slate Grey", "#6b7280"), F("Oatmeal", "#d8cfbf"), F("Indigo", "#2f3e6b")],
    dimensions: "220 × 90 × 78 cm", weightKg: 62, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 27500, retailPrice: 62900, tradePrice: 47200, reorderLevel: 12, supplierId: 1, priceHistory: history(27500, 62900, 47200), hue: "#EEF2F7",
  },
  {
    id: 2, name: "Batanes 2-Seater Sofa", sku: "LR-BAT-02", category: "Living Room", collection: "Batanes Living", status: "Active",
    description: "The compact sibling to the 3-seater. Identical construction and cover, sized for condominium living rooms and studio apartments.",
    material: "Kiln-dried acacia / hablon-weave linen", finishes: [F("Oatmeal", "#d8cfbf"), F("Slate Grey", "#6b7280")],
    dimensions: "168 × 88 × 78 cm", weightKg: 48, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 21000, retailPrice: 48900, tradePrice: 36700, reorderLevel: 10, supplierId: 1, priceHistory: history(21000, 48900, 36700), hue: "#F3EFE8",
  },
  {
    id: 3, name: "Hablon King Bed Frame", sku: "BR-HKB-01", category: "Bedroom", collection: "Negros Bedroom", status: "Active",
    description: "A king bed frame with a button-tufted hablon headboard and solid mahogany legs finished in natural oil. Slatted base, no box spring needed.",
    material: "Mahogany / hablon cotton", finishes: [F("Natural Oil", "#c9a77c"), F("Espresso", "#4a3428")],
    dimensions: "193 × 215 × 100 cm", weightKg: 74, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 22500, retailPrice: 54900, tradePrice: 41200, reorderLevel: 8, supplierId: 2, priceHistory: history(22500, 54900, 41200), hue: "#F5EFE6",
  },
  {
    id: 4, name: "Hablon Queen Bed Frame", sku: "BR-HQB-01", category: "Bedroom", collection: "Negros Bedroom", status: "Active",
    description: "Queen version of the Hablon bed. Same material specification and finish palette.",
    material: "Mahogany / hablon cotton", finishes: [F("Natural Oil", "#c9a77c"), F("Espresso", "#4a3428")],
    dimensions: "163 × 210 × 100 cm", weightKg: 64, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 19500, retailPrice: 46900, tradePrice: 35200, reorderLevel: 8, supplierId: 2, priceHistory: history(19500, 46900, 35200), hue: "#F5EFE6",
  },
  {
    id: 5, name: "Vigan Extendable Dining Table", sku: "DI-VXT-01", category: "Dining", collection: "Vigan Dining", status: "Active",
    description: "An extendable table seating six to ten, with an acacia top and a powder-coated steel frame. The butterfly leaf stores under the top.",
    material: "Acacia / powder-coated steel", finishes: [F("Walnut Stain", "#7a5a43"), F("Natural Acacia", "#c8a878")],
    dimensions: "160 × 90 × 76 cm", weightKg: 58, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 24000, retailPrice: 58900, tradePrice: 44200, reorderLevel: 6, supplierId: 3, priceHistory: history(24000, 58900, 44200), hue: "#F4EEE6",
  },
  {
    id: 6, name: "Vigan Dining Chair", sku: "DI-VCH-01", category: "Dining", collection: "Vigan Dining", status: "Active",
    description: "Hand-woven rattan cord seat on a slim steel frame. Sold individually; pairs with the Vigan tables.",
    material: "Rattan cord / powder-coated steel", finishes: [F("Sand Cord", "#d9c7a3"), F("Charcoal Cord", "#3d3d3d")],
    dimensions: "48 × 52 × 82 cm", weightKg: 5, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 3400, retailPrice: 8900, tradePrice: 6700, reorderLevel: 24, supplierId: 3, priceHistory: history(3400, 8900, 6700), hue: "#F5F0E4",
  },
  {
    id: 7, name: "Arc Floor Lamp — Brushed Brass", sku: "LT-ARC-01", category: "Lighting", collection: "Capiz Lighting", status: "Active",
    description: "A statement arc floor lamp with a hand-brushed brass finish and a Romblon marble base. Takes an E27 bulb (not included).",
    material: "Steel / brushed brass / marble", finishes: [F("Brushed Brass", "#b89a5b"), F("Matte Black", "#2b2b2b")],
    dimensions: "40 × 40 × 180 cm", weightKg: 14, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 6800, retailPrice: 17900, tradePrice: 13400, reorderLevel: 10, supplierId: 4, priceHistory: history(6800, 17900, 13400), hue: "#F7F1E3",
  },
  {
    id: 8, name: "Rattan Pendant Light", sku: "LT-RPN-01", category: "Lighting", collection: "Capiz Lighting", status: "Active",
    description: "Hand-woven natural rattan pendant with a brass fitting, suited to dining and living zones. Bulb not included.",
    material: "Natural rattan / brass", finishes: [F("Natural", "#d3b58a"), F("Smoked", "#8a6b4a")],
    dimensions: "Ø 50 × 40 cm", weightKg: 1.4, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 1900, retailPrice: 5900, tradePrice: 4400, reorderLevel: 12, supplierId: 4, priceHistory: history(1900, 5900, 4400), hue: "#F6EEDD",
  },
  {
    id: 9, name: "Capiz Table Lamp", sku: "LT-CTL-01", category: "Lighting", collection: "Capiz Lighting", status: "Active",
    description: "A table lamp with a hand-cut capiz shell shade that gives a soft pearl glow. Each shade shows natural variation.",
    material: "Capiz shell / brass", finishes: [F("Pearl", "#efe9dc"), F("Smoked Capiz", "#9c8f7b")],
    dimensions: "Ø 24 × 46 cm", weightKg: 2.2, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 2700, retailPrice: 7400, tradePrice: 5600, reorderLevel: 10, supplierId: 4, priceHistory: history(2700, 7400, 5600), hue: "#F8F4EA",
  },
  {
    id: 10, name: "Burnay Accent Vase — Large", sku: "DA-BAV-LG", category: "Decor & Accents", collection: "Burnay Edit", status: "Active",
    description: "Wheel-thrown burnay earthenware with a soft sage-glazed interior. Each piece is hand-finished and unique.",
    material: "Burnay earthenware / glaze", finishes: [F("Terracotta", "#c2714f"), F("Sand", "#ddc9a3")],
    dimensions: "28 × 28 × 42 cm", weightKg: 2.1, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 850, retailPrice: 2800, tradePrice: 2100, reorderLevel: 20, supplierId: 5, priceHistory: history(850, 2800, 2100), hue: "#F8ECE4",
  },
  {
    id: 11, name: "Burnay Accent Vase — Small", sku: "DA-BAV-SM", category: "Decor & Accents", collection: "Burnay Edit", status: "Active",
    description: "Smaller companion to the large vase, ideal for shelf styling and tablescapes. Same hand-glaze process.",
    material: "Burnay earthenware / glaze", finishes: [F("Terracotta", "#c2714f"), F("Sand", "#ddc9a3")],
    dimensions: "16 × 16 × 22 cm", weightKg: 0.9, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 420, retailPrice: 1400, tradePrice: 1050, reorderLevel: 20, supplierId: 5, priceHistory: history(420, 1400, 1050), hue: "#F8ECE4",
  },
  {
    id: 12, name: "Romblon Marble Side Table", sku: "LR-RMS-01", category: "Living Room", collection: "Romblon Accents", status: "Active",
    description: "A Romblon marble top on a hand-bent brass rod base. Each slab has its own veining. Works as a sofa-side or bedside table.",
    material: "Romblon marble / brass", finishes: [F("White Marble", "#ecebe8"), F("Green Marble", "#7c8f7a")],
    dimensions: "45 × 45 × 52 cm", weightKg: 16, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 9500, retailPrice: 24900, tradePrice: 18700, reorderLevel: 6, supplierId: 8, priceHistory: history(9500, 24900, 18700), hue: "#F1F1EF",
  },
  {
    id: 13, name: "Boucle Accent Chair", sku: "LR-BAC-01", category: "Living Room", collection: "Batanes Living", status: "Active",
    description: "A generous armchair in ecru boucle on a solid mahogany swivel base — a statement piece for reading corners and lobbies.",
    material: "Boucle / mahogany", finishes: [F("Ecru", "#efe8da"), F("Charcoal", "#4b4b4b")],
    dimensions: "75 × 72 × 80 cm", weightKg: 19, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 12000, retailPrice: 31900, tradePrice: 23900, reorderLevel: 8, supplierId: 1, priceHistory: history(12000, 31900, 23900), hue: "#F5F1E9",
  },
  {
    id: 14, name: "Velvet Chaise Longue", sku: "LR-VCL-01", category: "Living Room", collection: "Batanes Living", status: "Active",
    description: "A left-hand-return chaise in deep-dyed velvet, made to order in seven colourways. Built on a kiln-dried hardwood frame.",
    material: "Velvet / kiln-dried hardwood", finishes: [F("Midnight Green", "#1f3d36"), F("Dusty Rose", "#c9a3a0"), F("Navy", "#1e2a4a")],
    dimensions: "170 × 70 × 75 cm", weightKg: 38, assemblyRequired: true, fulfilment: "Made-to-Order", leadTimeWeeks: [8, 10],
    costPrice: 19500, retailPrice: 52900, tradePrice: 39700, reorderLevel: 0, supplierId: 1, priceHistory: history(19500, 52900, 39700), hue: "#EAF0EE",
  },
  {
    id: 15, name: "Standing Desk — Matte Black", sku: "OF-STD-01", category: "Office", collection: "Iloilo Workspace", status: "Active",
    description: "A height-adjustable standing desk with a matte black powder-coated steel frame and an engineered-wood top. Dual-motor lift, 4 memory presets.",
    material: "Powder-coated steel / engineered wood", finishes: [F("Matte Black", "#262626"), F("White", "#f2f2f2")],
    dimensions: "140 × 70 × 75 cm", weightKg: 36, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 6500, retailPrice: 16900, tradePrice: 12700, reorderLevel: 10, supplierId: 3, priceHistory: history(6500, 16900, 12700), hue: "#EEF0F3",
  },
  {
    id: 16, name: "Ergonomic Task Chair", sku: "OF-ETC-01", category: "Office", collection: "Iloilo Workspace", status: "Active",
    description: "A high-back mesh task chair with lumbar support, adjustable armrests and a five-star aluminium base. Rated for 8-hour daily use.",
    material: "Mesh / aluminium", finishes: [F("Black Mesh", "#2b2b2b"), F("Grey Mesh", "#8a8f96")],
    dimensions: "65 × 65 × 120 cm", weightKg: 14, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 5200, retailPrice: 14500, tradePrice: 10900, reorderLevel: 12, supplierId: 3, priceHistory: history(5200, 14500, 10900), hue: "#EEF0F3",
  },
  {
    id: 17, name: "Herringbone Acacia Dining Table", sku: "DI-HAD-01", category: "Dining", collection: "Vigan Dining", status: "Active",
    description: "A 200 cm dining table with a solid acacia herringbone-parquet top and a matte black steel base, hand-built by Paete carvers. Made to order.",
    material: "Solid acacia / powder-coated steel", finishes: [F("Natural Acacia", "#c8a878"), F("Smoked Acacia", "#6f5238")],
    dimensions: "200 × 90 × 76 cm", weightKg: 82, assemblyRequired: true, fulfilment: "Made-to-Order", leadTimeWeeks: [10, 12],
    costPrice: 30000, retailPrice: 74900, tradePrice: 56200, reorderLevel: 0, supplierId: 6, priceHistory: history(30000, 74900, 56200), hue: "#F4EDE2",
  },
  {
    id: 18, name: "Geometric Brass Mirror", sku: "DA-GBM-01", category: "Decor & Accents", collection: "Romblon Accents", status: "Active",
    description: "An octagonal mirror in a hand-welded solid brass frame, ready to hang with two fixing points.",
    material: "Solid brass / mirror glass", finishes: [F("Brass", "#b89a5b")],
    dimensions: "Ø 80 cm", weightKg: 7, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 4600, retailPrice: 12900, tradePrice: 9700, reorderLevel: 6, supplierId: 8, priceHistory: history(4600, 12900, 9700), hue: "#F7F1E3",
  },
  {
    id: 19, name: "Hablon Nightstand — Pair", sku: "BR-HNS-PR", category: "Bedroom", collection: "Negros Bedroom", status: "Active",
    description: "A matched pair of bedside tables with a hablon-wrapped drawer front, mahogany carcass and brushed brass pulls.",
    material: "Mahogany / hablon cotton / brass", finishes: [F("Natural Oil", "#c9a77c"), F("Espresso", "#4a3428")],
    dimensions: "55 × 40 × 58 cm (each)", weightKg: 30, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 10500, retailPrice: 26900, tradePrice: 20200, reorderLevel: 8, supplierId: 2, priceHistory: history(10500, 26900, 20200), hue: "#F5EFE6",
  },
  {
    id: 20, name: "Hablon Cotton Throw — Oatmeal", sku: "DA-HCT-01", category: "Decor & Accents", collection: "Hablon Textiles", status: "Active",
    description: "A 100% cotton throw hand-loomed in Iloilo in small batches, with a fringed end. Machine washable at 30 °C.",
    material: "100% cotton, hand-loomed", finishes: [F("Oatmeal", "#d8cfbf"), F("Indigo", "#2f3e6b")],
    dimensions: "130 × 180 cm", weightKg: 0.8, assemblyRequired: false, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 520, retailPrice: 1850, tradePrice: 1400, reorderLevel: 20, supplierId: 7, priceHistory: history(520, 1850, 1400), hue: "#F6F2EA",
  },
  {
    id: 21, name: "Modular Bookshelf — Gmelina", sku: "OF-MBS-01", category: "Office", collection: "Iloilo Workspace", status: "Active",
    description: "A modular open shelving system in gmelina with a white-lacquered interior. Each module is 40 cm wide and is built to the customer's width and height.",
    material: "Gmelina / lacquer", finishes: [F("Natural Gmelina", "#d9c19a"), F("White Lacquer", "#f2f2f2")],
    dimensions: "120 × 35 × 200 cm", weightKg: 44, assemblyRequired: true, fulfilment: "Made-to-Order", leadTimeWeeks: [4, 6],
    costPrice: 15500, retailPrice: 39900, tradePrice: 29900, reorderLevel: 0, supplierId: 2, priceHistory: history(15500, 39900, 29900), hue: "#F5F0E4",
  },
  {
    id: 22, name: "Batanes Sectional Sofa", sku: "LR-BAT-SC", category: "Living Room", collection: "Batanes Living", status: "Active",
    description: "An L-shaped modular sectional, configurable with a left or right return. Identical construction to the Batanes range. Made to order.",
    material: "Kiln-dried acacia / hablon-weave linen", finishes: [F("Oatmeal", "#d8cfbf"), F("Slate Grey", "#6b7280"), F("Indigo", "#2f3e6b")],
    dimensions: "280 × 170 × 78 cm", weightKg: 96, assemblyRequired: true, fulfilment: "Made-to-Order", leadTimeWeeks: [8, 10],
    costPrice: 38000, retailPrice: 96900, tradePrice: 72700, reorderLevel: 0, supplierId: 1, priceHistory: history(38000, 96900, 72700), hue: "#EEF2F7",
  },
  {
    id: 23, name: "Slim Wardrobe — Gmelina White", sku: "BR-SWD-01", category: "Bedroom", collection: "Negros Bedroom", status: "Discontinued",
    description: "A slim two-door wardrobe in white-oiled gmelina with recessed handles and a full-height internal mirror. Superseded by the modular wardrobe range.",
    material: "Gmelina / mirror glass", finishes: [F("White Oil", "#f0ece4")],
    dimensions: "90 × 55 × 200 cm", weightKg: 68, assemblyRequired: true, fulfilment: "In Stock", leadTimeWeeks: null,
    costPrice: 17500, retailPrice: 44900, tradePrice: 33700, reorderLevel: 0, supplierId: 2, discontinuedOn: daysFromToday(-92), priceHistory: history(17500, 44900, 33700), hue: "#F3F1EC",
  },
];

export const getProduct = (id: number): Product | undefined => PRODUCTS.find((p) => p.id === id);
