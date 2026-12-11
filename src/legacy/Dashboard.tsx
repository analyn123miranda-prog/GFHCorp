// Furniture & Decor Dashboard — every number, chart, alert and feed item is
// derived from the same data the modules use (sales ledger, stock by location,
// sales orders, purchase orders, consultations), so the dashboard can never
// contradict them. The Stock & Production Alerts panel and the made-to-order
// production and delivery panels are this division's named dashboard functions.
import { useMemo, useState, type ReactNode } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, Cell, PieChart, Pie } from "recharts";
import { color, font } from "./design-system/tokens";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatDate, formatDateLong, formatRelativeTime } from "./design-system/format";
import { Card, CardHeader, KPICard, Badge, Tag, PageHeader, SegmentedControl } from "./design-system/primitives";
import { IconInventory, IconWarning, IconMoney, IconReports, IconAssembly, IconNetwork } from "./design-system/icons";
import { Avatar } from "./design-system/account";
import { CATEGORIES } from "./data/catalog";
import { buildLedger, dateKey } from "./data/ledger";
import { daysUntil } from "./data/dates";
import { useStore, type StoreState } from "./data/store";
import { buildAlerts, delayedProduction, inProduction, productionLateDays, reorderSuggestions, stockValue, type Alert } from "./data/selectors";
import { promisedReady, orderUnits, type SalesOrder } from "./data/sales";

type Range = "1D" | "7D" | "30D";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const DONUT_COLORS = [color.gfa800, color.gfa500, color.gfa300, color.gfa200, color.gfa100, color.gfa50];
const initialsOf = (name: string) => name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

// ─── Tooltips ──────────────────────────────────────────────────────────

function tooltipBox(children: ReactNode) {
  return (
    <div style={{ background: color.white, border: `1px solid ${color.gfa100}`, borderRadius: 8, padding: "10px 14px", fontFamily: font.sans, fontSize: 12, boxShadow: "0 4px 12px rgba(8,81,156,0.12)" }}>
      {children}
    </div>
  );
}

function SalesTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name: string; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return tooltipBox(
    <>
      <div style={{ fontWeight: 600, color: color.gfa800, marginBottom: 6 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>
          <span style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, display: "inline-block" }} />
          <span style={{ color: "#666" }}>{p.name === "cur" ? "This period" : "Prior period"}:</span>
          <span style={{ fontWeight: 600, color: color.gfa800 }}>{formatCurrency(p.value)}</span>
        </div>
      ))}
    </>
  );
}

type TopRow = { name: string; units: number; uom: string; revenue: number };

function BarTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: TopRow }> }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return tooltipBox(
    <div style={{ maxWidth: 220 }}>
      <div style={{ fontWeight: 600, color: color.gfa800, marginBottom: 4, lineHeight: 1.4 }}>{d.name}</div>
      <div style={{ color: "#666" }}>
        Revenue: <b style={{ color: color.gfa800 }}>{formatCurrency(d.revenue)}</b>
      </div>
      <div style={{ color: "#666" }}>
        Sold: <b style={{ color: color.gfa800 }}>{formatNumber(d.units)} {d.uom}</b>
      </div>
    </div>
  );
}

type DonutRow = { name: string; value: number; pct: number };

function DonutTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: DonutRow }> }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return tooltipBox(
    <>
      <div style={{ fontWeight: 600, color: color.gfa800 }}>{d.name}</div>
      <div style={{ color: "#666" }}>
        {formatCurrency(d.value)} at cost ({d.pct}%)
      </div>
    </>
  );
}

// ─── Derived data ────────────────────────────────────────────────────────

