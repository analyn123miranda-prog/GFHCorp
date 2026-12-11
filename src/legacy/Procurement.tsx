// Furniture & Decor Supplier & Procurement — same directory / purchase-order /
// reorder pattern as the other divisions. F&D-specific: suppliers are workshops
// judged on goods-in damage and on-time delivery, carry timber-legality and
// standards documents, and quote lead times in weeks. A purchase order raised
// for a made-to-order sale is a *production order*: it is linked to the sales
// order and, when received, hands the finished pieces to that order (they never
// enter general stock). Stock POs are received into a chosen warehouse or
// showroom, with any damaged units written off on arrival.
import { useMemo, useState } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { color, font, radius, shadow, chartTheme } from "./design-system/tokens";
import { formatCurrency, formatNumber, formatDate } from "./design-system/format";
import { Card, PageHeader, Badge, Button, Tabs, Tag, Stars, StatusPipeline, SegmentedControl, EmptyState, ExportButton } from "./design-system/primitives";
import { Table, type Column, SearchInput, FilterBar } from "./design-system/table";
import { Modal, Drawer } from "./design-system/overlay";
import { Select, NumberInput, DateInput, Textarea, TextInput, Checkbox, Label } from "./design-system/inputs";
import { IconPlus, IconTrash, IconSupplier, IconReports, IconMail, IconPhone, IconWarning, IconCheck, IconAssembly } from "./design-system/icons";
import { Avatar } from "./design-system/account";
import { useToast } from "./design-system/toast";
import { PO_STEPS, SUPPLIER_STATUSES, poStatusTone, supplierStatusTone } from "./design-system/status";
import { SUPPLIERS, SUPPLIER_CERTIFICATIONS, supplierLeadText, type Supplier, type PurchaseOrder, type POLineItem, type POStatus, type SupplierStatus } from "./data/procurement";
import { LOCATIONS, binFor } from "./data/inventory";
import { daysFromToday, daysUntil } from "./data/dates";
import { useStore, actions } from "./data/store";
import { reorderSuggestions } from "./data/selectors";
import { StatBox, InfoRows, SectionTitle, FieldError } from "./ui";

const poTotal = (po: PurchaseOrder) => po.items.reduce((s, l) => s + l.qty * l.unitCost, 0);
const poUnits = (po: PurchaseOrder) => po.items.reduce((s, l) => s + l.qty, 0);
const num = (n: number) => (Number.isFinite(n) ? n : 0);
const isOverdue = (po: PurchaseOrder) => (po.status === "Sent" || po.status === "Confirmed") && daysUntil(po.expectedDelivery) < 0;

function ordersForSupplier(supplier: Supplier, pos: PurchaseOrder[]) {
  const live = pos.filter((p) => p.supplierId === supplier.id).map((p) => ({ po: p.poNumber, date: p.createdDate, items: p.items.length, value: poTotal(p), status: p.status }));
  const older = supplier.orderHistory.filter((h) => !live.some((l) => l.po === h.po));
  return [...live, ...older].sort((a, b) => (a.date < b.date ? 1 : -1));
}

function damageTone(rate: number): string {
  return rate > 2.5 ? color.statusRed : rate > 1.5 ? color.statusAmber : color.statusGreen;
}

// ─── Supplier card ──────────────────────────────────────────────────────

function SupplierCard({ supplier, onClick }: { supplier: Supplier; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  const review = supplier.status === "Under Review";
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ background: color.white, borderRadius: radius.card, border: `1.5px solid ${hover ? color.gfa300 : review ? "#FDE68A" : color.gfa100}`, boxShadow: shadow.rest, cursor: "pointer", padding: "18px 20px", transition: "border-color 150ms ease" }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: color.gfa50, display: "flex", alignItems: "center", justifyContent: "center", color: color.gfa500 }}>
          <IconSupplier size={20} />
        </div>
        <Badge label={supplier.status} tone={supplierStatusTone(supplier.status)} />
      </div>
      <h3 style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 600, color: color.gfa800, margin: "0 0 4px" }}>{supplier.name}</h3>
      <p style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, margin: "0 0 8px" }}>{supplier.categories.join(" · ")} · {supplier.location}</p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>
        {supplier.materials.slice(0, 3).map((m) => <Tag key={m} label={m} />)}
        {supplier.madeToOrder && <Tag label="Made-to-order" />}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
        {[
          { label: "MOQ", value: `${supplier.moq} units` },
          { label: "Lead time", value: supplierLeadText(supplier) },
          { label: "Damage rate", value: `${supplier.damageRate}%` },
          { label: "Payment", value: supplier.paymentTerms.length > 16 ? "Deposit + balance" : supplier.paymentTerms },
        ].map((k) => (
          <div key={k.label} style={{ background: color.gfa50, borderRadius: 6, padding: "7px 10px" }}>
            <div style={{ fontFamily: font.sans, fontSize: 10.5, color: color.gfa300 }}>{k.label}</div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5, fontWeight: 500, color: color.gfa800 }}>{k.value}</div>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Stars rating={supplier.qualityRating} />
        <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{supplier.contact}</span>
      </div>
    </div>
  );
}

