// Furniture & Decor Products — the catalog: dimensions, materials and finish
// swatches, assembly, in-stock vs made-to-order with lead time, and retail vs
// trade pricing with the Silver / Gold / Platinum trade tiers. Products are
// read from and written to the shared store, so stock, prices and status stay
// in step with every other module.
import { useMemo, useState } from "react";
import Image from "next/image";
import { color, font, radius, shadow, chartTheme, type StatusTone } from "./design-system/tokens";
import { formatCurrency, formatDate, formatNumber } from "./design-system/format";
import { Card, PageHeader, Badge, Button, Tabs, Tag, SegmentedControl, ExportButton, EmptyState, InfoTooltip } from "./design-system/primitives";
import { Table, type Column, SearchInput, FilterBar, FilterChip } from "./design-system/table";
import { Modal, Drawer } from "./design-system/overlay";
import { Select, TextInput, NumberInput, Textarea, Checkbox } from "./design-system/inputs";
import { IconPlus, IconProducts, IconEdit, IconInventory, IconAssembly, IconTrash } from "./design-system/icons";
import { useToast } from "./design-system/toast";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { CATEGORIES, COLLECTIONS, FULFILMENTS, leadTimeText, type Category, type Collection, type Finish, type Fulfilment, type Product, type ProductStatus } from "./data/catalog";
import { SUPPLIERS, supplierLeadText } from "./data/procurement";
import { TIERS, tierPrice, TIER_DISCOUNT_LABEL } from "./data/sales";
import { daysFromToday } from "./data/dates";
import { useStore, actions } from "./data/store";
import { availableQty, onHand, stockStatus } from "./data/selectors";
import { StatBox, DetailRows, Swatches, FormSection, Field, EmptyNote } from "./ui";
import { deleteProductAction, saveProductAction, setProductStatusAction, uploadProductImageAction } from "@/app/(frontend)/product-actions";

const STATUSES: ProductStatus[] = ["Active", "Draft", "Discontinued"];
type SortChoice = "name" | "retailPrice" | "stock";

// ─── Helpers ───────────────────────────────────────────────────────────

function statusTone(s: ProductStatus): StatusTone {
  if (s === "Active") return "green";
  if (s === "Draft") return "amber";
  return "neutral";
}

const num = (n: number) => (Number.isFinite(n) ? n : 0);
const supplierName = (id: number) => SUPPLIERS.find((s) => s.id === id)?.name ?? "—";
const priceTick = (v: number) => `₱${v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, "")}k` : Math.round(v)}`;
const marginPct = (p: Pick<Product, "costPrice" | "retailPrice">) => (p.retailPrice > 0 ? Math.round(((p.retailPrice - p.costPrice) / p.retailPrice) * 100) : 0);

// Product photo with a graceful fallback: pieces without a photo get a tinted
// panel in the piece's own palette.
function ProductImage({ product, height, width }: { product: Product; height: number; width?: number | string }) {
  const [failed, setFailed] = useState(false);
  if (product.image && !failed) {
    return (
      <div style={{ width: width ?? "100%", height, position: "relative" }}>
        <Image src={product.image} alt={product.name} fill sizes={typeof width === "number" ? `${width}px` : "(max-width: 700px) 100vw, 260px"} onError={() => setFailed(true)} style={{ objectFit: "cover" }} />
      </div>
    );
  }
  return (
    <div style={{ width: width ?? "100%", height, background: product.hue, display: "flex", alignItems: "center", justifyContent: "center", color: color.gfa200 }}>
      <IconProducts size={Math.min(40, Math.round(height * 0.4))} />
    </div>
  );
}

function stockCaption(p: Product, avail: number, low: boolean): { text: string; red: boolean } {
  if (p.fulfilment === "Made-to-Order") return { text: `Made to order · ${leadTimeText(p)}`, red: false };
  if (avail <= 0) return { text: "Out of stock", red: true };
  return { text: `${formatNumber(avail)} available${low ? " — low" : ""}`, red: low };
}

// ─── Grid card ─────────────────────────────────────────────────────────

function GridCard({ product, avail, low, selected, onSelect, onClick }: { product: Product; avail: number; low: boolean; selected: boolean; onSelect: () => void; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  const cap = stockCaption(product, avail, low);
  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        background: color.white, borderRadius: radius.card, border: `1.5px solid ${selected ? color.gfa500 : hover ? color.gfa300 : color.gfa100}`,
        boxShadow: selected ? `0 0 0 2px ${color.gfa200}` : shadow.rest, cursor: "pointer", overflow: "hidden", transition: "border-color 150ms ease",
      }}
    >
      <div style={{ height: 160, position: "relative", borderBottom: `1px solid ${color.gfa100}`, overflow: "hidden" }}>
        <ProductImage product={product} height={160} />
        <div style={{ position: "absolute", top: 10, left: 10, background: "rgba(255,255,255,0.9)", borderRadius: 4, padding: 3, display: "flex" }} onClick={(e) => e.stopPropagation()}>
          <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select ${product.name}`} style={{ width: 15, height: 15, accentColor: color.gfa500, cursor: "pointer" }} />
        </div>
        <div style={{ position: "absolute", top: 10, right: 10 }}>
          <Badge label={product.status} tone={statusTone(product.status)} />
        </div>
      </div>
      <div style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
          <Tag label={product.category} />
          {product.fulfilment === "Made-to-Order" && <Tag label="Made-to-order" />}
        </div>
        <h3 style={{ fontFamily: font.serif, fontSize: 14.5, fontWeight: 600, color: color.gfa800, lineHeight: 1.3, margin: "7px 0 6px" }}>{product.name}</h3>
        <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, marginBottom: 6 }}>{product.sku} · {product.dimensions}</div>
        <div style={{ marginBottom: 10 }}><Swatches finishes={product.finishes} /></div>
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 8 }}>
          <div>
            <div style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800, lineHeight: 1 }}>{formatCurrency(product.retailPrice)}</div>
            <div style={{ fontFamily: font.sans, fontSize: 10.5, color: color.gfa300, marginTop: 2 }}>Trade {formatCurrency(product.tradePrice)}</div>
          </div>
          <div style={{ fontFamily: font.sans, fontSize: 11.5, fontWeight: cap.red ? 600 : 400, color: cap.red ? color.statusRed : color.gfa300, textAlign: "right" }}>{cap.text}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Product form (create / edit) — one plain object, insert/update-ready ─