function useDashboardData() {
  const store = useStore();
  const today = useMemo(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);
  const ledger = useMemo(() => buildLedger(today), [today]);

  const revenueByDay = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of ledger) m.set(r.date, (m.get(r.date) ?? 0) + r.revenue);
    return m;
  }, [ledger]);

  const dayRevenue = (d: Date) => revenueByDay.get(dateKey(d)) ?? 0;

  const topProducts = useMemo(() => {
    const from = dateKey(addDays(today, -29));
    const m = new Map<number, { revenue: number; units: number }>();
    for (const r of ledger) {
      if (r.date < from) continue;
      const e = m.get(r.productId) ?? { revenue: 0, units: 0 };
      e.revenue += r.revenue;
      e.units += r.units;
      m.set(r.productId, e);
    }
    return [...m.entries()]
      .map(([id, v]): TopRow => {
        const p = store.products.find((x) => x.id === id);
        return { name: p?.name ?? `Product ${id}`, units: v.units, uom: "units", revenue: v.revenue };
      })
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [ledger, today, store.products]);

  return { today, store, dayRevenue, topProducts };
}

// ─── KPI row ───────────────────────────────────────────────────────────

const change = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : undefined);

function KPIRow({ store, todayRevenue, yesterdayRevenue }: { store: StoreState; todayRevenue: number; yesterdayRevenue: number }) {
  const active = store.products.filter((p) => p.status === "Active").length;
  const low = reorderSuggestions(store.products, store.levels, store.orders, store.pos).length;
  const pendingPOs = store.pos.filter((p) => p.status === "Draft" || p.status === "Sent" || p.status === "Confirmed").length;
  const prod = inProduction(store.orders);
  const delayed = delayedProduction(store.orders);
  const atRisk = store.customers.filter((c) => c.segment === "At Risk").length;

  return (
    <div className="grid-kpi" style={{ display: "grid", gap: 16, marginBottom: 24 }}>
      <KPICard label="Active SKUs" value={formatNumber(active)} caption={`Across ${CATEGORIES.length} categories`} icon={<IconInventory size={18} />} />
      <KPICard label="Low Stock Items" value={String(low)} caption="Below reorder level" icon={<IconWarning size={18} />} alertLabel={low > 0 ? "Requires attention" : undefined} />
      <KPICard label="Today's Sales Revenue" value={formatCurrency(todayRevenue)} deltaPct={change(todayRevenue, yesterdayRevenue)} caption={`vs ${formatCurrency(yesterdayRevenue)} yesterday`} icon={<IconMoney size={18} />} />
      <KPICard label="Pending Purchase Orders" value={String(pendingPOs)} caption="Draft, sent or confirmed, not yet received" icon={<IconReports size={18} />} />
      <KPICard
        label="Custom Orders in Production"
        value={String(prod.length)}
        caption={delayed.length > 0 ? `${delayed.length} past the promised date` : prod.length > 0 ? "All on schedule" : "No made-to-order jobs open"}
        icon={<IconAssembly size={18} />}
        alertLabel={delayed.length > 0 ? "Requires attention" : undefined}
        info="Sales orders with made-to-order pieces that the workshop is still building."
      />
      <KPICard label="Active Customers" value={String(store.customers.length)} caption={atRisk > 0 ? `${atRisk} at risk of lapsing` : "All accounts healthy"} icon={<IconNetwork size={18} />} />
    </div>
  );
}

// ─── Charts ────────────────────────────────────────────────────────────

