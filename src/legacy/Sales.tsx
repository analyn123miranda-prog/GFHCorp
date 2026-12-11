// Furniture & Decor Sales & Customers — customer directory with trade tiers
// (Silver / Gold / Platinum), sales orders with delivery, assembly and
// installation, made-to-order production tracking, and Design Consultation
// Bookings (this division's named vertical-specific module). Orders, customers
// and bookings live in the shared store, so a new order reserves stock, raises
// production purchase orders and shows up on the Dashboard immediately.
import { useMemo, useState } from "react";
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { color, font, radius, shadow, chartTheme, type StatusTone } from "./design-system/tokens";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatDate, formatDateTime } from "./design-system/format";
import { Card, CardHeader, KPICard, PageHeader, Badge, Button, Tabs, Tag, StatusPipeline, SegmentedControl, InfoTooltip, EmptyState, ExportButton } from "./design-system/primitives";
import { Table, type Column, SearchInput, FilterBar } from "./design-system/table";
import { Modal, Drawer } from "./design-system/overlay";
import { Select, NumberInput, DateInput, Textarea, TextInput, Checkbox, Label } from "./design-system/inputs";
import { IconPlus, IconTrash, IconCheck, IconWarning, IconSales, IconMoney, IconNetwork, IconCalendar, IconAssembly } from "./design-system/icons";
import { Avatar } from "./design-system/account";
import { useToast } from "./design-system/toast";
import { orderStatusTone } from "./design-system/status";
import { leadTimeDays, leadTimeText, type Product } from "./data/catalog";
import { daysFromToday, daysUntil } from "./data/dates";
import { useStore, actions } from "./data/store";
import { availableQty } from "./data/selectors";
import { productionPOs } from "./data/selectors";
import {
  CUSTOMER_TYPES, SEGMENTS, ZONES, DELIVERY_METHODS, DESIGNERS, VENUES, CONSULT_TIMES, CONSULT_STATUSES, ASSEMBLY_FEE_PER_UNIT, INSTALL_FEE, DEPOSIT_PCT_MTO,
  TIER_DISCOUNT_LABEL, computeFees, earliestDelivery, priceFor, customerStats, itemsTotal, feesTotal, orderTotal, orderUnits, hasMto, orderSteps, depositDue, promisedReady,
  type Customer, type CustomerType, type Segment, type SalesOrder, type OrderStatus, type Consultation, type ConsultStatus, type DeliveryMethod, type Zone, type Venue,
} from "./data/sales";
import { StatBox, FieldError, EmptyNote } from "./ui";

// ─── Constants & derived values (selector layer) ─────────────────────────

const num = (n: number) => (Number.isFinite(n) ? n : 0);
const stampText = (s: string) => formatDateTime(s.replace(" ", "T"));
const RAMP = [color.gfa800, color.gfa500, color.gfa300, color.gfa200, color.gfa100];
const DURATIONS = [30, 60, 90, 120];

function segmentTone(s: Segment): StatusTone {
  return s === "At Risk" ? "red" : "neutral";
}
function consultTone(s: ConsultStatus): StatusTone {
  return s === "Completed" ? "green" : s === "Cancelled" ? "red" : "amber";
}
const fmtTime = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

function DeliveryCell({ o }: { o: SalesOrder }) {
  const late = o.status === "Ready" && daysUntil(o.deliveryDate) < 0;
  return (
    <div>
      <div style={{ fontSize: 12.5, color: late ? color.statusRed : undefined, fontWeight: late ? 600 : 400 }}>{o.deliveryDate ? formatDate(o.deliveryDate) : "—"}</div>
      <div style={{ marginTop: 3, display: "flex", gap: 4, flexWrap: "wrap" }}>
        <Tag label={o.deliveryMethod === "Customer Pickup" ? "Pickup" : o.deliveryMethod === "White-Glove Delivery" ? "White-glove" : "Standard"} />
        {o.assembly && <Tag label="Assembly" />}
        {o.installation && <Tag label="Install" />}
      </div>
    </div>
  );
}

// ─── Customer card ───────────────────────────────────────────────────────

function CustomerCard({ customer, orders, onClick }: { customer: Customer; orders: SalesOrder[]; onClick: () => void }) {
  const [hover, setHover] = useState(false);
  const st = customerStats(customer, orders);
  const initials = customer.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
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
      style={{ background: color.white, borderRadius: radius.card, border: `1.5px solid ${hover ? color.gfa300 : color.gfa100}`, boxShadow: shadow.rest, cursor: "pointer", padding: "18px 20px", transition: "border-color 150ms ease" }}
    >
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 12 }}>
        <Avatar initials={initials} size={40} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3 style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 600, color: color.gfa800, margin: "0 0 5px" }}>{customer.name}</h3>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <Tag label={customer.type} />
            {customer.tier && <Tag label={`${customer.tier} trade`} />}
            <Badge label={customer.segment} tone={segmentTone(customer.segment)} />
          </div>
        </div>
      </div>
      <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginBottom: 12 }}>{customer.contactPerson} · {customer.creditTerms}</div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div style={{ background: color.gfa50, borderRadius: 6, padding: "7px 10px" }}>
          <div style={{ fontFamily: font.sans, fontSize: 10.5, color: color.gfa300 }}>Lifetime value</div>
          <div style={{ fontFamily: font.serif, fontSize: 14.5, fontWeight: 700, color: color.gfa800 }}>{formatCurrencyCompact(st.lifetimeValue)}</div>
        </div>
        <div style={{ background: color.gfa50, borderRadius: 6, padding: "7px 10px" }}>
          <div style={{ fontFamily: font.sans, fontSize: 10.5, color: color.gfa300 }}>Orders</div>
          <div style={{ fontFamily: font.serif, fontSize: 14.5, fontWeight: 700, color: color.gfa800 }}>{st.totalOrders}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Customer profile drawer (Orders / Consultations / Activity) ────────

type CustTab = "orders" | "consults" | "activity";