type FormData = {
  name: string;
  sku: string;
  category: Category;
  collection: Collection;
  status: ProductStatus;
  supplierId: number;
  description: string;
  image: string;
  imageFile: File | null;
  material: string;
  finishes: string; // one per line: "Name, #hex"
  dimensions: string;
  weightKg: number;
  assemblyRequired: boolean;
  fulfilment: Fulfilment;
  leadMin: number;
  leadMax: number;
  reorderLevel: number;
  costPrice: number;
  retailPrice: number;
  tradePrice: number;
};

const finishesToText = (fs: Finish[]) => fs.map((f) => `${f.name}, ${f.hex}`).join("\n");
function parseFinishes(text: string): Finish[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [name, hex] = l.split(",").map((x) => x.trim());
      return { name, hex: /^#[0-9a-fA-F]{6}$/.test(hex ?? "") ? hex : "#d9d2c5" };
    });
}

function emptyForm(p?: Product): FormData {
  return {
    name: p?.name ?? "", sku: p?.sku ?? "", category: p?.category ?? "Living Room", collection: p?.collection ?? COLLECTIONS[0], status: p?.status ?? "Active",
    supplierId: p?.supplierId ?? SUPPLIERS[0].id, description: p?.description ?? "", image: p?.image ?? "", imageFile: null, material: p?.material ?? "", finishes: p ? finishesToText(p.finishes) : "",
    dimensions: p?.dimensions ?? "", weightKg: p?.weightKg ?? NaN, assemblyRequired: p?.assemblyRequired ?? false, fulfilment: p?.fulfilment ?? "In Stock",
    leadMin: p?.leadTimeWeeks?.[0] ?? 4, leadMax: p?.leadTimeWeeks?.[1] ?? 6, reorderLevel: p?.reorderLevel ?? NaN,
    costPrice: p?.costPrice ?? NaN, retailPrice: p?.retailPrice ?? NaN, tradePrice: p?.tradePrice ?? NaN,
  };
}