function SalesChart({ range, today, dayRevenue }: { range: Range; today: Date; dayRevenue: (d: Date) => number }) {
  const data = useMemo(() => {
    const n = range === "7D" ? 7 : 30;
    return Array.from({ length: n }, (_, i) => {
      const d = addDays(today, -(n - 1) + i);
      return { d: `${d.getDate()} ${MONTHS[d.getMonth()]}`, cur: dayRevenue(d), prev: dayRevenue(addDays(d, -n)) };
    });
  }, [range, today, dayRevenue]);

  if (range === "1D") {
    const bars = [
      { d: "Yesterday", v: dayRevenue(addDays(today, -1)) },
      { d: "Today", v: dayRevenue(today) },
    ];
    return (
      <div style={{ height: 260 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={bars} margin={{ top: 4, right: 12, left: 4, bottom: 0 }} barSize={64}>
            <CartesianGrid strokeDasharray="3 3" stroke={color.gfa50} vertical={false} />
            <XAxis dataKey="d" tick={{ fontFamily: font.sans, fontSize: 12, fill: color.gfa800 }} axisLine={false} tickLine={false} />
            <YAxis tickFormatter={(v: number) => formatCurrencyCompact(v)} tick={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa200 }} axisLine={false} tickLine={false} width={52} />
            <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={{ fontFamily: font.sans, fontSize: 12, borderRadius: 8, border: `1px solid ${color.gfa100}` }} />
            <Bar dataKey="v" name="Revenue" radius={[4, 4, 0, 0]}>
              <Cell fill={color.gfa300} />
              <Cell fill={color.gfa800} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  return (
    <div style={{ height: 260 }}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={color.gfa50} vertical={false} />
          <XAxis dataKey="d" tick={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa200 }} axisLine={false} tickLine={false} interval={range === "30D" ? 5 : 0} />
          <YAxis tickFormatter={(v: number) => formatCurrencyCompact(v)} tick={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa200 }} axisLine={false} tickLine={false} width={52} />
          <Tooltip content={<SalesTooltip />} />
          <Legend wrapperStyle={{ fontFamily: font.sans, fontSize: 12, paddingTop: 8 }} formatter={(v: string) => <span style={{ color: color.gfa800 }}>{v === "cur" ? "This period" : "Prior period"}</span>} />
          <Line type="monotone" dataKey="cur" name="cur" stroke={color.gfa800} strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: color.gfa800, strokeWidth: 0 }} />
          <Line type="monotone" dataKey="prev" name="prev" stroke={color.gfa300} strokeWidth={1.8} strokeDasharray="4 3" dot={false} activeDot={{ r: 4, fill: color.gfa300, strokeWidth: 0 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function TopProductsChart({ data }: { data: TopRow[] }) {
  return (
    <div style={{ height: 224 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }} barSize={16}>
          <CartesianGrid strokeDasharray="3 3" stroke={color.gfa50} horizontal={false} />
          <XAxis type="number" tickFormatter={(v: number) => formatCurrencyCompact(v)} tick={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa200 }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={170} tick={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa800 }} axisLine={false} tickLine={false} tickFormatter={(v: string) => (v.length > 24 ? v.slice(0, 23) + "…" : v)} />
          <Tooltip content={<BarTooltip />} />
          <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
            {data.map((_, i) => (
              <Cell key={i} fill={DONUT_COLORS[i]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function StockValueDonut({ store }: { store: StoreState }) {
  const [active, setActive] = useState<number | null>(null);
  const rows = useMemo(() => {
    const totals = CATEGORIES.map((c) => ({ name: c, value: store.products.filter((p) => p.category === c).reduce((s, p) => s + stockValue(p, store.levels), 0) })).filter((r) => r.value > 0);
    const sum = totals.reduce((s, r) => s + r.value, 0);
    return { list: totals.sort((a, b) => b.value - a.value).map((r): DonutRow => ({ ...r, pct: sum ? Math.round((r.value / sum) * 100) : 0 })), sum };
  }, [store.products, store.levels]);
  const data = rows.list;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
      <div style={{ position: "relative", width: 180, height: 180, flexShrink: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={54} outerRadius={82} dataKey="value" onMouseEnter={(_: unknown, i: number) => setActive(i)} onMouseLeave={() => setActive(null)} strokeWidth={2} stroke={color.white}>
              {data.map((_, i) => (
                <Cell key={i} fill={DONUT_COLORS[i % DONUT_COLORS.length]} opacity={active === null || active === i ? 1 : 0.45} />
              ))}
            </Pie>
            <Tooltip content={<DonutTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
          <span style={{ fontFamily: font.serif, fontSize: 21, fontWeight: 700, color: color.gfa800, lineHeight: 1 }}>{active !== null ? data[active].pct + "%" : formatCurrencyCompact(rows.sum)}</span>
          <span style={{ fontFamily: font.sans, fontSize: 10, color: color.gfa300, marginTop: 2 }}>{active !== null ? data[active].name.split(" ")[0] : "Stock at cost"}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1, minWidth: 0 }}>
        {data.map((d, i) => (
          <div key={d.name} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", borderRadius: 6, padding: "4px 8px", background: active === i ? color.gfa50 : "transparent" }}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: DONUT_COLORS[i % DONUT_COLORS.length], flexShrink: 0 }} />
            <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa800, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{d.name}</span>
            <span style={{ fontFamily: font.serif, fontSize: 13, fontWeight: 600, color: color.gfa800, flexShrink: 0 }}>{d.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Stock & production alerts (selector layer: data/selectors.ts) ───────

function AlertsPanel({ alerts }: { alerts: Alert[] }) {
  if (alerts.length === 0) {
    return <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, padding: "28px 20px", textAlign: "center" }}>No stock, production or delivery alerts. Everything is within its limits.</div>;
  }
  return (
    <div style={{ maxHeight: 340, overflowY: "auto" }}>
      {alerts.map((a, i) => (
        <div
          key={a.id}
          style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "13px 20px", borderBottom: i < alerts.length - 1 ? `1px solid ${color.gfa50}` : "none" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = color.gfa50)}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <span style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 5, flexShrink: 0, background: a.severity === "red" ? color.statusRed : color.statusAmber }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 2 }}>
              <span style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 500, color: color.gfa800 }}>{a.title}</span>
              <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{a.ref}</span>
            </div>
            <p style={{ fontFamily: font.sans, fontSize: 12, color: "#555", lineHeight: 1.5, margin: 0 }}>{a.note}</p>
          </div>
          <Badge label={a.label} tone={a.severity} />
        </div>
      ))}
    </div>
  );
}

// ─── Recent activity (movements, orders, POs, bookings and live events) ─────

type Activity = { id: string; type: "order" | "stock" | "po" | "consult" | "damage" | "product"; text: string; user: string; at: string };

const TYPE_LABEL: Record<Activity["type"], string> = { order: "Order", stock: "Stock", po: "Purchase Order", consult: "Consultation", damage: "Damage", product: "Product" };
const TYPE_TONE: Record<Activity["type"], "green" | "amber" | "red" | "neutral"> = { order: "neutral", stock: "green", po: "neutral", consult: "neutral", damage: "red", product: "neutral" };
const EVENT_TYPE: Record<string, Activity["type"]> = { Order: "order", Stock: "stock", "Purchase Order": "po", Consultation: "consult", Product: "product" };

// Seed records have ids below 5000; anything created while the app is in use is
// covered by the store's live events, so it is not listed twice.
const SEEDED = (id: number) => id < 5000;

function buildActivity(store: StoreState): Activity[] {
  const out: Activity[] = [];
  for (const m of store.movements) {
    if (!SEEDED(m.id) || m.type === "Sold" || m.type === "Transferred") continue;
    const p = store.products.find((x) => x.id === m.productId);
    if (!p) continue;
    const at = m.date.replace(" ", "T");
    if (m.type === "Received") out.push({ id: `m${m.id}`, type: "stock", text: `${formatNumber(m.qty)} × ${p.name} received: ${m.note}`, user: m.user, at });
    else if (m.type === "Adjusted") out.push({ id: `m${m.id}`, type: "stock", text: `Stock adjustment: ${m.qty > 0 ? "+" : "−"}${formatNumber(Math.abs(m.qty))} ${p.name}`, user: m.user, at });
    else out.push({ id: `m${m.id}`, type: "damage", text: `${formatNumber(Math.abs(m.qty))} × ${p.name} ${m.type === "Damaged" ? "written off as damaged" : "returned to supplier"}: ${m.note}`, user: m.user, at });
  }
  for (const o of store.orders) {
    if (!SEEDED(o.id)) continue;
    out.push({ id: `o${o.id}`, type: "order", text: `Order ${o.orderNumber} ${o.status.toLowerCase()}: ${formatNumber(orderUnits(o))} units for ${o.customerName}`, user: o.rep, at: `${o.deliveredOn ?? o.date}T10:00` });
  }
  for (const p of store.pos) {
    if (!SEEDED(p.id)) continue;
    out.push({ id: `p${p.id}`, type: "po", text: `${p.poNumber} ${p.status.toLowerCase()}: ${p.supplierName}, ${p.items.length} product${p.items.length > 1 ? "s" : ""}${p.orderRef ? ` (production for ${p.orderRef})` : ""}`, user: p.createdBy, at: `${p.createdDate}T08:30` });
  }
  for (const c of store.consultations) {
    if (!SEEDED(c.id) || c.status === "Scheduled") continue;
    out.push({ id: `c${c.id}`, type: "consult", text: `Consultation ${c.status.toLowerCase()}: ${c.customerName} with ${c.designer}`, user: c.createdBy, at: `${c.date}T${c.time}` });
  }
  for (const e of store.events) out.push({ id: `e${e.id}`, type: EVENT_TYPE[e.category] ?? "order", text: e.text, user: e.user, at: e.at });
  return out.filter((a) => new Date(a.at).getTime() <= Date.now() + 86_400_000).sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 10);
}

function ActivityFeed({ items }: { items: Activity[] }) {
  return (
    <div style={{ maxHeight: 400, overflowY: "auto" }}>
      {items.map((a, i) => (
        <div
          key={a.id}
          style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "12px 20px", borderBottom: i < items.length - 1 ? `1px solid ${color.gfa50}` : "none" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = color.gfa50)}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
        >
          <Avatar initials={initialsOf(a.user)} size={28} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 3 }}>
              <Badge label={TYPE_LABEL[a.type]} tone={TYPE_TONE[a.type]} />
            </div>
            <p style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa800, lineHeight: 1.5, margin: 0 }}>{a.text}</p>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
              <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{a.user}</span>
              <span style={{ color: color.gfa100 }}>·</span>
              <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa200 }}>{formatRelativeTime(a.at)}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Made-to-order production and delivery schedule ──────────────────────

function ProductionPanel({ orders }: { orders: SalesOrder[] }) {
  const jobs = inProduction(orders).sort((a, b) => ((promisedReady(a) ?? "") < (promisedReady(b) ?? "") ? -1 : 1));
  if (jobs.length === 0) return <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, padding: "28px 20px", textAlign: "center" }}>No made-to-order jobs in production.</div>;
  return (
    <div style={{ maxHeight: 300, overflowY: "auto" }}>
      {jobs.map((o, i) => {
        const late = productionLateDays(o);
        const due = promisedReady(o);
        return (
          <div key={o.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "13px 20px", borderBottom: i < jobs.length - 1 ? `1px solid ${color.gfa50}` : "none" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 5, flexShrink: 0, background: late > 0 ? color.statusRed : color.statusGreen }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 500, color: color.gfa800 }}>{o.orderNumber} · {o.customerName}</div>
              <p style={{ fontFamily: font.sans, fontSize: 12, color: "#555", lineHeight: 1.5, margin: "2px 0 0" }}>
                {o.items.filter((l) => l.madeToOrder).map((l) => `${l.qty}× ${l.productName}`).join(", ")}. Promised {due ? formatDate(due) : "—"}.
              </p>
            </div>
            <Badge label={late > 0 ? `${late} day${late > 1 ? "s" : ""} late` : `${Math.max(0, due ? daysUntil(due) : 0)} days left`} tone={late > 0 ? "red" : "neutral"} />
          </div>
        );
      })}
    </div>
  );
}