function CustomerDrawer({ customer, orders, consultations, userName, onClose, onCreateOrder, onBook }: { customer: Customer; orders: SalesOrder[]; consultations: Consultation[]; userName: string; onClose: () => void; onCreateOrder: () => void; onBook: () => void }) {
  const [tab, setTab] = useState<CustTab>("orders");
  const [note, setNote] = useState("");
  const toast = useToast();
  const custOrders = orders.filter((o) => o.customerId === customer.id);
  const custConsults = consultations.filter((c) => c.customerId === customer.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const st = customerStats(customer, orders);
  const dot: Record<string, string> = { order: color.gfa500, note: color.gfa300, payment: color.statusGreen, call: color.gfa200 };

  return (
    <Drawer title={customer.name} subtitle={`${customer.contactPerson} · ${customer.email} · ${customer.phone}`} onClose={onClose} width={520}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Tag label={customer.type} />
          {customer.tier && <Tag label={`${customer.tier} · ${TIER_DISCOUNT_LABEL[customer.tier]}`} />}
          <Badge label={customer.segment} tone={segmentTone(customer.segment)} />
          <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{customer.creditTerms}</span>
        </div>
        <Button size="small" icon={<IconPlus size={13} />} onClick={onCreateOrder}>New Order</Button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 18 }}>
        <StatBox label="Total orders" value={String(st.totalOrders)} />
        <StatBox label="Lifetime value" value={formatCurrencyCompact(st.lifetimeValue)} />
        <StatBox label="Avg order size" value={formatCurrencyCompact(st.avgOrder)} />
      </div>

      <Tabs tabs={[{ id: "orders", label: "Order History", count: custOrders.length }, { id: "consults", label: "Consultations", count: custConsults.length }, { id: "activity", label: "Activity & Notes" }]} active={tab} onChange={setTab} />

      <div style={{ marginTop: 16 }}>
        {tab === "orders" &&
          (custOrders.length === 0 ? (
            <EmptyState message="No orders on record." />
          ) : (
            custOrders.map((o) => (
              <div key={o.id} style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", marginBottom: 10, border: `1px solid ${color.gfa100}` }}>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
                  <div>
                    <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 600, color: color.gfa800 }}>{o.orderNumber}</div>
                    <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>{formatDate(o.date)} · {formatNumber(orderUnits(o))} units</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(orderTotal(o))}</span>
                    <Badge label={o.status} tone={orderStatusTone(o.status)} />
                  </div>
                </div>
                {o.items.map((l, i) => (
                  <div key={i} style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginTop: 3 }}>{l.qty}× {l.productName} @ {formatCurrency(l.unitPrice)}{l.madeToOrder ? " · made to order" : ""}</div>
                ))}
              </div>
            ))
          ))}

        {tab === "consults" && (
          <div>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
              <Button variant="secondary" size="small" icon={<IconCalendar size={13} />} onClick={onBook}>Book consultation</Button>
            </div>
            {custConsults.length === 0 ? (
              <EmptyNote>No design consultations for this customer yet.</EmptyNote>
            ) : (
              custConsults.map((c) => (
                <div key={c.id} style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", marginBottom: 10, border: `1px solid ${color.gfa100}` }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
                    <span style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{formatDate(c.date)} · {fmtTime(c.time)}</span>
                    <Badge label={c.status} tone={consultTone(c.status)} />
                  </div>
                  <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.ink }}>{c.topic}</div>
                  <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, marginTop: 3 }}>{c.designer} · {c.venue}</div>
                  {c.outcome && <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa800, marginTop: 6 }}>Outcome: {c.outcome}</div>}
                </div>
              ))
            )}
          </div>
        )}

        {tab === "activity" && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <div style={{ flex: 1 }}><TextInput value={note} onChange={setNote} placeholder="Add a note to this account…" /></div>
              <Button
                disabled={!note.trim()}
                onClick={() => {
                  actions.addNote(customer.id, note.trim(), userName);
                  toast("✓ Note added");
                  setNote("");
                }}
              >
                Add note
              </Button>
            </div>
            <div style={{ position: "relative", paddingLeft: 20 }}>
              <div style={{ position: "absolute", left: 7, top: 8, bottom: 8, width: 1, background: color.gfa100 }} />
              {customer.activity.map((a, i) => (
                <div key={a.id} style={{ position: "relative", marginBottom: i < customer.activity.length - 1 ? 16 : 0 }}>
                  <div style={{ position: "absolute", left: -16, top: 3, width: 10, height: 10, borderRadius: "50%", background: dot[a.type] ?? color.gfa300, border: `2px solid ${color.white}`, boxShadow: `0 0 0 1px ${color.gfa100}` }} />
                  <div style={{ background: color.gfa50, borderRadius: 8, padding: "10px 12px", border: `1px solid ${color.gfa100}` }}>
                    <p style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, lineHeight: 1.5, margin: 0 }}>{a.text}</p>
                    <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginTop: 5 }}>{a.user} · {stampText(a.date)}</div>
                  </div>
                </div>
              ))}
            </div>
            {customer.notes && (
              <div style={{ marginTop: 18, background: color.statusAmberBg, borderRadius: 8, padding: "10px 12px", border: "1px solid #FDE68A" }}>
                <div style={{ fontFamily: font.sans, fontSize: 11.5, fontWeight: 600, color: color.statusAmber, marginBottom: 4 }}>Account note</div>
                <p style={{ fontFamily: font.sans, fontSize: 12.5, color: "#744210", lineHeight: 1.6, margin: 0 }}>{customer.notes}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}

// ─── Order detail drawer ────────────────────────────────────────────────

function OrderDrawer({ order, userName, onClose }: { order: SalesOrder; userName: string; onClose: () => void }) {
  const { pos } = useStore();
  const toast = useToast();
  const steps = orderSteps(order);
  const next = steps[steps.indexOf(order.status) + 1];
  const mto = hasMto(order);
  const jobs = productionPOs(pos, order.orderNumber);
  const ready = promisedReady(order);
  const late = order.status === "In Production" && ready !== null && daysUntil(ready) < 0;
  const nextLabel = next === "In Production" ? "Send to production" : next === "Ready" ? "Mark as Ready" : next === "Confirmed" ? "Confirm order" : `Mark as ${next}`;

  function advance() {
    const r = actions.advanceOrder(order.id, userName);
    toast(r.ok ? `✓ ${r.message}` : r.message, r.tone ?? (r.ok ? "green" : "amber"));
  }

  return (
    <Drawer title={order.orderNumber} subtitle={`${order.customerName} · ${formatDate(order.date)}`} onClose={onClose} width={500}>
      <div style={{ marginBottom: 20 }}><StatusPipeline steps={steps} current={order.status} /></div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
        <StatBox label="Items" value={formatCurrency(itemsTotal(order))} />
        <StatBox label="Delivery & services" value={formatCurrency(feesTotal(order))} />
        <StatBox label="Order total" value={formatCurrency(orderTotal(order))} />
      </div>
      <div style={{ border: `1px solid ${color.gfa100}`, borderRadius: 10, overflow: "hidden", marginBottom: 14 }}>
        <div style={{ display: "grid", gridTemplateColumns: "2fr 0.6fr 1fr 1fr", background: color.gfa50, padding: "8px 14px", borderBottom: `1px solid ${color.gfa100}` }}>
          {["Product", "Qty", "Unit price", "Subtotal"].map((h) => (
            <div key={h} style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, color: color.gfa300, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</div>
          ))}
        </div>
        {order.items.map((l, i) => (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "2fr 0.6fr 1fr 1fr", padding: "10px 14px", borderBottom: i < order.items.length - 1 ? `1px solid ${color.gfa50}` : "none", alignItems: "center" }}>
            <div>
              <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, fontWeight: 500 }}>{l.productName}</div>
              <div style={{ fontFamily: font.sans, fontSize: 10.5, color: l.madeToOrder ? color.gfa500 : color.gfa300 }}>{l.sku}{l.madeToOrder && l.promisedDate ? ` · made to order, promised ${formatDate(l.promisedDate)}` : ""}</div>
            </div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5 }}>{l.qty}</div>
            <div style={{ fontFamily: font.sans, fontSize: 12.5 }}>{formatCurrency(l.unitPrice)}</div>
            <div style={{ fontFamily: font.serif, fontSize: 14, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(l.qty * l.unitPrice)}</div>
          </div>
        ))}
        {(order.fees.delivery > 0 || order.fees.assembly > 0 || order.fees.installation > 0) && (
          <div style={{ padding: "8px 14px", borderTop: `1px solid ${color.gfa100}`, background: color.white }}>
            {[["Delivery", order.fees.delivery], ["Assembly", order.fees.assembly], ["Installation", order.fees.installation]].filter(([, v]) => (v as number) > 0).map(([k, v]) => (
              <div key={k as string} style={{ display: "flex", justifyContent: "space-between", fontFamily: font.sans, fontSize: 12, color: color.gfa300, padding: "2px 0" }}>
                <span>{k}</span><span>{formatCurrency(v as number)}</span>
              </div>
            ))}
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "flex-end", padding: "10px 14px", background: color.gfa50, borderTop: `1px solid ${color.gfa100}` }}>
          <span style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(orderTotal(order))}</span>
        </div>
      </div>

      <div style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", marginBottom: 12, border: `1px solid ${color.gfa100}` }}>
        <div style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 8 }}>Delivery &amp; services</div>
        <div style={{ fontFamily: font.sans, fontSize: 12.5, lineHeight: 1.7 }}>
          <div>{order.deliveryMethod}{order.deliveryMethod !== "Customer Pickup" ? ` · ${order.zone}` : ""}</div>
          <div>{order.deliveryDate ? `Scheduled for ${formatDate(order.deliveryDate)}` : "No delivery date set"}{order.deliveredOn ? ` · delivered ${formatDate(order.deliveredOn)}` : ""}</div>
          <div>{order.assembly ? `✓ Assembly on site (${formatCurrency(order.fees.assembly)})` : "No assembly requested"}{order.installation ? ` · ✓ Installation (${formatCurrency(order.fees.installation)})` : ""}</div>
        </div>
      </div>

      {mto && (
        <div style={{ background: late ? color.statusRedBg : color.gfa50, borderRadius: 8, padding: "12px 14px", marginBottom: 12, border: `1px solid ${late ? "#FECACA" : color.gfa100}` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: late ? "#991B1B" : color.gfa800, marginBottom: 8 }}>
            <IconAssembly size={15} /> Made-to-order production
          </div>
          <div style={{ fontFamily: font.sans, fontSize: 12.5, lineHeight: 1.7, color: late ? "#991B1B" : color.ink }}>
            <div>Promised ready: {ready ? formatDate(ready) : "—"}{late ? ` (${-daysUntil(ready!)} days late)` : ""}</div>
            <div>Deposit due on confirmation: {formatCurrency(depositDue(order))} ({DEPOSIT_PCT_MTO}% of the made-to-order lines)</div>
            {jobs.length > 0 ? jobs.map((j) => <div key={j.id}>{j.poNumber} · {j.supplierName} · <strong>{j.status}</strong></div>) : <div>Production order is raised when the order is sent to production.</div>}
          </div>
        </div>
      )}

      {order.notes && <div style={{ background: color.statusAmberBg, borderRadius: 8, padding: "10px 14px", border: "1px solid #FDE68A", fontFamily: font.sans, fontSize: 12.5, color: "#744210", marginBottom: 14, lineHeight: 1.6 }}>{order.notes}</div>}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingTop: 14, borderTop: `1px solid ${color.gfa100}` }}>
        <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>Status: {order.status}</span>
        {next ? <Button icon={<IconCheck size={13} />} onClick={advance}>{nextLabel}</Button> : <span style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa300 }}>Order complete</span>}
      </div>
    </Drawer>
  );
}