function ProductFormModal({ product, onClose, onSave }: { product?: Product; onClose: () => void; onSave: (f: FormData) => void }) {
  const [form, setForm] = useState<FormData>(emptyForm(product));
  const [showErrors, setShowErrors] = useState(false);
  const set = <K extends keyof FormData>(k: K) => (v: FormData[K]) => setForm((f) => ({ ...f, [k]: v }));
  const mto = form.fulfilment === "Made-to-Order";

  const errors = {
    name: form.name.trim() ? "" : "Product name is required",
    sku: form.sku.trim() ? "" : "SKU is required",
    dimensions: form.dimensions.trim() ? "" : "Enter dimensions, e.g. 220 × 90 × 78 cm",
    lead: !mto || (Number.isFinite(form.leadMin) && Number.isFinite(form.leadMax) && form.leadMin > 0 && form.leadMax >= form.leadMin) ? "" : "Enter a lead time range in weeks (max at least min)",
    retailPrice: Number.isFinite(form.retailPrice) && form.retailPrice > 0 ? "" : "Enter a retail price above 0",
  };
  const valid = !errors.name && !errors.sku && !errors.dimensions && !errors.lead && !errors.retailPrice;

  function submit(status?: ProductStatus) {
    setShowErrors(true);
    if (!valid) return;
    onSave(status ? { ...form, status } : form);
  }
  const e = (k: keyof typeof errors) => (showErrors ? errors[k] : "");

  return (
    <Modal
      title={product ? "Edit Product" : "Add New Product"}
      onClose={onClose}
      width={620}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          {!product && <Button variant="secondary" onClick={() => submit("Draft")}>Save as Draft</Button>}
          <Button onClick={() => submit()}>{product ? "Save Changes" : "Create Product"}</Button>
        </>
      }
    >
      <FormSection title="Basics">
        <Field label="Product name" htmlFor="pf-name" wide error={e("name")}><TextInput id="pf-name" value={form.name} onChange={set("name")} placeholder="e.g. Batanes 3-Seater Sofa" /></Field>
        <Field label="SKU" htmlFor="pf-sku" error={e("sku")}><TextInput id="pf-sku" value={form.sku} onChange={set("sku")} placeholder="e.g. LR-BAT-03" /></Field>
        <Field label="Status" htmlFor="pf-status"><Select id="pf-status" value={form.status} onChange={(v) => set("status")(v as ProductStatus)} options={STATUSES.map((s) => ({ value: s, label: s }))} /></Field>
        <Field label="Category" htmlFor="pf-cat"><Select id="pf-cat" value={form.category} onChange={(v) => set("category")(v as Category)} options={CATEGORIES.map((c) => ({ value: c, label: c }))} /></Field>
        <Field label="Collection" htmlFor="pf-col"><Select id="pf-col" value={form.collection} onChange={(v) => set("collection")(v as Collection)} options={COLLECTIONS.map((c) => ({ value: c, label: c }))} /></Field>
        <Field label="Workshop / supplier" htmlFor="pf-sup" wide><Select id="pf-sup" value={String(form.supplierId)} onChange={(v) => set("supplierId")(Number(v))} options={SUPPLIERS.map((s) => ({ value: String(s.id), label: s.name }))} /></Field>
        <Field label="Description" htmlFor="pf-desc" wide><Textarea id="pf-desc" value={form.description} onChange={set("description")} rows={3} placeholder="What the piece is, how it is made and where it suits…" /></Field>
        <Field label="Product image (optional)" htmlFor="pf-img" wide>
          <input
            id="pf-img"
            type="file"
            accept="image/*"
            onChange={(event) => set("imageFile")(event.target.files?.[0] ?? null)}
            style={{ width: "100%", padding: "9px 12px", fontFamily: font.sans, fontSize: 13, border: `1.5px solid ${color.gfa100}`, borderRadius: radius.control, color: color.ink, background: color.white }}
          />
          {form.image && !form.imageFile && <div style={{ marginTop: 6, fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>The current uploaded image will be kept.</div>}
        </Field>
      </FormSection>

      <FormSection title="Materials, size and assembly">
        <Field label="Material" htmlFor="pf-mat" wide><TextInput id="pf-mat" value={form.material} onChange={set("material")} placeholder="e.g. Kiln-dried acacia / hablon-weave linen" /></Field>
        <Field label="Finishes (one per line: name, #colour)" htmlFor="pf-fin" wide><Textarea id="pf-fin" value={form.finishes} onChange={set("finishes")} rows={3} placeholder={"Oatmeal, #d8cfbf\nSlate Grey, #6b7280"} /></Field>
        <Field label="Dimensions (W × D × H, cm)" htmlFor="pf-dim" error={e("dimensions")}><TextInput id="pf-dim" value={form.dimensions} onChange={set("dimensions")} placeholder="220 × 90 × 78 cm" /></Field>
        <Field label="Weight (kg)" htmlFor="pf-wt"><NumberInput id="pf-wt" value={form.weightKg} onChange={set("weightKg")} min={0} /></Field>
        <Field label="Assembly" wide><Checkbox checked={form.assemblyRequired} onChange={set("assemblyRequired")} label="Assembly required on delivery (flat-packed or knock-down)" /></Field>
      </FormSection>

      <FormSection title="Fulfilment">
        <Field label="Fulfilment" htmlFor="pf-ful"><Select id="pf-ful" value={form.fulfilment} onChange={(v) => set("fulfilment")(v as Fulfilment)} options={FULFILMENTS.map((f) => ({ value: f, label: f }))} /></Field>
        {mto ? (
          <Field label="Lead time (weeks, min – max)" error={e("lead")}>
            <div style={{ display: "flex", gap: 8 }}>
              <NumberInput value={form.leadMin} onChange={set("leadMin")} min={1} />
              <NumberInput value={form.leadMax} onChange={set("leadMax")} min={1} />
            </div>
          </Field>
        ) : (
          <Field label="Reorder level (units)" htmlFor="pf-ro"><NumberInput id="pf-ro" value={form.reorderLevel} onChange={set("reorderLevel")} min={0} /></Field>
        )}
      </FormSection>

      <FormSection title="Pricing (₱)">
        <Field label="Cost price" htmlFor="pf-cost"><NumberInput id="pf-cost" value={form.costPrice} onChange={set("costPrice")} min={0} /></Field>
        <Field label="Retail price" htmlFor="pf-retail" error={e("retailPrice")}><NumberInput id="pf-retail" value={form.retailPrice} onChange={set("retailPrice")} min={0} /></Field>
        <Field label="Trade price (Gold tier)" htmlFor="pf-trade" wide><NumberInput id="pf-trade" value={form.tradePrice} onChange={set("tradePrice")} min={0} placeholder="Leave blank for 75% of retail" /></Field>
      </FormSection>
    </Modal>
  );
}

// ─── Import from CSV (pasted text) ────────────────────────────────────────

type ImportRow = { name: string; sku: string; category: Category; material: string; fulfilment: Fulfilment; costPrice: number; retailPrice: number };

function parseImport(text: string): { rows: ImportRow[]; skipped: number } {
  const rows: ImportRow[] = [];
  let skipped = 0;
  for (const line of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const [name, sku, cat, material, ful, cost, retail] = line.split(",").map((x) => x.trim());
    const category = CATEGORIES.find((c) => c.toLowerCase() === (cat ?? "").toLowerCase());
    const fulfilment = FULFILMENTS.find((f) => f.toLowerCase() === (ful ?? "").toLowerCase());
    const costPrice = Number(cost);
    const retailPrice = Number(retail);
    if (!name || !sku || !category || !fulfilment || !Number.isFinite(costPrice) || !Number.isFinite(retailPrice) || retailPrice <= 0) {
      skipped++;
      continue;
    }
    rows.push({ name, sku, category, material: material ?? "", fulfilment, costPrice, retailPrice });
  }
  return { rows, skipped };
}

function ImportModal({ onClose, onImport }: { onClose: () => void; onImport: (rows: ImportRow[]) => void }) {
  const [text, setText] = useState("");
  const { rows, skipped } = useMemo(() => parseImport(text), [text]);
  return (
    <Modal
      title="Import Products from CSV"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button disabled={rows.length === 0} onClick={() => onImport(rows)}>Import {rows.length > 0 ? `${rows.length} product${rows.length > 1 ? "s" : ""}` : ""}</Button>
        </>
      }
    >
      <p style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, lineHeight: 1.6, margin: "0 0 12px" }}>
        Paste one product per line as <strong style={{ color: color.gfa800 }}>name, SKU, category, material, fulfilment, cost price, retail price</strong>. Fulfilment is In Stock or Made-to-Order. Imported products are added as drafts; add sizes and finishes afterwards.
      </p>
      <Textarea value={text} onChange={setText} rows={7} placeholder={"Capiz Wall Sconce, LT-CWS-01, Lighting, Capiz shell / brass, In Stock, 2100, 5900\nCebu Platform Bed, BR-CPB-01, Bedroom, Mahogany, Made-to-Order, 18500, 46900"} />
      <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginTop: 8 }}>
        {rows.length} valid row{rows.length !== 1 ? "s" : ""}
        {skipped > 0 && <span style={{ color: color.statusAmber, fontWeight: 600 }}> · {skipped} skipped (check category, fulfilment and prices)</span>}
      </div>
    </Modal>
  );
}