function DeliveryPanel({ orders }: { orders: SalesOrder[] }) {
  const due = orders
    .filter((o) => o.status !== "Delivered" && o.status !== "Paid" && daysUntil(o.deliveryDate) <= 7)
    .sort((a, b) => (a.deliveryDate < b.deliveryDate ? -1 : 1));
  if (due.length === 0) return <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, padding: "28px 20px", textAlign: "center" }}>No deliveries scheduled in the next 7 days.</div>;
  return (
    <div style={{ maxHeight: 300, overflowY: "auto" }}>
      {due.map((o, i) => {
        const d = daysUntil(o.deliveryDate);
        const overdue = d < 0 && o.status === "Ready";
        return (
          <div key={o.id} style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "13px 20px", borderBottom: i < due.length - 1 ? `1px solid ${color.gfa50}` : "none" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", marginTop: 5, flexShrink: 0, background: overdue ? color.statusRed : d <= 1 ? color.statusAmber : color.gfa300 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 500, color: color.gfa800 }}>{o.orderNumber} · {o.customerName}</div>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 3 }}>
                <Tag label={o.deliveryMethod === "Customer Pickup" ? "Pickup" : o.zone} />
                {o.assembly && <Tag label="Assembly" />}
                {o.installation && <Tag label="Installation" />}
                <Tag label={o.status} />
              </div>
            </div>
            <span style={{ fontFamily: font.sans, fontSize: 12, color: overdue ? color.statusRed : color.gfa300, fontWeight: overdue ? 600 : 400, flexShrink: 0 }}>{d === 0 ? "Today" : d === 1 ? "Tomorrow" : formatDate(o.deliveryDate)}</span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Main ──────────────────────────────────────────────────────────────

export default function Dashboard() {
  const [range, setRange] = useState<Range>("30D");
  const { today, store, dayRevenue, topProducts } = useDashboardData();
  const alerts = useMemo(() => buildAlerts(store.products, store.levels, store.orders, store.pos), [store.products, store.levels, store.orders, store.pos]);
  const activity = useMemo(() => buildActivity(store), [store]);
  const rangeLabel = range === "1D" ? "Today" : range === "7D" ? "Last 7 Days" : "Last 30 Days";
  const dueSoon = store.orders.filter((o) => o.status !== "Delivered" && o.status !== "Paid" && daysUntil(o.deliveryDate) <= 7).length;
  const delayed = delayedProduction(store.orders).length;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={`${formatDateLong(new Date())} — Furniture & Decor Division overview`}
        action={
          <SegmentedControl
            value={range}
            onChange={setRange}
            options={[
              { value: "1D", label: "Today" },
              { value: "7D", label: "7 Days" },
              { value: "30D", label: "30 Days" },
            ]}
          />
        }
      />

      <KPIRow store={store} todayRevenue={dayRevenue(today)} yesterdayRevenue={dayRevenue(addDays(today, -1))} />

      <div className="charts-row" style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 16, marginBottom: 16 }}>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title={`Sales Revenue — ${rangeLabel}`} action={<span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{range === "1D" ? "₱, today vs yesterday" : "₱, this period vs prior period"}</span>} />
          </div>
          <div style={{ padding: "0 20px 20px" }}>
            <SalesChart range={range} today={today} dayRevenue={dayRevenue} />
          </div>
        </Card>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Stock Value by Category" subtitle="Units on hand at cost price" />
          </div>
          <div style={{ padding: "0 20px 20px" }}>
            <StockValueDonut store={store} />
          </div>
        </Card>
      </div>

      <div style={{ marginBottom: 16 }}>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Top 5 Selling Products, Last 30 Days" action={<span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>by revenue</span>} />
          </div>
          <div style={{ padding: "0 20px 20px" }}>
            <TopProductsChart data={topProducts} />
          </div>
        </Card>
      </div>

      <div className="bottom-row" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", gap: 16, marginBottom: 16 }}>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Made-to-Order Production" action={<Badge label={delayed > 0 ? `${delayed} Delayed` : "On schedule"} tone={delayed > 0 ? "red" : "green"} />} />
          </div>
          <ProductionPanel orders={store.orders} />
        </Card>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Deliveries, Next 7 Days" action={<span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{dueSoon} scheduled</span>} />
          </div>
          <DeliveryPanel orders={store.orders} />
        </Card>
      </div>

      <div className="bottom-row" style={{ display: "grid", gridTemplateColumns: "minmax(0, 5fr) minmax(0, 7fr)", gap: 16 }}>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Stock & Production Alerts" action={<Badge label={`${alerts.filter((a) => a.severity === "red").length} Critical`} tone="red" />} />
          </div>
          <AlertsPanel alerts={alerts} />
        </Card>
        <Card padded={false}>
          <div style={{ padding: "20px 20px 0" }}>
            <CardHeader title="Recent Activity" action={<span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>Last 10 actions</span>} />
          </div>
          <ActivityFeed items={activity} />
        </Card>
      </div>
    </div>
  );
}