// ─── Create order modal ─────────────────────────────────────────────────

type Line = { productId: number; qty: number; price: number | null };

function OrderModal({ initialCustomerId, userName, onClose, onSave }: { initialCustomerId?: number; userName: string; onClose: () => void; onSave: (o: SalesOrder) => void }) {
  const { products, customers, levels, orders } = useStore();
  const catalogue = products.filter((p) => p.status === "Active");
  const [customerId, setCustomerId] = useState<number>(initialCustomerId ?? customers[0].id);
  const [lines, setLines] = useState<Line[]>([{ productId: 0, qty: 1, price: null }]);
  const [method, setMethod] = useState<DeliveryMethod>("Standard Delivery");
  const [zone, setZone] = useState<Zone>("Metro Manila");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [assembly, setAssembly] = useState(false);
  const [installation, setInstallation] = useState(false);
  const [notes, setNotes] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const customer = customers.find((c) => c.id === customerId) ?? customers[0];
  const productOf = (l: Line): Product | undefined => catalogue.find((x) => x.id === l.productId);
  const priceOf = (l: Line) => {
    if (l.price !== null) return num(l.price);
    const p = productOf(l);
    return p ? priceFor(customer, p) : 0;
  };
  const valid = lines.filter((l) => l.productId > 0 && num(l.qty) > 0);
  const itemsSum = valid.reduce((s, l) => s + num(l.qty) * priceOf(l), 0);
  const units = valid.reduce((s, l) => s + num(l.qty), 0);
  const mtoLines = valid.filter((l) => productOf(l)?.fulfilment === "Made-to-Order");
  const feeLines = valid.map((l) => ({ qty: num(l.qty), assemblyRequired: productOf(l)?.assemblyRequired ?? false, promisedDate: productOf(l)?.fulfilment === "Made-to-Order" ? daysFromToday(leadTimeDays(productOf(l)!)) : null }));
  const anyAssembly = feeLines.some((l) => l.assemblyRequired);
  const fees = computeFees(feeLines, method, zone, assembly && anyAssembly, installation);
  const total = itemsSum + fees.delivery + fees.assembly + fees.installation;
  const earliest = earliestDelivery(feeLines, method, zone);
  const date = deliveryDate || earliest;
  const deposit = Math.round((mtoLines.reduce((s, l) => s + num(l.qty) * priceOf(l), 0) * DEPOSIT_PCT_MTO) / 100);
  const overCredit = customer.creditLimit > 0 && total > customer.creditLimit;
  const errors = {
    lines: valid.length === 0 ? "Add at least one product with a quantity" : "",
    date: !date ? "Choose a delivery date" : date < earliest ? `Earliest workable date is ${formatDate(earliest)}${mtoLines.length ? ": the last made-to-order piece finishes first" : ""}` : "",
  };
  const shortfall = (l: Line) => {
    const p = productOf(l);
    if (!p || p.fulfilment === "Made-to-Order") return -1;
    const have = availableQty(levels, orders, p.id);
    return num(l.qty) > have ? have : -1;
  };

  function setLine(i: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function save() {
    setShowErrors(true);
    if (errors.lines || errors.date) return;
    onSave(actions.createOrder({
      customerId: customer.id, lines: valid.map((l) => ({ productId: l.productId, qty: num(l.qty), unitPrice: priceOf(l) })),
      method, zone, deliveryDate: date, assembly: assembly && anyAssembly, installation, notes: notes.trim(), rep: userName,
    }));
  }

  return (
    <Modal
      title="New Sales Order"
      onClose={onClose}
      width={720}
      footer={
        <>
          <span style={{ marginRight: "auto", fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(total)}</span>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button icon={<IconCheck size={13} />} onClick={save}>Place Order</Button>
        </>
      }
    >
      <div style={{ marginBottom: 18 }}>
        <Label htmlFor="so-customer">Customer</Label>
        <Select id="so-customer" value={String(customerId)} onChange={(v) => { setCustomerId(Number(v)); setLines((ls) => ls.map((l) => ({ ...l, price: null }))); }} options={customers.map((c) => ({ value: String(c.id), label: c.name }))} />
        <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, marginTop: 6, display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center" }}>
          <Tag label={customer.type} />
          <span>Pricing: <strong style={{ color: color.gfa800 }}>{customer.tier ? `${customer.tier} trade (${TIER_DISCOUNT_LABEL[customer.tier]})` : "Retail"}</strong></span>
          <span>Terms: <strong style={{ color: color.gfa800 }}>{customer.creditTerms}</strong></span>
          <span>Credit limit: <strong style={{ color: color.gfa800 }}>{formatCurrency(customer.creditLimit)}</strong></span>
        </div>
      </div>

      <div style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
          <Label>Line items</Label>
          <Button variant="secondary" size="small" icon={<IconPlus size={12} />} onClick={() => setLines((ls) => [...ls, { productId: 0, qty: 1, price: null }])}>Add line</Button>
        </div>
        <div style={{ border: `1px solid ${color.gfa100}`, borderRadius: 10, overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2.2fr) 76px 108px 100px 36px", gap: 8, background: color.gfa50, padding: "8px 12px", borderBottom: `1px solid ${color.gfa100}` }}>
            {["Product", "Qty", "Unit price", "Subtotal", ""].map((h) => (
              <div key={h} style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, color: color.gfa300, textTransform: "uppercase", letterSpacing: 0.4 }}>{h}</div>
            ))}
          </div>
          {lines.map((l, i) => {
            const p = productOf(l);
            return (
              <div key={i} style={{ padding: "10px 12px", borderBottom: i < lines.length - 1 ? `1px solid ${color.gfa50}` : "none" }}>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0,2.2fr) 76px 108px 100px 36px", gap: 8, alignItems: "center" }}>
                  <Select
                    value={String(l.productId)}
                    onChange={(v) => setLine(i, { productId: Number(v), price: null })}
                    options={[{ value: "0", label: "Select product…" }, ...catalogue.map((x) => ({ value: String(x.id), label: `${x.name} — ${x.fulfilment === "Made-to-Order" ? `made to order, ${leadTimeText(x)}` : `${availableQty(levels, orders, x.id)} available`}` }))]}
                  />
                  <NumberInput value={l.qty} onChange={(v) => setLine(i, { qty: v })} min={1} />
                  <NumberInput value={priceOf(l)} onChange={(v) => setLine(i, { price: v })} min={0} />
                  <div style={{ fontFamily: font.serif, fontSize: 13, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(num(l.qty) * priceOf(l))}</div>
                  <button onClick={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} disabled={lines.length === 1} aria-label="Remove line" style={{ background: "none", border: "none", cursor: lines.length === 1 ? "not-allowed" : "pointer", color: lines.length === 1 ? color.gfa100 : color.statusRed, display: "flex", justifyContent: "center" }}>
                    <IconTrash size={15} />
                  </button>
                </div>
                {shortfall(l) >= 0 && l.productId > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 11.5, color: color.statusAmber, marginTop: 6, fontWeight: 600 }}>
                    <IconWarning size={13} /> Only {formatNumber(shortfall(l))} available. The rest would need to be back-ordered.
                  </div>
                )}
                {p?.fulfilment === "Made-to-Order" && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 11.5, color: color.gfa500, marginTop: 6, fontWeight: 600 }}>
                    <IconAssembly size={13} /> Made to order: ready about {formatDate(daysFromToday(leadTimeDays(p)))} ({leadTimeText(p)}).
                  </div>
                )}
              </div>
            );
          })}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px", background: color.gfa50, borderTop: `1px solid ${color.gfa100}` }}>
            <span style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>{formatNumber(units)} units · {customer.tier ? `${customer.tier} trade pricing applied` : "retail pricing"}</span>
            <span style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(itemsSum)}</span>
          </div>
        </div>
        {showErrors && errors.lines && <FieldError>{errors.lines}</FieldError>}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div><Label htmlFor="so-method">Delivery method</Label><Select id="so-method" value={method} onChange={(v) => setMethod(v as DeliveryMethod)} options={DELIVERY_METHODS.map((m) => ({ value: m, label: m }))} /></div>
        <div><Label htmlFor="so-zone">Delivery zone</Label><Select id="so-zone" value={zone} onChange={(v) => setZone(v as Zone)} disabled={method === "Customer Pickup"} options={ZONES.map((z) => ({ value: z, label: z }))} /></div>
        <div><Label htmlFor="so-delivery">Delivery date</Label><DateInput id="so-delivery" value={date} onChange={setDeliveryDate} /></div>
      </div>
      {showErrors && errors.date && <FieldError>{errors.date}</FieldError>}
      {!errors.date && <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300, marginBottom: 8 }}>Earliest workable date: {formatDate(earliest)}{mtoLines.length > 0 ? " (after the made-to-order build and transit)" : ""}.</div>}

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", padding: "12px 14px", background: color.gfa50, borderRadius: 8, border: `1px solid ${color.gfa100}`, marginBottom: 14 }}>
        <Checkbox checked={assembly && anyAssembly} onChange={setAssembly} label={anyAssembly ? `Assembly on site (${formatCurrency(ASSEMBLY_FEE_PER_UNIT)} per piece)` : "Assembly (no piece in this order needs it)"} />
        <Checkbox checked={installation} onChange={setInstallation} label={`Installation: wall-mounting, hardwiring, levelling (${formatCurrency(INSTALL_FEE)})`} />
      </div>

      <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginBottom: 14, display: "grid", gap: 3 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Items</span><span>{formatCurrency(itemsSum)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Delivery ({method === "Customer Pickup" ? "pickup" : zone})</span><span>{formatCurrency(fees.delivery)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Assembly</span><span>{formatCurrency(fees.assembly)}</span></div>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>Installation</span><span>{formatCurrency(fees.installation)}</span></div>
        {deposit > 0 && <div style={{ display: "flex", justifyContent: "space-between", color: color.gfa800, fontWeight: 600 }}><span>Deposit due on confirmation ({DEPOSIT_PCT_MTO}% of made-to-order lines)</span><span>{formatCurrency(deposit)}</span></div>}
      </div>
      {overCredit && (
        <div style={{ display: "flex", alignItems: "center", gap: 6, fontFamily: font.sans, fontSize: 11.5, color: color.statusAmber, marginBottom: 12, fontWeight: 600 }}>
          <IconWarning size={13} /> This order exceeds the customer's credit limit of {formatCurrency(customer.creditLimit)}
        </div>
      )}

      <div>
        <Label htmlFor="so-notes">Order notes</Label>
        <Textarea id="so-notes" value={notes} onChange={setNotes} rows={2} placeholder="Delivery access, placement instructions, special requests…" />
      </div>
    </Modal>
  );
}