// ─── Supplier detail (4 tabs: Overview / Performance / Orders / Documents) ─

type SupplierTab = "overview" | "performance" | "orders" | "documents";

function SupplierDrawer({ supplier, purchaseOrders, onClose, onCreatePO }: { supplier: Supplier; purchaseOrders: PurchaseOrder[]; onClose: () => void; onCreatePO: (s: Supplier) => void }) {
  const [tab, setTab] = useState<SupplierTab>("overview");
  const toast = useToast();
  const orders = ordersForSupplier(supplier, purchaseOrders);
  const avgOnTime = supplier.performance.reduce((s, p) => s + p.onTime, 0) / supplier.performance.length;
  const avgDamage = supplier.performance.reduce((s, p) => s + p.damage, 0) / supplier.performance.length;
  const certs = SUPPLIER_CERTIFICATIONS[supplier.id] ?? [];

  return (
    <Drawer title={supplier.name} subtitle={`${supplier.categories.join(", ")} · ${supplier.location}`} onClose={onClose} width={520}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Badge label={supplier.status} tone={supplierStatusTone(supplier.status)} />
          <Stars rating={supplier.qualityRating} />
        </div>
        <Button size="small" icon={<IconPlus size={13} />} onClick={() => onCreatePO(supplier)}>Create PO</Button>
      </div>

      <Tabs tabs={[{ id: "overview", label: "Overview" }, { id: "performance", label: "Performance" }, { id: "orders", label: "Orders", count: orders.length }, { id: "documents", label: "Documents" }]} active={tab} onChange={setTab} />

      <div style={{ marginTop: 18 }}>
        {tab === "overview" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
              <StatBox label="MOQ" value={`${supplier.moq} units`} />
              <StatBox label="Lead time" value={supplierLeadText(supplier)} />
              <StatBox label="Damage rate" value={`${supplier.damageRate}%`} />
            </div>
            <div style={{ background: color.gfa50, borderRadius: 10, padding: "14px 16px", border: `1px solid ${color.gfa100}` }}>
              <div style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, letterSpacing: 0.6, textTransform: "uppercase", color: color.gfa800, marginBottom: 10 }}>Contact</div>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
                <Avatar initials={supplier.contact.split(" ").map((n) => n[0]).join("")} size={36} />
                <div>
                  <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{supplier.contact}</div>
                  <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>{supplier.contactRole}</div>
                </div>
              </div>
              <InfoRows
                rows={[
                  ["Email", <span key="e" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><IconMail size={13} />{supplier.email}</span>],
                  ["Phone", <span key="p" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><IconPhone size={13} />{supplier.phone}</span>],
                  ["Materials", supplier.materials.join(", ")],
                  ["Builds made-to-order", supplier.madeToOrder ? "Yes — production orders accepted" : "No — stocked pieces only"],
                  ["Payment terms", supplier.paymentTerms],
                  ["Contract currency", supplier.currency],
                  ["Contract expiry", formatDate(supplier.contractExpiry)],
                  ["GFA account manager", supplier.accountManager],
                ]}
              />
            </div>
          </div>
        )}

        {tab === "performance" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 18 }}>
              <StatBox label="Avg on-time delivery" value={`${avgOnTime.toFixed(1)}%`} />
              <StatBox label="Avg goods-in damage rate" value={`${avgDamage.toFixed(1)}%`} />
            </div>
            <SectionTitle hint="On-time % = purchase orders received by the promised date ÷ purchase orders due that month.">On-time delivery % — Apr to Sep 2026</SectionTitle>
            <div style={{ height: 180, marginBottom: 22 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={supplier.performance} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={chartTheme.axisTick} axisLine={false} tickLine={false} />
                  <YAxis domain={[70, 100]} tick={chartTheme.axisTick} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip formatter={(v: unknown) => `${v}%`} contentStyle={chartTheme.tooltipContentStyle} />
                  <Bar dataKey="onTime" name="On-time" fill={color.gfa500} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <SectionTitle hint="Damage rate = units damaged or rejected at goods-in (chips, cracks, warping, colour mismatch) ÷ units received that month. Lower is better.">Quality: goods-in damage rate % — Apr to Sep 2026</SectionTitle>
            <div style={{ height: 160 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={supplier.performance} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} vertical={false} />
                  <XAxis dataKey="month" tick={chartTheme.axisTick} axisLine={false} tickLine={false} />
                  <YAxis tick={chartTheme.axisTick} axisLine={false} tickLine={false} tickFormatter={(v: number) => `${v}%`} />
                  <Tooltip formatter={(v: unknown) => `${v}%`} contentStyle={chartTheme.tooltipContentStyle} />
                  <Line type="monotone" dataKey="damage" name="Damage rate" stroke={color.gfa800} strokeWidth={2.2} dot={{ r: 3, fill: color.gfa800, strokeWidth: 0 }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300, marginBottom: 12 }}>{orders.length} purchase orders on record</div>
            {orders.map((o) => (
              <div key={o.po} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 14px", marginBottom: 8, background: color.gfa50, border: `1px solid ${color.gfa100}`, borderRadius: 8 }}>
                <div>
                  <div style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{o.po}</div>
                  <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>{formatDate(o.date)} · {o.items} line item{o.items > 1 ? "s" : ""}</div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(o.value)}</span>
                  <Badge label={o.status} tone={poStatusTone(o.status)} />
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "documents" && (
          <div>
            <SectionTitle hint="Timber-legality, standards and trade documents the workshop must keep valid to supply GFA.">Legality &amp; standards</SectionTitle>
            {certs.length === 0 ? (
              <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300, marginBottom: 18 }}>No documents on file.</div>
            ) : (
              <div style={{ marginBottom: 20 }}>
                {certs.map((c) => {
                  const d = daysUntil(c.validUntil);
                  const expired = d < 0;
                  const soon = !expired && d <= 90;
                  return (
                    <div key={c.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 14px", marginBottom: 6, border: `1px solid ${color.gfa100}`, borderRadius: 8 }}>
                      <div>
                        <div style={{ fontFamily: font.sans, fontSize: 12.5, fontWeight: 600, color: color.gfa800 }}>{c.name}</div>
                        <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{c.issuer} · valid until {formatDate(c.validUntil)}</div>
                      </div>
                      <Badge label={expired ? "Expired" : soon ? "Expiring soon" : "Valid"} tone={expired ? "red" : soon ? "amber" : "green"} />
                    </div>
                  );
                })}
              </div>
            )}
            <SectionTitle>Contract documents</SectionTitle>
            {supplier.contracts.map((c) => (
              <div key={c.name} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 12px", marginBottom: 6, background: color.gfa50, border: `1px solid ${color.gfa100}`, borderRadius: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ color: color.gfa500, display: "flex" }}><IconReports size={16} /></span>
                  <div>
                    <div style={{ fontFamily: font.sans, fontSize: 12.5, fontWeight: 500, color: color.gfa800 }}>{c.name}</div>
                    <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{formatDate(c.date)} · {c.size}</div>
                  </div>
                </div>
                <Button variant="secondary" size="small" onClick={() => toast(`✓ Downloading ${c.name}`)}>Download</Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </Drawer>
  );
}

// ─── PO detail drawer ───────────────────────────────────────────────────

function PODrawer({ po, onClose, onAdvance, onReceive }: { po: PurchaseOrder; onClose: () => void; onAdvance: (po: PurchaseOrder, status: POStatus) => void; onReceive: (po: PurchaseOrder) => void }) {
  const next = PO_STEPS[PO_STEPS.indexOf(po.status) + 1];
  const late = isOverdue(po);
  return (
    <Drawer title={po.poNumber} subtitle={`${po.supplierName} · created ${formatDate(po.createdDate)} by ${po.createdBy}`} onClose={onClose} width={480}>
      <div style={{ marginBottom: 20 }}>
        <StatusPipeline steps={PO_STEPS} current={po.status} />
      </div>
      {po.orderRef && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, background: color.gfa50, border: `1px solid ${color.gfa100}`, borderRadius: 8, padding: "10px 14px", marginBottom: 16 }}>
          <span style={{ color: color.gfa500, display: "flex" }}><IconAssembly size={18} /></span>
          <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, lineHeight: 1.5 }}>
            <strong>Production order</strong> for sales order {po.orderRef}. Receiving it hands the finished pieces to that customer order; they are not added to stock.
          </div>
        </div>
      )}
      {late && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: color.statusRedBg, border: "1px solid #FECACA", borderRadius: 8, padding: "10px 14px", marginBottom: 16, fontFamily: font.sans, fontSize: 12.5, color: "#991B1B" }}>
          <IconWarning size={16} /> Expected {-daysUntil(po.expectedDelivery)} day{-daysUntil(po.expectedDelivery) > 1 ? "s" : ""} ago and not yet received. Contact {po.supplierName}.
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
        <StatBox label="Total value" value={formatCurrency(poTotal(po))} />
        <StatBox label={po.orderRef ? "Promised date" : "Expected delivery"} value={po.expectedDelivery ? formatDate(po.expectedDelivery) : "Not set"} tone={late ? color.statusRed : undefined} />
        <StatBox label="Units" value={formatNumber(poUnits(po))} />
      </div>

      <SectionTitle>Line items</SectionTitle>
      <div style={{ border: `1px solid ${color.gfa100}`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", background: color.gfa50, padding: "8px 14px", borderBottom: `1px solid ${color.gfa100}` }}>
          {["Product", "Qty", "Unit cost", "Subtotal"].map((h) => (
            <div key={h} style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, color: color.gfa300, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</div>
          ))}
        </div>
        {po.items.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", padding: "10px 14px", borderBottom: i < po.items.length - 1 ? `1px solid ${color.gfa50}` : "none", alignItems: "center" }}>
            <div>
              <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, fontWeight: 500 }}>{l.productName}</div>
              <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{l.sku}</div>
            </div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.ink }}>{formatNumber(l.qty)}</div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.ink }}>{formatCurrency(l.unitCost)}</div>
            <div style={{ fontFamily: font.serif, fontSize: 14, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(l.qty * l.unitCost)}</div>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 14px", background: color.gfa50, borderTop: `1px solid ${color.gfa100}` }}>
          <span style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(poTotal(po))}</span>
        </div>
      </div>

      {po.notes && (
        <div style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", border: `1px solid ${color.gfa100}`, marginBottom: 16 }}>
          <div style={{ fontFamily: font.sans, fontSize: 11.5, fontWeight: 600, color: color.gfa800, marginBottom: 4 }}>Notes</div>
          <div style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.6 }}>{po.notes}</div>
        </div>
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 14, borderTop: `1px solid ${color.gfa100}` }}>
        <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>Status: {po.status}</span>
        {next ? (
          <Button icon={<IconCheck size={13} />} onClick={() => (next === "Received" ? onReceive(po) : onAdvance(po, next))}>
            {next === "Received" ? (po.orderRef ? "Receive finished pieces" : "Receive goods…") : `Mark as ${next}`}
          </Button>
        ) : (
          <span style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa300 }}>Order complete</span>
        )}
      </div>
    </Drawer>
  );
}