// ─── Product detail drawer ───────────────────────────────────────────────

type DetailTab = "overview" | "specs" | "pricing" | "supplier";

function ProductDetailDrawer({ product, onClose, onEdit, onDelete }: { product: Product; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  const { levels, orders } = useStore();
  const [tab, setTab] = useState<DetailTab>("overview");
  const supplier = SUPPLIERS.find((s) => s.id === product.supplierId);
  const status = stockStatus(product, levels, orders);
  const avail = availableQty(levels, orders, product.id);
  const mto = product.fulfilment === "Made-to-Order";
  const margin = marginPct(product);

  return (
    <Drawer title={product.name} subtitle={`${product.sku} · ${product.collection}`} onClose={onClose} width={520}>
      <div style={{ height: 190, borderRadius: radius.card, overflow: "hidden", border: `1px solid ${color.gfa100}`, marginBottom: 14 }}>
        <ProductImage product={product} height={190} />
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Tag label={product.category} />
          <Tag label={mto ? `Made-to-order · ${leadTimeText(product)}` : "Ships from stock"} />
          <Badge label={product.status} tone={statusTone(product.status)} />
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Button variant="destructive" size="small" icon={<IconTrash size={13} />} onClick={onDelete}>Delete</Button>
          <Button size="small" icon={<IconEdit size={13} />} onClick={onEdit}>Edit</Button>
        </div>
      </div>

      <Tabs
        tabs={[{ id: "overview", label: "Overview" }, { id: "specs", label: "Specifications" }, { id: "pricing", label: "Pricing" }, { id: "supplier", label: "Supplier" }]}
        active={tab}
        onChange={setTab}
      />

      <div style={{ marginTop: 18 }}>
        {tab === "overview" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
              <StatBox label="Retail price" value={formatCurrency(product.retailPrice)} />
              {mto ? <StatBox label="Lead time" value={leadTimeText(product)} /> : <StatBox label="Available to sell" value={formatNumber(avail)} tone={status === "In Stock" ? undefined : status === "Low Stock" ? color.statusAmber : color.statusRed} />}
              <StatBox label="Gross margin" value={`${margin}%`} />
            </div>
            <p style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.65, margin: "0 0 16px" }}>{product.description || "No description yet."}</p>
            <DetailRows
              rows={[
                ["Stock status", status],
                ["On hand (all locations)", mto ? "Not held — built to order" : `${formatNumber(onHand(levels, product.id))} units`],
                ["Finishes", <Swatches key="sw" finishes={product.finishes} size={16} />],
                ...(product.discontinuedOn ? ([["Discontinued on", formatDate(product.discontinuedOn)]] as [string, string][]) : []),
              ]}
            />
          </div>
        )}

        {tab === "specs" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
              <StatBox label="Dimensions" value={product.dimensions.replace(" cm", "")} />
              <StatBox label="Weight" value={`${product.weightKg} kg`} />
              <StatBox label="Assembly" value={product.assemblyRequired ? "Required" : "None"} />
            </div>
            <DetailRows
              rows={[
                ["Material", product.material],
                ["Finishes", product.finishes.map((f) => f.name).join(", ")],
                ["Dimensions (W × D × H)", product.dimensions],
                ["Assembly", product.assemblyRequired ? "Flat-packed or knock-down; assembly service available at checkout" : "Ships fully assembled"],
                ["Fulfilment", mto ? `Made to order · ${leadTimeText(product)} after confirmation` : "In Stock · ships from warehouse or showroom"],
                ["Collection", product.collection],
              ]}
            />
            <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 10 }}>
              {product.finishes.map((f) => (
                <div key={f.name} style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 12, color: color.gfa800 }}>
                  <Swatches finishes={[f]} size={18} /> {f.name}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "pricing" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
              <StatBox label="Cost price" value={formatCurrency(product.costPrice)} />
              <StatBox label="Retail price" value={formatCurrency(product.retailPrice)} />
              <StatBox label="Gross margin" value={`${margin}%`} />
            </div>
            <div style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 2 }}>Retail vs trade price — 2026</div>
            <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginBottom: 8 }}>Monthly list price in ₱, January to September</div>
            <div style={{ height: 190, marginBottom: 18 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={product.priceHistory} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} vertical={false} />
                  <XAxis dataKey="date" tick={chartTheme.axisTick} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={priceTick} tick={chartTheme.axisTick} axisLine={false} tickLine={false} width={48} domain={["auto", "auto"]} />
                  <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={chartTheme.tooltipContentStyle} />
                  <Line type="monotone" dataKey="retail" name="Retail" stroke={color.gfa800} strokeWidth={2.2} dot={false} activeDot={{ r: 4 }} />
                  <Line type="monotone" dataKey="trade" name="Trade" stroke={color.gfa300} strokeWidth={1.8} strokeDasharray="4 3" dot={false} activeDot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 10 }}>
              Trade tier prices <InfoTooltip text="Interior designers, retail stores and hospitality accounts buy at their tier price. Homeowners pay retail. Gold is the catalogue trade price." />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
              {[...TIERS].reverse().map((t) => (
                <div key={t} style={{ background: color.gfa50, borderRadius: 8, padding: "10px 12px", border: `1px solid ${color.gfa100}`, textAlign: "center" }}>
                  <div style={{ fontFamily: font.serif, fontSize: 16, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(tierPrice(product, t))}</div>
                  <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginTop: 2 }}>{t} · {TIER_DISCOUNT_LABEL[t]}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "supplier" && (supplier ? (
          <DetailRows
            rows={[
              ["Supplier", supplier.name],
              ["Location", supplier.location],
              ["Contact", `${supplier.contact} · ${supplier.contactRole}`],
              ["Email", supplier.email],
              ["Stocked re-order lead time", supplierLeadText(supplier)],
              ["Builds made-to-order", supplier.madeToOrder ? "Yes" : "No"],
              ["Damage rate at goods-in", `${supplier.damageRate}%`],
              ["Payment terms", supplier.paymentTerms],
              ["Unit cost", formatCurrency(product.costPrice)],
            ]}
          />
        ) : (
          <EmptyNote>No supplier assigned.</EmptyNote>
        ))}
      </div>
    </Drawer>
  );
}