// ─── Design Consultation Bookings ───────────────────────────────────────

function BookingModal({ initialCustomerId, userName, onClose, onSave }: { initialCustomerId?: number; userName: string; onClose: () => void; onSave: (c: Consultation) => void }) {
  const { customers, consultations } = useStore();
  const [customerId, setCustomerId] = useState<string>(initialCustomerId ? String(initialCustomerId) : "new");
  const [leadName, setLeadName] = useState("");
  const [leadContact, setLeadContact] = useState("");
  const [designer, setDesigner] = useState(DESIGNERS[0]);
  const [venue, setVenue] = useState<Venue>("BGC Showroom");
  const [date, setDate] = useState(daysFromToday(1));
  const [time, setTime] = useState("10:00");
  const [duration, setDuration] = useState(60);
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [showErrors, setShowErrors] = useState(false);

  const existing = customerId === "new" ? null : customers.find((c) => c.id === Number(customerId)) ?? null;
  const clash = consultations.find((c) => c.status === "Scheduled" && c.designer === designer && c.date === date && toMinutes(time) < toMinutes(c.time) + c.durationMin && toMinutes(c.time) < toMinutes(time) + duration);
  const errors = {
    name: existing || leadName.trim() ? "" : "Enter the lead's name",
    date: !date ? "Choose a date" : date < daysFromToday(0) ? "Choose today or a future date" : "",
    topic: topic.trim() ? "" : "Enter what the consultation is about",
    clash: clash ? `${designer} already has a consultation at ${fmtTime(clash.time)} on that day (${clash.customerName})` : "",
  };
  const valid = !errors.name && !errors.date && !errors.topic && !errors.clash;

  function save() {
    setShowErrors(true);
    if (!valid) return;
    onSave(actions.bookConsultation({
      customerId: existing?.id ?? null, customerName: existing?.name ?? leadName.trim(), contact: existing?.phone ?? leadContact.trim(), designer, venue, date, time, durationMin: duration, topic: topic.trim(), notes: notes.trim(), createdBy: userName,
    }));
  }

  return (
    <Modal title="Book Design Consultation" onClose={onClose} width={560} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={<IconCalendar size={13} />} onClick={save}>Book Consultation</Button></>}>
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="bk-customer">Customer</Label>
        <Select id="bk-customer" value={customerId} onChange={setCustomerId} options={[{ value: "new", label: "New lead / walk-in" }, ...customers.map((c) => ({ value: String(c.id), label: c.name }))]} />
      </div>
      {!existing && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
          <div><Label htmlFor="bk-lead">Lead name</Label><TextInput id="bk-lead" value={leadName} onChange={setLeadName} placeholder="e.g. Dr. Camille Ortega" />{showErrors && errors.name && <FieldError>{errors.name}</FieldError>}</div>
          <div><Label htmlFor="bk-contact">Phone or email</Label><TextInput id="bk-contact" value={leadContact} onChange={setLeadContact} placeholder="+63 9…" /></div>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
        <div><Label htmlFor="bk-designer">Designer</Label><Select id="bk-designer" value={designer} onChange={setDesigner} options={DESIGNERS.map((d) => ({ value: d, label: d }))} /></div>
        <div><Label htmlFor="bk-venue">Venue</Label><Select id="bk-venue" value={venue} onChange={(v) => setVenue(v as Venue)} options={VENUES.map((v) => ({ value: v, label: v }))} /></div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr 1fr", gap: 12, marginBottom: 6 }}>
        <div><Label htmlFor="bk-date">Date</Label><DateInput id="bk-date" value={date} onChange={setDate} />{showErrors && errors.date && <FieldError>{errors.date}</FieldError>}</div>
        <div><Label htmlFor="bk-time">Start time</Label><Select id="bk-time" value={time} onChange={setTime} options={CONSULT_TIMES.map((t) => ({ value: t, label: fmtTime(t) }))} /></div>
        <div><Label htmlFor="bk-dur">Duration</Label><Select id="bk-dur" value={String(duration)} onChange={(v) => setDuration(Number(v))} options={DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))} /></div>
      </div>
      {errors.clash && <FieldError>{errors.clash}</FieldError>}
      <div style={{ margin: "14px 0" }}>
        <Label htmlFor="bk-topic">Topic</Label>
        <TextInput id="bk-topic" value={topic} onChange={setTopic} placeholder="e.g. Living room layout for a new condominium" />
        {showErrors && errors.topic && <FieldError>{errors.topic}</FieldError>}
      </div>
      <div>
        <Label htmlFor="bk-notes">Notes (optional)</Label>
        <Textarea id="bk-notes" value={notes} onChange={setNotes} rows={2} placeholder="Floor plan to bring, budget range, style references…" />
      </div>
    </Modal>
  );
}