// ─── Goods-in modal: receiving a stock PO books each line into a location ─

type GoodsLine = { productId: number; qty: number; damaged: number; locationId: string; bin: string };

function GoodsInModal({ po, userName, onClose, onDone }: { po: PurchaseOrder; userName: string; onClose: () => void; onDone: (po: PurchaseOrder, units: number, damaged: number) => void }) {
  const { products } = useStore();
  const [lines, setLines] = useState<GoodsLine[]>(() =>
    po.items.map((l) => {
      const p = products.find((x) => x.id === l.productId);
      const loc = LOCATIONS[0];
      return { productId: l.productId, qty: l.qty, damaged: 0, locationId: loc.id, bin: p ? binFor(p, loc.id) : "" };
    })
  );
  const [showErrors, setShowErrors] = useState(false);

  function setLine(i: number, patch: Partial<GoodsLine>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  const lineError = (l: GoodsLine) => (!Number.isFinite(l.qty) || l.qty <= 0 ? "Quantity must be above 0" : !Number.isFinite(l.damaged) || l.damaged < 0 || l.damaged > l.qty ? "Damaged units must be between 0 and the quantity received" : "");
  const invalid = lines.some((l) => lineError(l));

  function confirm() {
    setShowErrors(true);
    if (invalid) return;
    actions.receivePO({ poId: po.id, lines: lines.map((l) => ({ ...l, bin: l.bin.trim().toUpperCase() })), user: userName });
    onDone(po, lines.reduce((s, l) => s + l.qty - l.damaged, 0), lines.reduce((s, l) => s + l.damaged, 0));
  }

  return (
    <Modal
      title={`Receive goods · ${po.poNumber}`}
      onClose={onClose}
      width={660}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={<IconCheck size={13} />} onClick={confirm}>Confirm &amp; book into stock</Button></>}
    >
      <p style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, lineHeight: 1.6, margin: "0 0 14px" }}>
        Unpack and check each line. Good units are booked into the chosen warehouse or showroom; <strong style={{ color: color.gfa800 }}>damaged units are written off on arrival</strong> and held for a supplier claim.
      </p>
      {po.items.map((item, i) => {
        const l = lines[i];
        const err = showErrors ? lineError(l) : "";
        return (
          <div key={item.productId} style={{ border: `1px solid ${err ? color.statusRed : color.gfa100}`, borderRadius: 10, padding: "12px 14px", marginBottom: 10, background: color.gfa50 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8, marginBottom: 10 }}>
              <span style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{item.productName}</span>
              <span style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>Ordered {formatNumber(item.qty)} · {item.sku}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "0.8fr 0.8fr 1.6fr 1.1fr", gap: 10 }}>
              <div><Label htmlFor={`gi-qty-${i}`}>Qty received</Label><NumberInput id={`gi-qty-${i}`} value={l.qty} onChange={(v) => setLine(i, { qty: v })} min={1} /></div>
              <div><Label htmlFor={`gi-dmg-${i}`}>Damaged</Label><NumberInput id={`gi-dmg-${i}`} value={l.damaged} onChange={(v) => setLine(i, { damaged: v })} min={0} /></div>
              <div>
                <Label htmlFor={`gi-loc-${i}`}>Book into</Label>
                <Select
                  id={`gi-loc-${i}`}
                  value={l.locationId}
                  onChange={(v) => { const p = products.find((x) => x.id === item.productId); setLine(i, { locationId: v, bin: p ? binFor(p, v) : l.bin }); }}
                  options={LOCATIONS.map((x) => ({ value: x.id, label: `${x.name} (${x.kind})` }))}
                />
              </div>
              <div><Label htmlFor={`gi-bin-${i}`}>Bin</Label><TextInput id={`gi-bin-${i}`} value={l.bin} onChange={(v) => setLine(i, { bin: v })} /></div>
            </div>
            {err && <FieldError>{err}</FieldError>}
          </div>
        );
      })}
    </Modal>
  );
}