// ─── Main view ───────────────────────────────────────────────────────────

export default function Products({ userName, userEmail }: { userName: string; userEmail: string }) {
  const { products, levels, orders } = useStore();
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<Category | "">("");
  const [filterCol, setFilterCol] = useState<Collection | "">("");
  const [filterFul, setFilterFul] = useState<Fulfilment | "">("");
  const [filterStatus, setFilterStatus] = useState<ProductStatus | "">("");
  const [gridSort, setGridSort] = useState<SortChoice>("name");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [detailId, setDetailId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [showImport, setShowImport] = useState(false);
  const toast = useToast();

  const availOf = (p: Product) => availableQty(levels, orders, p.id);
  const isLow = (p: Product) => p.status === "Active" && p.fulfilment === "In Stock" && availOf(p) < p.reorderLevel;

  const displayed = useMemo(() => {
    const q = search.toLowerCase();
    const list = products.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.sku.toLowerCase().includes(q) && !p.material.toLowerCase().includes(q)) return false;
      if (filterCat && p.category !== filterCat) return false;
      if (filterCol && p.collection !== filterCol) return false;
      if (filterFul && p.fulfilment !== filterFul) return false;
      if (filterStatus && p.status !== filterStatus) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (gridSort === "name") return a.name.localeCompare(b.name);
      if (gridSort === "retailPrice") return b.retailPrice - a.retailPrice;
      const av = a.fulfilment === "Made-to-Order" ? Infinity : availableQty(levels, orders, a.id);
      const bv = b.fulfilment === "Made-to-Order" ? Infinity : availableQty(levels, orders, b.id);
      return av - bv;
    });
  }, [products, levels, orders, search, filterCat, filterCol, filterFul, filterStatus, gridSort]);

  const detailProduct = detailId !== null ? products.find((p) => p.id === detailId) ?? null : null;

  function toggleSelect(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleSave(form: FormData) {
    const mto = form.fulfilment === "Made-to-Order";
    const cost = num(form.costPrice);
    const retail = num(form.retailPrice);
    const trade = Number.isFinite(form.tradePrice) && form.tradePrice > 0 ? form.tradePrice : Math.round((retail * 0.75) / 100) * 100;
    const base = editing && editing !== "new" ? editing : undefined;
    const product: Product = {
      id: base?.id ?? 0, name: form.name.trim(), sku: form.sku.trim().toUpperCase(), category: form.category, collection: form.collection, status: form.status,
      description: form.description, material: form.material.trim(), finishes: parseFinishes(form.finishes), dimensions: form.dimensions.trim(), weightKg: num(form.weightKg),
      assemblyRequired: form.assemblyRequired, fulfilment: form.fulfilment, leadTimeWeeks: mto ? [form.leadMin, form.leadMax] : null,
      costPrice: cost, retailPrice: retail, tradePrice: trade, reorderLevel: mto ? 0 : num(form.reorderLevel), supplierId: form.supplierId,
      discontinuedOn: form.status === "Discontinued" ? base?.discontinuedOn ?? daysFromToday(0) : undefined,
      priceHistory: base?.priceHistory ?? [{ date: "Sep", cost, retail, trade }], hue: base?.hue ?? color.gfa50, image: form.image || undefined, imageId: base?.imageId,
    };
    if (form.imageFile) {
      const upload = new globalThis.FormData();
      upload.set("file", form.imageFile);
      upload.set("alt", form.name.trim());
      const uploaded = await uploadProductImageAction(upload, userEmail);
      if (!uploaded.ok) {
        toast(uploaded.message, "red");
        return;
      }
      product.image = uploaded.data.url;
      product.imageId = uploaded.data.id;
    }
    const result = await saveProductAction(product, userEmail);
    if (!result.ok) {
      toast(result.message, "red");
      return;
    }
    actions.saveProduct(result.data, userName);
    toast(base ? "✓ Changes saved" : form.status === "Draft" ? "✓ Draft saved" : "✓ Product created");
    setEditing(null);
  }

  async function handleImport(rows: ImportRow[]) {
    const drafts: Omit<Product, "id">[] = rows.map((r) => ({
      name: r.name, sku: r.sku.toUpperCase(), category: r.category, collection: COLLECTIONS[0], status: "Draft" as const, description: "", material: r.material, finishes: [],
      dimensions: "To be confirmed", weightKg: 0, assemblyRequired: false, fulfilment: r.fulfilment, leadTimeWeeks: r.fulfilment === "Made-to-Order" ? ([6, 8] as [number, number]) : null,
      costPrice: r.costPrice, retailPrice: r.retailPrice, tradePrice: Math.round((r.retailPrice * 0.75) / 100) * 100, reorderLevel: 0, supplierId: SUPPLIERS[0].id,
      priceHistory: [{ date: "Sep", cost: r.costPrice, retail: r.retailPrice, trade: Math.round((r.retailPrice * 0.75) / 100) * 100 }], hue: color.gfa50,
    }));
    for (const draft of drafts) {
      const result = await saveProductAction({ ...draft, id: 0 }, userEmail);
      if (!result.ok) {
        toast(result.message, "red");
        return;
      }
      actions.saveProduct(result.data, userName);
    }
    toast(`✓ Imported ${rows.length} product${rows.length > 1 ? "s" : ""} as drafts`);
    setShowImport(false);
  }

  async function bulkSetStatus(status: ProductStatus) {
    const count = selected.size;
    const result = await setProductStatusAction([...selected], status, userEmail);
    if (!result.ok) {
      toast(result.message, "red");
      return;
    }
    actions.setProductStatus(selected, status, userName);
    setSelected(new Set());
    toast(`✓ ${count} product${count > 1 ? "s" : ""} set to ${status}`);
  }

  async function deleteProduct(product: Product) {
    if (!window.confirm(`Delete ${product.name}? This cannot be undone.`)) return;
    const result = await deleteProductAction(product.id, userEmail);
    if (!result.ok) {
      toast(result.message, "red");
      return;
    }
    actions.deleteProduct(product.id, userName);
    setDetailId(null);
    toast("Product deleted");
  }

  const listColumns: Column<Product>[] = [
    {
      key: "name", label: "Product", sortable: true, sortValue: (p) => p.name.toLowerCase(),
      render: (p) => (
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 8, overflow: "hidden", flexShrink: 0, border: `1px solid ${color.gfa100}` }}>
            <ProductImage product={p} height={44} width={44} />
          </div>
          <div>
            <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{p.name}</div>
            <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{p.sku} · {p.dimensions}</div>
          </div>
        </div>
      ),
    },
    { key: "category", label: "Category", sortable: true, sortValue: (p) => p.category, render: (p) => <Tag label={p.category} /> },
    { key: "material", label: "Material", render: (p) => <span style={{ fontSize: 12.5 }}>{p.material}</span> },
    { key: "fulfilment", label: "Fulfilment", sortable: true, sortValue: (p) => p.fulfilment, render: (p) => (p.fulfilment === "Made-to-Order" ? `Made to order · ${leadTimeText(p)}` : "In Stock") },
    { key: "retail", label: "Retail Price", sortable: true, sortValue: (p) => p.retailPrice, render: (p) => <span style={{ fontFamily: font.serif, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(p.retailPrice)}</span> },
    { key: "trade", label: "Trade", render: (p) => <span style={{ color: color.gfa300 }}>{formatCurrency(p.tradePrice)}</span> },
    {
      key: "stock", label: "Stock", sortable: true, sortValue: (p) => (p.fulfilment === "Made-to-Order" ? -1 : availOf(p)),
      render: (p) =>
        p.fulfilment === "Made-to-Order" ? (
          <span style={{ color: color.gfa300 }}>Built to order</span>
        ) : (
          <span style={{ color: isLow(p) ? color.statusRed : color.ink, fontWeight: isLow(p) ? 600 : 400 }}>{formatNumber(availOf(p))} <span style={{ fontSize: 11, color: color.gfa300, fontWeight: 400 }}>units</span></span>
        ),
    },
    { key: "status", label: "Status", sortable: true, sortValue: (p) => p.status, render: (p) => <Badge label={p.status} tone={statusTone(p.status)} /> },
  ];

  const anyFilter = filterCat || filterCol || filterFul || filterStatus;

  return (
    <div>
      <PageHeader
        title="Products"
        description={`${displayed.length} product${displayed.length !== 1 ? "s" : ""} · ${products.filter((p) => p.status === "Active").length} active, ${products.filter((p) => p.status === "Discontinued").length} discontinued, ${products.filter((p) => p.status === "Draft").length} draft · ${products.filter((p) => p.fulfilment === "Made-to-Order" && p.status === "Active").length} made to order`}
        action={
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <Button variant="secondary" size="small" onClick={() => setShowImport(true)}>Import CSV</Button>
            <ExportButton label="Export CSV" what="product catalog" />
            <Button icon={<IconPlus size={13} />} onClick={() => setEditing("new")}>Add Product</Button>
          </div>
        }
      />

      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU or material…" />
          <Select value={filterCat} onChange={(v) => setFilterCat(v as Category | "")} options={[{ value: "", label: "All Categories" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
          <Select value={filterCol} onChange={(v) => setFilterCol(v as Collection | "")} options={[{ value: "", label: "All Collections" }, ...COLLECTIONS.map((c) => ({ value: c, label: c }))]} />
          <Select value={filterFul} onChange={(v) => setFilterFul(v as Fulfilment | "")} options={[{ value: "", label: "All Fulfilment" }, ...FULFILMENTS.map((f) => ({ value: f, label: f }))]} />
          <Select value={filterStatus} onChange={(v) => setFilterStatus(v as ProductStatus | "")} options={[{ value: "", label: "All Statuses" }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
          {viewMode === "grid" && (
            <Select value={gridSort} onChange={(v) => setGridSort(v as SortChoice)} options={[{ value: "name", label: "Sort: Name A–Z" }, { value: "retailPrice", label: "Sort: Price, high to low" }, { value: "stock", label: "Sort: Stock, low to high" }]} />
          )}
          <div style={{ marginLeft: "auto" }}>
            <SegmentedControl value={viewMode} onChange={setViewMode} options={[{ value: "grid", label: "Grid" }, { value: "list", label: "List" }]} />
          </div>
        </FilterBar>
        {anyFilter && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: -6, marginBottom: 16 }}>
            {filterCat && <FilterChip label={filterCat} onRemove={() => setFilterCat("")} />}
            {filterCol && <FilterChip label={filterCol} onRemove={() => setFilterCol("")} />}
            {filterFul && <FilterChip label={filterFul} onRemove={() => setFilterFul("")} />}
            {filterStatus && <FilterChip label={filterStatus} onRemove={() => setFilterStatus("")} />}
          </div>
        )}

        {viewMode === "list" ? (
          <Table
            columns={listColumns}
            rows={displayed}
            selectable
            selectedIds={selected}
            onSelectionChange={setSelected}
            onRowClick={(p) => setDetailId(p.id)}
            pageSize={8}
            emptyMessage="No products match your filters."
            bulkActions={
              <>
                <Button variant="secondary" size="small" onClick={() => toast(`✓ Exported ${selected.size} product${selected.size > 1 ? "s" : ""}`)}>Export selected</Button>
                <Button variant="secondary" size="small" onClick={() => bulkSetStatus("Active")}>Set active</Button>
                <Button variant="secondary" size="small" onClick={() => bulkSetStatus("Discontinued")}>Discontinue</Button>
                <Button variant="destructive" size="small" onClick={() => setSelected(new Set())}>Clear</Button>
              </>
            }
          />
        ) : (
          <>
            {selected.size > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "8px 14px", background: color.gfa50, borderRadius: radius.control, marginBottom: 14 }}>
                <span style={{ fontFamily: font.sans, fontSize: 12.5, fontWeight: 600, color: color.gfa800 }}>{selected.size} selected</span>
                <Button variant="secondary" size="small" onClick={() => toast(`✓ Exported ${selected.size} product${selected.size > 1 ? "s" : ""}`)}>Export selected</Button>
                <Button variant="secondary" size="small" onClick={() => bulkSetStatus("Active")}>Set active</Button>
                <Button variant="secondary" size="small" onClick={() => bulkSetStatus("Discontinued")}>Discontinue</Button>
                <Button variant="destructive" size="small" onClick={() => setSelected(new Set())}>Clear</Button>
              </div>
            )}
            {displayed.length === 0 ? (
              <EmptyState icon={<IconInventory size={28} />} message="No products match your filters." />
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 16 }}>
                {displayed.map((p) => (
                  <GridCard key={p.id} product={p} avail={availOf(p)} low={isLow(p)} selected={selected.has(p.id)} onSelect={() => toggleSelect(p.id)} onClick={() => setDetailId(p.id)} />
                ))}
              </div>
            )}
          </>
        )}
      </Card>

      {detailProduct && !editing && <ProductDetailDrawer product={detailProduct} onClose={() => setDetailId(null)} onEdit={() => setEditing(detailProduct)} onDelete={() => deleteProduct(detailProduct)} />}
      {editing && <ProductFormModal product={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSave={handleSave} />}
      {showImport && <ImportModal onClose={() => setShowImport(false)} onImport={handleImport} />}
    </div>
  );
}