function ConsultDrawer({ consult, userName, onClose, onOrder }: { consult: Consultation; userName: string; onClose: () => void; onOrder: (customerId: number) => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<"view" | "complete" | "cancel" | "reschedule">("view");
  const [text, setText] = useState("");
  const [date, setDate] = useState(consult.date);
  const [time, setTime] = useState(consult.time);
  const scheduled = consult.status === "Scheduled";

  function complete() {
    actions.updateConsultation(consult.id, { status: "Completed", outcome: text.trim() }, userName, "Consultation completed: {name}");
    if (consult.customerId) actions.addNote(consult.customerId, `Design consultation completed (${consult.topic}). ${text.trim()}`, userName);
    toast("✓ Consultation marked completed");
    setMode("view");
  }
  function cancel() {
    actions.updateConsultation(consult.id, { status: "Cancelled", outcome: text.trim() }, userName, "Consultation cancelled: {name}");
    toast("✓ Consultation cancelled");
    setMode("view");
  }
  function reschedule() {
    if (!date || date < daysFromToday(0)) return;
    actions.updateConsultation(consult.id, { date, time }, userName, "Consultation rescheduled: {name}");
    toast(`✓ Rescheduled to ${formatDate(date)}, ${fmtTime(time)}`);
    setMode("view");
  }

  return (
    <Drawer title={consult.customerName} subtitle={`Design consultation · ${formatDate(consult.date)} at ${fmtTime(consult.time)}`} onClose={onClose} width={480}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <Badge label={consult.status} tone={consultTone(consult.status)} />
        <Tag label={consult.venue} />
        {!consult.customerId && <Tag label="New lead" />}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 16 }}>
        <StatBox label="Designer" value={consult.designer.split(" ")[0]} />
        <StatBox label="Duration" value={`${consult.durationMin} min`} />
        <StatBox label="Starts" value={fmtTime(consult.time)} />
      </div>
      <div style={{ background: color.gfa50, borderRadius: 8, padding: "12px 14px", border: `1px solid ${color.gfa100}`, marginBottom: 14 }}>
        <div style={{ fontFamily: font.sans, fontSize: 11.5, fontWeight: 600, color: color.gfa800, marginBottom: 4 }}>Topic</div>
        <div style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.6 }}>{consult.topic}</div>
        {consult.contact && <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginTop: 8 }}>Contact: {consult.contact}</div>}
        {consult.notes && <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, marginTop: 4 }}>{consult.notes}</div>}
      </div>

      {(consult.status !== "Scheduled" || consult.outcome) && consult.outcome && (
        <div style={{ background: consult.status === "Cancelled" ? color.statusRedBg : color.statusGreenBg, borderRadius: 8, padding: "12px 14px", border: `1px solid ${consult.status === "Cancelled" ? "#FECACA" : "#BBF7D0"}`, marginBottom: 14 }}>
          <div style={{ fontFamily: font.sans, fontSize: 11.5, fontWeight: 600, color: color.gfa800, marginBottom: 4 }}>Visit log</div>
          <div style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.6 }}>{consult.outcome}</div>
        </div>
      )}

      {scheduled && mode === "view" && (
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 14, borderTop: `1px solid ${color.gfa100}` }}>
          <Button icon={<IconCheck size={13} />} onClick={() => { setText(""); setMode("complete"); }}>Mark completed</Button>
          <Button variant="secondary" onClick={() => setMode("reschedule")}>Reschedule</Button>
          <Button variant="destructive" onClick={() => { setText(""); setMode("cancel"); }}>Cancel booking</Button>
        </div>
      )}
      {mode === "complete" && (
        <div>
          <Label htmlFor="cs-out">Visit log: what was agreed?</Label>
          <Textarea id="cs-out" value={text} onChange={setText} rows={3} placeholder="Pieces shortlisted, measurements taken, next steps…" />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}><Button disabled={!text.trim()} onClick={complete}>Save &amp; complete</Button><Button variant="secondary" onClick={() => setMode("view")}>Back</Button></div>
        </div>
      )}
      {mode === "cancel" && (
        <div>
          <Label htmlFor="cs-why">Reason for cancelling</Label>
          <Textarea id="cs-why" value={text} onChange={setText} rows={2} placeholder="Client postponed, designer unavailable…" />
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}><Button variant="destructive" disabled={!text.trim()} onClick={cancel}>Cancel booking</Button><Button variant="secondary" onClick={() => setMode("view")}>Back</Button></div>
        </div>
      )}
      {mode === "reschedule" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 12 }}>
            <div><Label htmlFor="cs-date">New date</Label><DateInput id="cs-date" value={date} onChange={setDate} /></div>
            <div><Label htmlFor="cs-time">Start time</Label><Select id="cs-time" value={time} onChange={setTime} options={CONSULT_TIMES.map((t) => ({ value: t, label: fmtTime(t) }))} /></div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}><Button disabled={!date || date < daysFromToday(0)} onClick={reschedule}>Confirm new time</Button><Button variant="secondary" onClick={() => setMode("view")}>Back</Button></div>
        </div>
      )}
      {consult.status === "Completed" && consult.customerId && (
        <div style={{ paddingTop: 14, borderTop: `1px solid ${color.gfa100}` }}><Button icon={<IconPlus size={13} />} onClick={() => onOrder(consult.customerId!)}>Create order for {consult.customerName}</Button></div>
      )}
    </Drawer>
  );
}