// ─── Create PO modal ────────────────────────────────────────────────────

type Line = { productId: number; qty: number; unitCost: number };

function CreatePOModal({ initialSupplier, initialLines, userName, onClose, onSave }: { initialSupplier?: Supplier; initialLines?: Line[]; userName: string; onClose: () => void; onSave: (po: PurchaseOrder) => void }) {
  const { products } = useStore();
  const [supplierId, setSupplierId] = useState<number>(initialSupplier?.id ?? SUPPLIERS[0].id);
  const [lines, setLines] = useState<Line[]>(initialLines?.length ? initialLines : [{ productId: 0, qty: 1, unitCost: 0 }]);
  const supplier = SUPPLIERS.find((s) => s.id === supplierId) ?? SUPPLIERS[0];
  const [deliveryDate, setDeliveryDate] = useState(daysFromToday(supplier.leadWeeks[1] * 7));
  const [notes, setNotes] = useState("");
  const [sendNow, setSendNow] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  // Stocked re-orders only: made-to-order pieces are produced from a customer order, not re-ordered here.
  const options = products.filter((p) => p.status === "Active" && p.fulfilment === "In Stock" && p.supplierId === supplierId);
  const validLines = lines.filter((l) => l.productId > 0 && num(l.qty) > 0);
  const total = validLines.reduce((s, l) => s + num(l.qty) * num(l.unitCost), 0);
  const units = validLines.reduce((s, l) => s + num(l.qty), 0);
  const belowMoq = validLines.length > 0 && units < supplier.moq;
  const errors = { lines: validLines.length === 0 ? "Add at least one product with a quantity" : "", date: deliveryDate ? "" : "Choose an expected delivery date" };

  function setLine(i: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }
  function pickProduct(i: number, productId: number) {
    const p = options.find((x) => x.id === productId);
    setLine(i, p ? { productId: p.id, unitCost: p.costPrice } : { productId: 0, unitCost: 0 });
  }
  function changeSupplier(id: number) {
    const s = SUPPLIERS.find((x) => x.id === id) ?? SUPPLIERS[0];
    setSupplierId(id);
    setLines([{ productId: 0, qty: 1, unitCost: 0 }]);
    setDeliveryDate(daysFromToday(s.leadWeeks[1] * 7));
  }

  function save() {
    setShowErrors(true);
    if (errors.lines || errors.date) return;
    const items: POLineItem[] = validLines.map((l) => {
      const p = products.find((x) => x.id === l.productId)!;
      return { productId: p.id, productName: p.name, sku: p.sku, qty: num(l.qty), unitCost: num(l.unitCost) };
    });
    onSave(actions.createPO({ supplierId: supplier.id, supplierName: supplier.name, items, status: sendNow ? "Sent" : "Draft", expectedDelivery: deliveryDate, createdDate: daysFromToday(0), notes: notes.trim(), createdBy: userName }));
  }

  return (
    <Modal
      title="Create Purchase Order"
      onClose={onClose}
      width={640}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={<IconCheck size={13} />} onClick={save}>{sendNow ? "Send PO" : "Save as Draft"}</Button></>}
    >
      <div style={{ marginBottom: 18 }}>
        <Label htmlFor="po-supplier">Supplier</Label>
        <Select id="po-supplier" value={String(supplierId)} onChange={(v) => changeSupplier(Number(v))} options={SUPPLIERS.filter((s) => s.status !== "Inactive").map((s) => ({ value: String(s.id), label: s.name }))} />
        <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, marginTop: 5 }}>Lead time {supplierLeadText(supplier)} · MOQ {supplier.moq} units · {supplier.paymentTerms}</div>
        {supplier.status === "Under Review" && <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.statusAmber, marginTop: 4, fontWeight: 600 }}>This supplier is under review. Check the Documents tab before sending.</div>}
      </div>

      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <Label>Line items</Label>
          <Button variant="secondary" size="small" icon={<IconPlus size={12} />} onClick={() => setLines((ls) => [...ls, { productId: 0, qty: 1, unitCost: 0 }])}>Add line</Button>
        </div>
        <div style={{ border: `1px solid ${color.gfa100}`, borderRadius: 10, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2.2fr) 84px 120px 40px", background: color.gfa50, borderBottom: `1px solid ${color.gfa100}`, padding: "8px 12px", gap: 8 }}>
            {["Product", "Qty", "Unit cost (₱)", ""].map((h) => (
              <div key={h} style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, color: color.gfa300, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</div>
            ))}
          </div>
          {lines.map((l, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0,2.2fr) 84px 120px 40px", gap: 8, padding: "10px 12px", borderBottom: i < lines.length - 1 ? `1px solid ${color.gfa50}` : "none", alignItems: "center" }}>
              <Select value={String(l.productId)} onChange={(v) => pickProduct(i, Number(v))} options={[{ value: "0", label: options.length ? "Select product…" : "No stocked products for this supplier" }, ...options.map((p) => ({ value: String(p.id), label: `${p.name} (${p.sku})` }))]} />
              <NumberInput value={l.qty} onChange={(v) => setLine(i, { qty: v })} min={1} />
              <NumberInput value={l.unitCost} onChange={(v) => setLine(i, { unitCost: v })} min={0} />
              <button onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} disabled={lines.length === 1} aria-label="Remove line" style={{ background: "none", border: "none", cursor: lines.length === 1 ? "not-allowed" : "pointer", color: lines.length === 1 ? color.gfa100 : color.statusRed, display: "flex", justifyContent: "center" }}>
                <IconTrash size={15} />
              </button>
            </div>
          ))}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", background: color.gfa50, borderTop: `1px solid ${color.gfa100}` }}>
            <span style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>{formatNumber(units)} units · {validLines.length} product{validLines.length !== 1 ? "s" : ""}</span>
            <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
              <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>Total</span>
              <span style={{ fontFamily: font.serif, fontSize: 20, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(total)}</span>
            </span>
          </div>
        </div>
        {showErrors && errors.lines && <FieldError>{errors.lines}</FieldError>}
        {belowMoq && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 11.5, color: color.statusAmber, marginTop: 6, fontWeight: 600 }}>
            <IconWarning size={13} /> Below this supplier's minimum order of {supplier.moq} units
          </div>
        )}
      </div>

      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="po-date">Expected delivery date</Label>
        <DateInput id="po-date" value={deliveryDate} onChange={setDeliveryDate} />
        {showErrors && errors.date && <FieldError>{errors.date}</FieldError>}
      </div>
      <div style={{ marginBottom: 16 }}>
        <Label htmlFor="po-notes">Notes</Label>
        <Textarea id="po-notes" value={notes} onChange={setNotes} rows={2} placeholder="Crating, delivery bay, urgency…" />
      </div>
      <div style={{ padding: "12px 14px", background: color.gfa50, borderRadius: 8, border: `1px solid ${color.gfa100}` }}>
        <Checkbox checked={sendNow} onChange={setSendNow} label="Send to supplier immediately (unchecked = saved as Draft)" />
      </div>
    </Modal>
  );
}

// ─── Main module ────────────────────────────────────────────────────────

type SubView = "suppliers" | "pos" | "reorder";
type PoKind = "all" | "stock" | "production";

export default function Procurement({ userName = "Anika Kowalski" }: { userName?: string }) {
  const { products, levels, orders, pos: purchaseOrders } = useStore();
  const [subView, setSubView] = useState<SubView>("suppliers");
  const [suppView, setSuppView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<SupplierStatus | "">("");
  const [selectedSupplierId, setSelectedSupplierId] = useState<number | null>(null);
  const [poSearch, setPOSearch] = useState("");
  const [poFilter, setPOFilter] = useState<POStatus | "all">("all");
  const [poKind, setPoKind] = useState<PoKind>("all");
  const [selectedPOId, setSelectedPOId] = useState<number | null>(null);
  const [creating, setCreating] = useState<{ supplier?: Supplier; lines?: Line[] } | null>(null);
  const [receiving, setReceiving] = useState<PurchaseOrder | null>(null);
  const suggestions = useMemo(() => reorderSuggestions(products, levels, orders, purchaseOrders), [products, levels, orders, purchaseOrders]);
  const toast = useToast();

  const filteredSuppliers = useMemo(() => {
    const q = search.toLowerCase();
    return SUPPLIERS.filter((s) => {
      if (q && !s.name.toLowerCase().includes(q) && !s.contact.toLowerCase().includes(q) && !s.materials.some((m) => m.toLowerCase().includes(q))) return false;
      if (filterStatus && s.status !== filterStatus) return false;
      return true;
    });
  }, [search, filterStatus]);

  const filteredPOs = useMemo(() => {
    const q = poSearch.toLowerCase();
    return purchaseOrders.filter((po) => {
      if (q && !po.poNumber.toLowerCase().includes(q) && !po.supplierName.toLowerCase().includes(q) && !(po.orderRef ?? "").toLowerCase().includes(q)) return false;
      if (poFilter !== "all" && po.status !== poFilter) return false;
      if (poKind === "stock" && po.orderRef) return false;
      if (poKind === "production" && !po.orderRef) return false;
      return true;
    });
  }, [purchaseOrders, poSearch, poFilter, poKind]);

  const selectedSupplier = selectedSupplierId !== null ? SUPPLIERS.find((s) => s.id === selectedSupplierId) ?? null : null;
  const selectedPO = selectedPOId !== null ? purchaseOrders.find((p) => p.id === selectedPOId) ?? null : null;

  function startPO(supplier?: Supplier, lines?: Line[]) {
    setSelectedSupplierId(null);
    setCreating({ supplier, lines });
  }

  function savePO(po: PurchaseOrder) {
    setCreating(null);
    setSubView("pos");
    toast(`✓ ${po.poNumber} ${po.status === "Sent" ? "sent to supplier" : "saved as draft"}`);
  }

  function advance(po: PurchaseOrder, status: POStatus) {
    actions.advancePO(po.id, status, userName);
    toast(`✓ ${po.poNumber} marked as ${status}`);
  }

  function onReceive(po: PurchaseOrder) {
    setSelectedPOId(null);
    if (po.orderRef) {
      actions.receiveProduction(po.id, userName);
      toast(`✓ ${po.poNumber} received — ${po.orderRef} production is complete`);
    } else {
      setReceiving(po);
    }
  }

  const supplierColumns: Column<Supplier>[] = [
    { key: "name", label: "Supplier", sortable: true, sortValue: (s) => s.name.toLowerCase(), render: (s) => (<div><div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{s.name}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{s.location}</div></div>) },
    { key: "cats", label: "Categories", render: (s) => <span style={{ fontSize: 12 }}>{s.categories.join(", ")}</span> },
    { key: "contact", label: "Contact", render: (s) => (<div><div style={{ fontSize: 12.5 }}>{s.contact}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{s.contactRole}</div></div>) },
    { key: "moq", label: "MOQ", sortable: true, sortValue: (s) => s.moq, render: (s) => s.moq },
    { key: "lead", label: "Lead time", sortable: true, sortValue: (s) => s.leadWeeks[1], render: (s) => supplierLeadText(s) },
    { key: "damage", label: "Damage %", sortable: true, sortValue: (s) => s.damageRate, render: (s) => <span style={{ fontWeight: 600, color: damageTone(s.damageRate) }}>{s.damageRate}%</span> },
    { key: "rating", label: "Rating", sortable: true, sortValue: (s) => s.qualityRating, render: (s) => <Stars rating={s.qualityRating} /> },
    { key: "status", label: "Status", sortable: true, sortValue: (s) => s.status, render: (s) => <Badge label={s.status} tone={supplierStatusTone(s.status)} /> },
  ];

  const poColumns: Column<PurchaseOrder>[] = [
    {
      key: "po", label: "PO number", sortable: true, sortValue: (p) => p.poNumber,
      render: (p) => (
        <div>
          <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 600, color: color.gfa800 }}>{p.poNumber}</div>
          <div style={{ fontSize: 11, color: color.gfa300 }}>{p.orderRef ? `Production · ${p.orderRef}` : `Created ${formatDate(p.createdDate)}`}</div>
        </div>
      ),
    },
    { key: "supplier", label: "Supplier", sortable: true, sortValue: (p) => p.supplierName.toLowerCase(), render: (p) => p.supplierName },
    { key: "items", label: "Items", render: (p) => (<div><div style={{ fontSize: 12.5 }}>{p.items.length} product{p.items.length > 1 ? "s" : ""}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{formatNumber(poUnits(p))} units</div></div>) },
    { key: "value", label: "Total value", sortable: true, sortValue: (p) => poTotal(p), render: (p) => <span style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(poTotal(p))}</span> },
    { key: "status", label: "Status", sortable: true, sortValue: (p) => PO_STEPS.indexOf(p.status), render: (p) => <Badge label={p.status} tone={poStatusTone(p.status)} /> },
    {
      key: "delivery", label: "Expected delivery", sortable: true, sortValue: (p) => p.expectedDelivery,
      render: (p) => (p.expectedDelivery ? (<div><div>{formatDate(p.expectedDelivery)}</div>{isOverdue(p) && <div style={{ fontSize: 11, fontWeight: 600, color: color.statusRed }}>{-daysUntil(p.expectedDelivery)} days overdue</div>}</div>) : "—"),
    },
    { key: "by", label: "Created by", render: (p) => <span style={{ color: color.gfa300 }}>{p.createdBy}</span> },
  ];

  const openPOs = purchaseOrders.filter((p) => p.status !== "Closed").length;
  const productionOpen = purchaseOrders.filter((p) => p.orderRef && p.status !== "Closed" && p.status !== "Received").length;

  return (
    <div>
      <PageHeader
        title="Supplier & Procurement"
        description={`${SUPPLIERS.filter((s) => s.status === "Active").length} active suppliers · ${openPOs} open purchase orders · ${productionOpen} made-to-order production job${productionOpen !== 1 ? "s" : ""} with workshops`}
        action={<Button icon={<IconPlus size={13} />} onClick={() => startPO()}>Create PO</Button>}
      />

      <div style={{ marginBottom: 20 }}>
        <Tabs
          tabs={[
            { id: "suppliers", label: "Supplier Directory", count: SUPPLIERS.length },
            { id: "pos", label: "Purchase Orders", count: purchaseOrders.length },
            { id: "reorder", label: "Reorder Suggestions", count: suggestions.length },
          ]}
          active={subView}
          onChange={setSubView}
        />
      </div>

      {subView === "suppliers" && (
        <div>
          <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
            <FilterBar>
              <SearchInput value={search} onChange={setSearch} placeholder="Search suppliers, contacts or materials…" />
              <Select value={filterStatus} onChange={(v) => setFilterStatus(v as SupplierStatus | "")} options={[{ value: "", label: "All Statuses" }, ...SUPPLIER_STATUSES.map((s) => ({ value: s, label: s }))]} />
              <div style={{ marginLeft: "auto" }}>
                <SegmentedControl value={suppView} onChange={setSuppView} options={[{ value: "grid", label: "Grid" }, { value: "table", label: "Table" }]} />
              </div>
            </FilterBar>
          </Card>
          {filteredSuppliers.length === 0 ? (
            <Card><EmptyState icon={<IconSupplier size={28} />} message="No suppliers match your filters." /></Card>
          ) : suppView === "grid" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
              {filteredSuppliers.map((s) => <SupplierCard key={s.id} supplier={s} onClick={() => setSelectedSupplierId(s.id)} />)}
            </div>
          ) : (
            <Card><Table columns={supplierColumns} rows={filteredSuppliers} onRowClick={(s) => setSelectedSupplierId(s.id)} pageSize={8} /></Card>
          )}
        </div>
      )}

      {subView === "pos" && (
        <div>
          <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
            <FilterBar>
              <SearchInput value={poSearch} onChange={setPOSearch} placeholder="Search by PO number, supplier or sales order…" />
              <SegmentedControl value={poKind} onChange={setPoKind} options={[{ value: "all" as const, label: "All types" }, { value: "stock" as const, label: "Stock" }, { value: "production" as const, label: "Production" }]} />
              <SegmentedControl value={poFilter} onChange={setPOFilter} options={[{ value: "all" as const, label: `All (${purchaseOrders.length})` }, ...PO_STEPS.map((s) => ({ value: s, label: `${s} (${purchaseOrders.filter((p) => p.status === s).length})` }))]} />
              <div style={{ marginLeft: "auto" }}><ExportButton what="purchase orders" /></div>
            </FilterBar>
          </Card>
          <Card><Table columns={poColumns} rows={filteredPOs} onRowClick={(p) => setSelectedPOId(p.id)} pageSize={8} emptyMessage="No purchase orders match." /></Card>
        </div>
      )}

      {subView === "reorder" && suggestions.length === 0 && <Card><EmptyState icon={<IconCheck size={28} />} message="Every active stocked piece is above its reorder level." /></Card>}

      {subView === "reorder" && suggestions.length > 0 && (
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, background: color.statusAmberBg, border: "1px solid #FDE68A", borderRadius: radius.card, padding: "14px 18px", marginBottom: 18 }}>
            <span style={{ color: color.statusAmber, display: "flex" }}><IconWarning size={20} /></span>
            <div>
              <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 600, color: "#92400E" }}>{suggestions.length} {suggestions.length === 1 ? "piece is" : "pieces are"} below reorder level</div>
              <div style={{ fontFamily: font.sans, fontSize: 12.5, color: "#92400E", marginTop: 2 }}>Available stock excludes units reserved for open orders. Suggested quantities top each piece back up to twice its reorder level. Made-to-order pieces are not listed: they are produced when a customer orders them.</div>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {suggestions.map((r) => {
              const supplier = SUPPLIERS.find((s) => s.id === r.supplierId)!;
              const critical = r.qty < r.reorderLevel * 0.3;
              return (
                <Card key={r.productId}>
                  <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 3 }}>
                        <span style={{ fontFamily: font.serif, fontSize: 15.5, fontWeight: 600, color: color.gfa800 }}>{r.name}</span>
                        <Badge label={r.qty <= 0 ? "Out of stock" : critical ? "Critical" : "Low stock"} tone={critical ? "red" : "amber"} />
                        {r.onOrder > 0 && <Badge label={`${r.onOrder} on order`} tone="neutral" />}
                      </div>
                      <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginBottom: 12 }}>{r.sku} · Supplier: {r.supplier}</div>
                      <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>
                        {[
                          { label: "Available", value: String(r.qty), tone: critical ? color.statusRed : color.statusAmber },
                          { label: "Reorder level", value: String(r.reorderLevel), tone: color.gfa800 },
                          { label: "Suggested qty", value: String(r.suggestedQty), tone: color.gfa500 },
                          { label: "Est. PO value", value: formatCurrency(r.suggestedQty * r.unitCost), tone: color.gfa800 },
                        ].map((k) => (
                          <div key={k.label}>
                            <div style={{ fontFamily: font.sans, fontSize: 10.5, color: color.gfa300, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 2 }}>{k.label}</div>
                            <div style={{ fontFamily: font.serif, fontSize: 17, fontWeight: 700, color: k.tone }}>{k.value}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, textAlign: "right" }}>Lead time {supplierLeadText(supplier)}<br />MOQ {supplier.moq} units</div>
                      <Button size="small" icon={<IconPlus size={12} />} onClick={() => startPO(supplier, [{ productId: r.productId, qty: r.suggestedQty, unitCost: r.unitCost }])}>Create PO</Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {selectedSupplier && <SupplierDrawer supplier={selectedSupplier} purchaseOrders={purchaseOrders} onClose={() => setSelectedSupplierId(null)} onCreatePO={(s) => startPO(s)} />}
      {selectedPO && <PODrawer po={selectedPO} onClose={() => setSelectedPOId(null)} onAdvance={advance} onReceive={onReceive} />}
      {receiving && <GoodsInModal po={receiving} userName={userName} onClose={() => setReceiving(null)} onDone={(po, units, damaged) => { setReceiving(null); toast(`✓ ${po.poNumber} received — ${formatNumber(units)} units booked into stock${damaged > 0 ? `, ${damaged} damaged written off` : ""}`); }} />}
      {creating && <CreatePOModal initialSupplier={creating.supplier} initialLines={creating.lines} userName={userName} onClose={() => setCreating(null)} onSave={savePO} />}
    </div>
  );
}