function Consultations({ userName, onBook, onOrder }: { userName: string; onBook: () => void; onOrder: (customerId: number) => void }) {
  const { consultations } = useStore();
  const [search, setSearch] = useState("");
  const [designer, setDesigner] = useState("");
  const [status, setStatus] = useState<ConsultStatus | "">("");
  const [venue, setVenue] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const today = daysFromToday(0);

  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return consultations
      .filter((c) => (!q || c.customerName.toLowerCase().includes(q) || c.topic.toLowerCase().includes(q)) && (!designer || c.designer === designer) && (!status || c.status === status) && (!venue || c.venue === venue))
      .sort((a, b) => (a.status === "Scheduled" && b.status !== "Scheduled" ? -1 : a.status !== "Scheduled" && b.status === "Scheduled" ? 1 : a.status === "Scheduled" ? (a.date + a.time < b.date + b.time ? -1 : 1) : a.date < b.date ? 1 : -1));
  }, [consultations, search, designer, status, venue]);

  const upcoming = consultations.filter((c) => c.status === "Scheduled" && c.date >= today);
  const todays = upcoming.filter((c) => c.date === today);
  const done30 = consultations.filter((c) => c.status === "Completed" && daysUntil(c.date) >= -30);
  const leads = upcoming.filter((c) => !c.customerId).length;
  const open = openId !== null ? consultations.find((c) => c.id === openId) ?? null : null;

  const columns: Column<Consultation>[] = [
    { key: "when", label: "Date & time", sortable: true, sortValue: (c) => c.date + c.time, render: (c) => (<div><div style={{ fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{c.date === today ? "Today" : formatDate(c.date)}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{fmtTime(c.time)} · {c.durationMin} min</div></div>) },
    { key: "cust", label: "Customer", sortable: true, sortValue: (c) => c.customerName.toLowerCase(), render: (c) => (<div><div style={{ fontSize: 13, fontWeight: 500, color: color.gfa800 }}>{c.customerName}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{c.customerId ? "Existing account" : "New lead"}</div></div>) },
    { key: "topic", label: "Topic", render: (c) => <span style={{ fontSize: 12.5 }}>{c.topic}</span> },
    { key: "designer", label: "Designer", sortable: true, sortValue: (c) => c.designer, render: (c) => c.designer },
    { key: "venue", label: "Venue", sortable: true, sortValue: (c) => c.venue, render: (c) => <Tag label={c.venue} /> },
    { key: "status", label: "Status", sortable: true, sortValue: (c) => CONSULT_STATUSES.indexOf(c.status), render: (c) => <Badge label={c.status} tone={consultTone(c.status)} /> },
  ];

  return (
    <div>
      <div className="grid-kpi" style={{ display: "grid", gap: 16, marginBottom: 20 }}>
        <KPICard label="Upcoming consultations" value={String(upcoming.length)} caption={`${leads} with new leads`} icon={<IconCalendar size={18} />} info="Scheduled design consultations from today onwards." />
        <KPICard label="Today" value={String(todays.length)} caption={todays.length ? `Next at ${fmtTime(todays.map((c) => c.time).sort()[0])}` : "Nothing booked today"} icon={<IconCalendar size={18} />} />
        <KPICard label="Completed (30 days)" value={String(done30.length)} caption="visits logged with an outcome" icon={<IconCheck size={18} />} />
      </div>
      <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search customer or topic…" />
          <Select value={designer} onChange={setDesigner} options={[{ value: "", label: "All Designers" }, ...DESIGNERS.map((d) => ({ value: d, label: d }))]} />
          <Select value={status} onChange={(v) => setStatus(v as ConsultStatus | "")} options={[{ value: "", label: "All Statuses" }, ...CONSULT_STATUSES.map((s) => ({ value: s, label: s }))]} />
          <Select value={venue} onChange={setVenue} options={[{ value: "", label: "All Venues" }, ...VENUES.map((v) => ({ value: v, label: v }))]} />
          <div style={{ marginLeft: "auto" }}><Button icon={<IconPlus size={13} />} onClick={onBook}>Book Consultation</Button></div>
        </FilterBar>
      </Card>
      <Card><Table columns={columns} rows={rows} onRowClick={(c) => setOpenId(c.id)} pageSize={8} emptyMessage="No consultations match your filters." /></Card>
      {open && <ConsultDrawer consult={open} userName={userName} onClose={() => setOpenId(null)} onOrder={(id) => { setOpenId(null); onOrder(id); }} />}
    </div>
  );
}

// ─── Segmentation analytics ─────────────────────────────────────────────

function Segmentation({ customers, orders }: { customers: Customer[]; orders: SalesOrder[] }) {
  const stats = customers.map((c) => ({ c, ...customerStats(c, orders) }));
  const totalLTV = stats.reduce((s, x) => s + x.lifetimeValue, 0);
  const byType = CUSTOMER_TYPES.map((t) => ({ name: t, value: customers.filter((c) => c.type === t).length })).filter((d) => d.value > 0);
  const bySeg = SEGMENTS.map((s) => {
    const list = stats.filter((x) => x.c.segment === s);
    const ltv = list.reduce((a, x) => a + x.lifetimeValue, 0);
    const n = list.reduce((a, x) => a + x.totalOrders, 0);
    return { segment: s, count: list.length, ltv, share: totalLTV ? Math.round((ltv / totalLTV) * 100) : 0, avgOrder: n ? Math.round(ltv / n) : 0 };
  });
  const atRisk = customers.filter((c) => c.segment === "At Risk").length;
  const trade = customers.filter((c) => c.tier).length;

  type SegRow = (typeof bySeg)[number] & { id: string };
  const segColumns: Column<SegRow>[] = [
    { key: "seg", label: "Segment", render: (r) => <Badge label={r.segment} tone={segmentTone(r.segment)} /> },
    { key: "count", label: "Customers", sortable: true, sortValue: (r) => r.count, render: (r) => r.count },
    { key: "ltv", label: "Lifetime value", sortable: true, sortValue: (r) => r.ltv, render: (r) => <span style={{ fontFamily: font.serif, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(r.ltv)}</span> },
    { key: "share", label: "Share of value", sortable: true, sortValue: (r) => r.share, render: (r) => `${r.share}%` },
    { key: "avg", label: "Avg order", sortable: true, sortValue: (r) => r.avgOrder, render: (r) => formatCurrency(r.avgOrder) },
  ];
  const segRows: SegRow[] = bySeg.map((r) => ({ ...r, id: r.segment }));

  return (
    <div>
      <div className="grid-kpi" style={{ display: "grid", gap: 16, marginBottom: 20 }}>
        <KPICard label="Customers" value={String(customers.length)} caption={`${trade} on a trade tier · ${byType.length} customer types`} icon={<IconNetwork size={18} />} />
        <KPICard label="Total lifetime value" value={formatCurrencyCompact(totalLTV)} caption="Across all accounts" icon={<IconMoney size={18} />} />
        <KPICard label="At-risk accounts" value={String(atRisk)} caption="Order frequency dropping" icon={<IconWarning size={18} />} alertLabel={atRisk > 0 ? "Review these accounts" : undefined} />
      </div>
      <div className="charts-row" style={{ display: "grid", gap: 16, marginBottom: 16 }}>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}><CardHeader title="Lifetime value by segment" action={<InfoTooltip text="Lifetime value = total revenue from all orders a customer has placed since joining, including orders on the books today. Figures in ₱ millions." />} /></div>
          <div style={{ padding: "0 20px 20px", height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bySeg.map((s) => ({ ...s, m: Math.round((s.ltv / 1_000_000) * 10) / 10 }))} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barSize={18}>
                <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} horizontal={false} />
                <XAxis type="number" tick={chartTheme.axisTick} axisLine={false} tickLine={false} />
                <YAxis type="category" dataKey="segment" width={80} tick={{ ...chartTheme.axisTick, fill: color.gfa800 }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(v: unknown) => `₱${v}M`} contentStyle={chartTheme.tooltipContentStyle} />
                <Bar dataKey="m" name="Lifetime value" radius={[0, 4, 4, 0]}>{bySeg.map((_, i) => <Cell key={i} fill={RAMP[i]} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}><CardHeader title="Customers by type" subtitle="Number of accounts" /></div>
          <div style={{ padding: "0 20px 20px", display: "flex", alignItems: "center", gap: 14 }}>
            <div style={{ width: 150, height: 150, flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byType} dataKey="value" innerRadius={44} outerRadius={70} strokeWidth={2} stroke={color.white}>{byType.map((_, i) => <Cell key={i} fill={RAMP[i]} />)}</Pie>
                  <Tooltip contentStyle={chartTheme.tooltipContentStyle} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {byType.map((d, i) => (
                <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ width: 10, height: 10, borderRadius: 2, background: RAMP[i], flexShrink: 0 }} />
                  <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa800, flex: 1 }}>{d.name}</span>
                  <span style={{ fontFamily: font.serif, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{d.value}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
      <Card>
        <CardHeader title="Segment breakdown" subtitle="Where the value sits, and where it's at risk" />
        <Table columns={segColumns} rows={segRows} pageSize={8} />
      </Card>
    </div>
  );
}

// ─── Main module ────────────────────────────────────────────────────────

type SubView = "customers" | "orders" | "consults" | "segments";

export default function Sales({ userName = "Anika Kowalski" }: { userName?: string }) {
  const { customers, orders, consultations } = useStore();
  const [subView, setSubView] = useState<SubView>("customers");
  const [custView, setCustView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<CustomerType | "">("");
  const [filterSeg, setFilterSeg] = useState<Segment | "">("");
  const [customerId, setCustomerId] = useState<number | null>(null);
  const [orderFor, setOrderFor] = useState<{ customerId?: number } | null>(null);
  const [bookFor, setBookFor] = useState<{ customerId?: number } | null>(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderFilter, setOrderFilter] = useState<OrderStatus | "all">("all");
  const [orderId, setOrderId] = useState<number | null>(null);
  const toast = useToast();

  const filteredCustomers = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter((c) => (!q || c.name.toLowerCase().includes(q) || c.contactPerson.toLowerCase().includes(q)) && (!filterType || c.type === filterType) && (!filterSeg || c.segment === filterSeg));
  }, [customers, search, filterType, filterSeg]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.toLowerCase();
    return orders.filter((o) => (!q || o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q)) && (orderFilter === "all" || o.status === orderFilter));
  }, [orders, orderSearch, orderFilter]);

  const selectedCustomer = customerId !== null ? customers.find((c) => c.id === customerId) ?? null : null;
  const selectedOrder = orderId !== null ? orders.find((o) => o.id === orderId) ?? null : null;
  const openOrders = orders.filter((o) => o.status !== "Paid").length;
  const inProd = orders.filter((o) => o.status === "In Production").length;
  const upcomingConsults = consultations.filter((c) => c.status === "Scheduled" && c.date >= daysFromToday(0)).length;

  const customerColumns: Column<Customer>[] = [
    { key: "name", label: "Customer", sortable: true, sortValue: (c) => c.name.toLowerCase(), render: (c) => (<div><div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{c.name}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{c.contactPerson}</div></div>) },
    { key: "type", label: "Type", sortable: true, sortValue: (c) => c.type, render: (c) => <Tag label={c.type} /> },
    { key: "tier", label: "Trade tier", sortable: true, sortValue: (c) => c.tier ?? "", render: (c) => (c.tier ? c.tier : <span style={{ color: color.gfa200 }}>Retail</span>) },
    { key: "seg", label: "Segment", sortable: true, sortValue: (c) => c.segment, render: (c) => <Badge label={c.segment} tone={segmentTone(c.segment)} /> },
    { key: "terms", label: "Credit terms", render: (c) => c.creditTerms },
    { key: "ltv", label: "Lifetime value", sortable: true, sortValue: (c) => customerStats(c, orders).lifetimeValue, render: (c) => <span style={{ fontFamily: font.serif, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(customerStats(c, orders).lifetimeValue)}</span> },
    { key: "orders", label: "Orders", sortable: true, sortValue: (c) => customerStats(c, orders).totalOrders, render: (c) => customerStats(c, orders).totalOrders },
    { key: "avg", label: "Avg order", sortable: true, sortValue: (c) => customerStats(c, orders).avgOrder, render: (c) => formatCurrency(customerStats(c, orders).avgOrder) },
  ];

  const orderColumns: Column<SalesOrder>[] = [
    { key: "no", label: "Order", sortable: true, sortValue: (o) => o.orderNumber, render: (o) => (<div><div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 600, color: color.gfa800 }}>{o.orderNumber}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{formatDate(o.date)}</div></div>) },
    { key: "cust", label: "Customer", sortable: true, sortValue: (o) => o.customerName.toLowerCase(), render: (o) => o.customerName },
    { key: "items", label: "Items", render: (o) => (<div><div style={{ fontSize: 12.5 }}>{o.items.length} product{o.items.length > 1 ? "s" : ""}{hasMto(o) ? " · incl. made to order" : ""}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{formatNumber(orderUnits(o))} units</div></div>) },
    { key: "total", label: "Total", sortable: true, sortValue: (o) => orderTotal(o), render: (o) => <span style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(orderTotal(o))}</span> },
    { key: "delivery", label: "Delivery", sortable: true, sortValue: (o) => o.deliveryDate, render: (o) => <DeliveryCell o={o} /> },
    { key: "status", label: "Status", sortable: true, sortValue: (o) => o.status, render: (o) => <Badge label={o.status} tone={orderStatusTone(o.status)} /> },
  ];

  const STATUS_FILTERS: OrderStatus[] = ["Pending", "Confirmed", "In Production", "Ready", "Delivered", "Paid"];

  return (
    <div>
      <PageHeader
        title="Sales & Customers"
        description={`${customers.length} customers · ${openOrders} open orders · ${inProd} in production · ${upcomingConsults} consultation${upcomingConsults !== 1 ? "s" : ""} booked`}
        action={<Button icon={<IconPlus size={13} />} onClick={() => setOrderFor({})}>New Order</Button>}
      />

      <div style={{ marginBottom: 20 }}>
        <Tabs
          tabs={[
            { id: "customers", label: "Customer Directory", count: customers.length },
            { id: "orders", label: "Sales Orders", count: orders.length },
            { id: "consults", label: "Design Consultations", count: upcomingConsults },
            { id: "segments", label: "Segmentation" },
          ]}
          active={subView}
          onChange={setSubView}
        />
      </div>

      {subView === "customers" && (
        <div>
          <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
            <FilterBar>
              <SearchInput value={search} onChange={setSearch} placeholder="Search customers or contacts…" />
              <Select value={filterType} onChange={(v) => setFilterType(v as CustomerType | "")} options={[{ value: "", label: "All Types" }, ...CUSTOMER_TYPES.map((t) => ({ value: t, label: t }))]} />
              <Select value={filterSeg} onChange={(v) => setFilterSeg(v as Segment | "")} options={[{ value: "", label: "All Segments" }, ...SEGMENTS.map((s) => ({ value: s, label: s }))]} />
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10 }}>
                <ExportButton what="customer list" />
                <SegmentedControl value={custView} onChange={setCustView} options={[{ value: "grid", label: "Cards" }, { value: "table", label: "Table" }]} />
              </div>
            </FilterBar>
          </Card>
          {filteredCustomers.length === 0 ? (
            <Card><EmptyState icon={<IconSales size={28} />} message="No customers match your filters." /></Card>
          ) : custView === "grid" ? (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))", gap: 16 }}>
              {filteredCustomers.map((c) => <CustomerCard key={c.id} customer={c} orders={orders} onClick={() => setCustomerId(c.id)} />)}
            </div>
          ) : (
            <Card><Table columns={customerColumns} rows={filteredCustomers} onRowClick={(c) => setCustomerId(c.id)} pageSize={8} /></Card>
          )}
        </div>
      )}

      {subView === "orders" && (
        <div>
          <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
            <FilterBar>
              <SearchInput value={orderSearch} onChange={setOrderSearch} placeholder="Search by order number or customer…" />
              <SegmentedControl value={orderFilter} onChange={setOrderFilter} options={[{ value: "all" as const, label: `All (${orders.length})` }, ...STATUS_FILTERS.map((s) => ({ value: s, label: `${s} (${orders.filter((o) => o.status === s).length})` }))]} />
              <div style={{ marginLeft: "auto" }}><ExportButton what="sales orders" /></div>
            </FilterBar>
          </Card>
          <Card><Table columns={orderColumns} rows={filteredOrders} onRowClick={(o) => setOrderId(o.id)} pageSize={8} emptyMessage="No orders match." /></Card>
        </div>
      )}

      {subView === "consults" && <Consultations userName={userName} onBook={() => setBookFor({})} onOrder={(id) => setOrderFor({ customerId: id })} />}
      {subView === "segments" && <Segmentation customers={customers} orders={orders} />}

      {selectedCustomer && (
        <CustomerDrawer
          customer={selectedCustomer}
          orders={orders}
          consultations={consultations}
          userName={userName}
          onClose={() => setCustomerId(null)}
          onCreateOrder={() => { setCustomerId(null); setOrderFor({ customerId: selectedCustomer.id }); }}
          onBook={() => { setCustomerId(null); setBookFor({ customerId: selectedCustomer.id }); }}
        />
      )}
      {selectedOrder && <OrderDrawer order={selectedOrder} userName={userName} onClose={() => setOrderId(null)} />}
      {orderFor && <OrderModal initialCustomerId={orderFor.customerId} userName={userName} onClose={() => setOrderFor(null)} onSave={(o) => { setOrderFor(null); setSubView("orders"); toast(`✓ ${o.orderNumber} created${hasMto(o) ? ". Confirm it to send the made-to-order pieces to production" : ""}`); }} />}
      {bookFor && <BookingModal initialCustomerId={bookFor.customerId} userName={userName} onClose={() => setBookFor(null)} onSave={(c) => { setBookFor(null); setSubView("consults"); toast(`✓ Consultation booked with ${c.designer} on ${formatDate(c.date)}`); }} />}
    </div>
  );
}
