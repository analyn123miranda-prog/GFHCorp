// Furniture & Decor Reports & Administration — sales performance with every
// figure derived from the deterministic ledger (change a filter and it all
// recomputes). F&D-specific: returns and damage-after-sale take the place of
// wastage, and the overview adds the Showroom / Trade / Online channel split,
// collection performance and the made-to-order share of revenue. Administration
// is the shared tab, with F&D seed data and notification options.
import { useMemo, useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, BarChart, Bar, Cell, LabelList, PieChart, Pie } from "recharts";
import { color, font, chartTheme } from "./design-system/tokens";
import { formatCurrency, formatCurrencyCompact, formatNumber, formatDate } from "./design-system/format";
import { Card, CardHeader, KPICard, PageHeader, Badge, Tabs, SegmentedControl, InfoTooltip, Sparkline, ExportButton, EmptyState } from "./design-system/primitives";
import { Table, type Column, SearchInput, FilterBar } from "./design-system/table";
import { Select } from "./design-system/inputs";
import { AdministrationTab, type AdminRole } from "./design-system/admin";
import { IconMoney, IconInventory, IconReports, IconWarning, IconTrendUp, IconTrendDown } from "./design-system/icons";
import { CATEGORIES, COLLECTIONS, type Category } from "./data/catalog";
import { buildLedger, dateKey, returnRateFor, CHANNELS, type Channel, type LedgerRow } from "./data/ledger";
import { ADMIN_USERS, AUDIT_SEED, NOTIFICATION_OPTIONS } from "./data/admin";
import { useStore } from "./data/store";

// ─── Period arithmetic (selector layer) ───────────────────────────────────

type DateRange = "7D" | "30D" | "90D" | "YTD";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const RANGE_LABEL: Record<DateRange, string> = { "7D": "Last 7 days", "30D": "Last 30 days", "90D": "Last 90 days", YTD: "Year to date" };

const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

function boundsFor(range: DateRange, today: Date) {
  if (range === "YTD") {
    return {
      start: new Date(today.getFullYear(), 0, 1),
      end: today,
      prevStart: new Date(today.getFullYear() - 1, 0, 1),
      prevEnd: new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()),
    };
  }
  const n = range === "7D" ? 7 : range === "30D" ? 30 : 90;
  const start = addDays(today, -(n - 1));
  const prevEnd = addDays(start, -1);
  return { start, end: today, prevStart: addDays(prevEnd, -(n - 1)), prevEnd };
}

type Bucket = { label: string; from: string; to: string };

function bucketsFor(range: DateRange, start: Date, end: Date): Bucket[] {
  const out: Bucket[] = [];
  if (range === "YTD") {
    for (let m = start.getMonth(); m <= end.getMonth(); m++) {
      const monthStart = new Date(start.getFullYear(), m, 1);
      const monthEnd = new Date(start.getFullYear(), m + 1, 0);
      const from = monthStart < start ? start : monthStart;
      const to = monthEnd > end ? end : monthEnd;
      out.push({ label: MONTHS[m], from: dateKey(from), to: dateKey(to) });
    }
    return out;
  }
  const n = range === "7D" ? 7 : range === "30D" ? 30 : 90;
  const size = range === "90D" ? 9 : 1;
  for (let i = 0; i < n / size; i++) {
    const from = addDays(start, i * size);
    const to = addDays(from, size - 1);
    out.push({ label: `${from.getDate()} ${MONTHS[from.getMonth()]}`, from: dateKey(from), to: dateKey(to) });
  }
  return out;
}

type Agg = { units: number; revenue: number; cost: number; returned: number; returnCost: number };
const zero = (): Agg => ({ units: 0, revenue: 0, cost: 0, returned: 0, returnCost: 0 });

function addTo(a: Agg, r: { units: number; revenue: number; cost: number; returned: number; returnCost: number }) {
  a.units += r.units;
  a.revenue += r.revenue;
  a.cost += r.cost;
  a.returned += r.returned;
  a.returnCost += r.returnCost;
}

function byDay(rows: LedgerRow[]): Map<string, Agg> {
  const m = new Map<string, Agg>();
  for (const r of rows) {
    let a = m.get(r.date);
    if (!a) {
      a = zero();
      m.set(r.date, a);
    }
    addTo(a, r);
  }
  return m;
}

function sumBuckets(days: Map<string, Agg>, buckets: Bucket[]): Agg[] {
  return buckets.map((b) => {
    const acc = zero();
    const [fy, fm, fd] = b.from.split("-").map(Number);
    for (let d = new Date(fy, fm - 1, fd); dateKey(d) <= b.to; d = addDays(d, 1)) {
      const a = days.get(dateKey(d));
      if (a) addTo(acc, a);
    }
    return acc;
  });
}

const total = (aggs: Agg[]): Agg => aggs.reduce((t, a) => (addTo(t, a), t), zero());
const pct = (n: number, d: number) => (d > 0 ? (n / d) * 100 : 0);
const round1 = (n: number) => Math.round(n * 10) / 10;
const change = (cur: number, prev: number) => (prev > 0 ? round1(((cur - prev) / prev) * 100) : undefined);

// ─── Chart tooltips ────────────────────────────────────────────────────

type TrendPoint = { label: string; prevLabel: string; cur: number; prev: number };

function TrendTooltip({ active, payload }: { active?: boolean; payload?: Array<{ payload: TrendPoint }> }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div style={{ ...chartTheme.tooltipContentStyle, background: color.white, padding: "10px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: color.gfa800 }} />
        <span style={{ color: color.gfa300 }}>{p.label}:</span>
        <b style={{ color: color.gfa800 }}>{formatCurrency(p.cur)}</b>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
        <span style={{ width: 8, height: 8, borderRadius: "50%", background: color.gfa300 }} />
        <span style={{ color: color.gfa300 }}>{p.prevLabel} (prior):</span>
        <b style={{ color: color.gfa800 }}>{formatCurrency(p.prev)}</b>
      </div>
    </div>
  );
}

const RAMP = [color.gfa800, color.gfa500, color.gfa300, color.gfa200, color.gfa100];

// ─── Reports tab ────────────────────────────────────────────────────────

type ReportView = "overview" | "products";

function ReportsTab() {
  const { products } = useStore();
  const mtoLeads = products.filter((p) => p.leadTimeWeeks).map((p) => p.leadTimeWeeks as [number, number]);
  const mtoWeeks = mtoLeads.length ? `${Math.min(...mtoLeads.map((l) => l[0]))}–${Math.max(...mtoLeads.map((l) => l[1]))} week` : "";
  const today = useMemo(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }, []);
  const ledger = useMemo(() => buildLedger(today), [today]);

  const [range, setRange] = useState<DateRange>("30D");
  const [category, setCategory] = useState<Category | "">("");
  const [channel, setChannel] = useState<Channel | "">("");
  const [view, setView] = useState<ReportView>("overview");
  const [productSearch, setProductSearch] = useState("");

  const b = useMemo(() => boundsFor(range, today), [range, today]);
  const curBuckets = useMemo(() => bucketsFor(range, b.start, b.end), [range, b]);
  const prevBuckets = useMemo(() => bucketsFor(range, b.prevStart, b.prevEnd), [range, b]);

  const filtered = useMemo(() => ledger.filter((r) => (!category || r.category === category) && (!channel || r.channel === channel)), [ledger, category, channel]);

  const days = useMemo(() => byDay(filtered), [filtered]);
  const cur = useMemo(() => sumBuckets(days, curBuckets), [days, curBuckets]);
  const prev = useMemo(() => sumBuckets(days, prevBuckets), [days, prevBuckets]);
  const curT = useMemo(() => total(cur), [cur]);
  const prevT = useMemo(() => total(prev), [prev]);

  // Rows inside each period, for category / product breakdowns
  const curRows = useMemo(() => filtered.filter((r) => r.date >= dateKey(b.start) && r.date <= dateKey(b.end)), [filtered, b]);
  const prevRows = useMemo(() => filtered.filter((r) => r.date >= dateKey(b.prevStart) && r.date <= dateKey(b.prevEnd)), [filtered, b]);

  const trend: TrendPoint[] = cur.map((a, i) => ({ label: curBuckets[i].label, prevLabel: prevBuckets[i]?.label ?? "", cur: a.revenue, prev: prev[i]?.revenue ?? 0 }));

  // KPI definitions — each metric knows how to compute itself from an Agg
  const metrics = [
    { key: "rev", label: "Revenue", icon: <IconMoney size={18} />, val: (a: Agg) => a.revenue, fmt: (n: number) => formatCurrencyCompact(n), info: "Units sold × selling price for the period: retail price for Showroom and Online sales, trade price for Trade sales.", lowerIsBetter: false },
    { key: "units", label: "Units sold", icon: <IconInventory size={18} />, val: (a: Agg) => a.units, fmt: (n: number) => formatNumber(n), info: "Pieces invoiced in the period, stocked and made-to-order together.", lowerIsBetter: false },
    { key: "profit", label: "Gross profit", icon: <IconReports size={18} />, val: (a: Agg) => a.revenue - a.cost, fmt: (n: number) => formatCurrencyCompact(n), info: "Revenue minus cost of goods sold (units × unit cost).", lowerIsBetter: false },
    { key: "margin", label: "Gross margin", icon: <IconTrendUp size={16} />, val: (a: Agg) => pct(a.revenue - a.cost, a.revenue), fmt: (n: number) => `${round1(n)}%`, info: "Gross profit ÷ revenue.", lowerIsBetter: false },
    { key: "returns", label: "Return & damage rate", icon: <IconWarning size={18} />, val: (a: Agg) => pct(a.returned, a.units), fmt: (n: number) => `${round1(n)}%`, info: "Pieces returned or found damaged after sale ÷ units sold. Lower is better.", lowerIsBetter: true },
    { key: "returncost", label: "Returns cost", icon: <IconMoney size={18} />, val: (a: Agg) => a.returnCost, fmt: (n: number) => formatCurrencyCompact(n), info: "Cost price of the pieces returned or damaged after sale in the period. This is the money lost to breakage, claims and returns.", lowerIsBetter: true },
  ];

  // Category breakdown (current period)
  const catRows = useMemo(() => {
    const m = new Map<string, { name: string; revenue: number; returnCost: number }>();
    for (const r of curRows) {
      const e = m.get(r.category) ?? { name: r.category, revenue: 0, returnCost: 0 };
      e.revenue += r.revenue;
      e.returnCost += r.returnCost;
      m.set(r.category, e);
    }
    return [...m.values()].sort((a, c) => c.revenue - a.revenue);
  }, [curRows]);

  // Channel and collection breakdowns (current period)
  const chanRows = useMemo(() => {
    const m = new Map<string, { name: string; revenue: number }>();
    for (const r of curRows) {
      const e = m.get(r.channel) ?? { name: r.channel, revenue: 0 };
      e.revenue += r.revenue;
      m.set(r.channel, e);
    }
    return [...m.values()].sort((a, c) => c.revenue - a.revenue);
  }, [curRows]);

  const collRows = useMemo(() => {
    const m = new Map<string, { name: string; revenue: number; units: number }>();
    for (const r of curRows) {
      const e = m.get(r.collection) ?? { name: r.collection, revenue: 0, units: 0 };
      e.revenue += r.revenue;
      e.units += r.units;
      m.set(r.collection, e);
    }
    return COLLECTIONS.map((c) => m.get(c)).filter((x): x is { name: string; revenue: number; units: number } => !!x).sort((a, c) => c.revenue - a.revenue);
  }, [curRows]);

  // Product performance rows
  const productRows = useMemo(() => {
    const curMap = new Map<number, Agg>();
    const prevMap = new Map<number, number>();
    for (const r of curRows) {
      const a = curMap.get(r.productId) ?? zero();
      addTo(a, r);
      curMap.set(r.productId, a);
    }
    for (const r of prevRows) prevMap.set(r.productId, (prevMap.get(r.productId) ?? 0) + r.revenue);
    return products.filter((p) => !category || p.category === category)
      .map((p) => {
        const a = curMap.get(p.id) ?? zero();
        const pd = byDay(filtered.filter((r) => r.productId === p.id));
        const spark = sumBuckets(pd, curBuckets).map((x) => x.units);
        return {
          id: p.id,
          name: p.name,
          sku: p.sku,
          category: p.category,
          units: a.units,
          revenue: a.revenue,
          margin: round1(pct(a.revenue - a.cost, a.revenue)),
          returnRate: returnRateFor(p.category),
          madeToOrder: p.fulfilment === "Made-to-Order",
          growth: change(a.revenue, prevMap.get(p.id) ?? 0),
          spark,
        };
      })
      .filter((r) => r.units > 0);
  }, [curRows, prevRows, filtered, category, curBuckets, products]);

  const insights = useMemo(() => {
    const out: string[] = [];
    if (catRows.length > 0 && curT.revenue > 0) out.push(`${catRows[0].name} is the largest category, at ${Math.round(pct(catRows[0].revenue, curT.revenue))}% of revenue.`);
    const movers = productRows.filter((r) => r.growth !== undefined).sort((a, c) => (c.growth ?? 0) - (a.growth ?? 0));
    if (movers.length > 0 && (movers[0].growth ?? 0) > 0) out.push(`${movers[0].name} grew fastest: revenue is up ${movers[0].growth}% on the prior period.`);
    const worstReturn = [...productRows].sort((a, c) => c.returnRate - a.returnRate)[0];
    if (worstReturn && worstReturn.returnRate > 3) out.push(`${worstReturn.name} has the highest return and damage rate (${worstReturn.returnRate}%). Fragile pieces benefit from double-boxing and a goods-in check before they leave the warehouse.`);
    const mtoRev = productRows.filter((r) => r.madeToOrder).reduce((t, r) => t + r.revenue, 0);
    if (curT.revenue > 0 && mtoRev > 0) out.push(`Made-to-order pieces brought in ${Math.round(pct(mtoRev, curT.revenue))}% of revenue, and each one waits on a ${mtoWeeks} workshop build, so the 50% deposit taken on confirmation protects cash flow.`);
    if (chanRows.length > 1) out.push(`${chanRows[0].name} is the strongest channel at ${Math.round(pct(chanRows[0].revenue, curT.revenue))}% of revenue.`);
    return out;
  }, [catRows, chanRows, curT, productRows]);

  const returnDonut = catRows.map((c) => ({ name: c.name, value: Math.round(c.returnCost) })).filter((c) => c.value > 0);
  const returnTotal = returnDonut.reduce((s, c) => s + c.value, 0);

  const periodText = `${formatDate(b.start)} – ${formatDate(b.end)}, compared with ${formatDate(b.prevStart)} – ${formatDate(b.prevEnd)}`;

  const productColumns: Column<(typeof productRows)[number]>[] = [
    { key: "name", label: "Product", sortable: true, sortValue: (r) => r.name.toLowerCase(), render: (r) => (<div><div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{r.name}</div><div style={{ fontSize: 11, color: color.gfa300 }}>{r.sku} · {r.category}</div></div>) },
    { key: "units", label: "Units", sortable: true, sortValue: (r) => r.units, render: (r) => formatNumber(r.units) },
    { key: "revenue", label: "Revenue", sortable: true, sortValue: (r) => r.revenue, render: (r) => <span style={{ fontFamily: font.serif, fontWeight: 700, color: color.gfa800 }}>{formatCurrency(r.revenue)}</span> },
    {
      key: "growth",
      label: "vs prior",
      sortable: true,
      sortValue: (r) => r.growth ?? -999,
      render: (r) =>
        r.growth === undefined ? (
          <span style={{ color: color.gfa200 }}>—</span>
        ) : (
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600, color: r.growth >= 0 ? color.statusGreen : color.statusRed }}>
            {r.growth >= 0 ? <IconTrendUp /> : <IconTrendDown />}
            {Math.abs(r.growth)}%
          </span>
        ),
    },
    { key: "margin", label: "Margin", sortable: true, sortValue: (r) => r.margin, render: (r) => `${r.margin}%` },
    {
      key: "returns",
      label: "Returns",
      sortable: true,
      sortValue: (r) => r.returnRate,
      render: (r) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span>{r.returnRate}%</span>
          {r.returnRate > 3 && <Badge label="High returns" tone="red" />}
        </div>
      ),
    },
    { key: "trend", label: "Units trend", render: (r) => <Sparkline data={r.spark} width={90} height={24} /> },
  ];

  const shownProducts = productRows.filter((r) => !productSearch || r.name.toLowerCase().includes(productSearch.toLowerCase()) || r.sku.toLowerCase().includes(productSearch.toLowerCase()));

  const noData = curT.units === 0;

  const hiddenTab = {
    position: "absolute" as const,
    left: 0,
    right: 0,
    visibility: "hidden" as const,
    pointerEvents: "none" as const,
    minWidth: 0,
  };

  return (
    <div style={{ position: "relative" }}>
      <Card style={{ marginBottom: 16, padding: "14px 16px" }}>
        <FilterBar>
          <SegmentedControl value={range} onChange={setRange} options={(["7D", "30D", "90D", "YTD"] as const).map((r) => ({ value: r, label: r }))} />
          <Select value={category} onChange={(v) => setCategory(v as Category | "")} options={[{ value: "", label: "All Categories" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
          <Select value={channel} onChange={(v) => setChannel(v as Channel | "")} options={[{ value: "", label: "All Sales Channels" }, ...CHANNELS.map((c) => ({ value: c, label: c }))]} />
          <div style={{ marginLeft: "auto" }}>
            <ExportButton what="report" />
          </div>
        </FilterBar>
        <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>
          <strong style={{ color: color.gfa800 }}>{RANGE_LABEL[range]}</strong> · {periodText} · figures in ₱
        </div>
      </Card>

      <div style={{ marginBottom: 18 }}>
        <Tabs tabs={[{ id: "overview", label: "Overview" }, { id: "products", label: "Product Performance", count: productRows.length }]} active={view} onChange={setView} />
      </div>

      {noData ? (
        <Card><EmptyState icon={<IconReports size={28} />} message="No sales in this period for the selected filters." /></Card>
      ) : view === "overview" ? (
        <div>
          <div className="grid-kpi" style={{ display: "grid", gap: 16, marginBottom: 20 }}>
            {metrics.map((m) => {
              const c = m.val(curT);
              const p = m.val(prevT);
              return (
                <KPICard
                  key={m.key}
                  label={m.label}
                  value={m.fmt(c)}
                  deltaPct={change(c, p)}
                  caption={`vs ${m.fmt(p)} prior`}
                  icon={m.icon}
                  info={m.info}
                  lowerIsBetter={m.lowerIsBetter}
                  spark={cur.map((a) => m.val(a))}
                />
              );
            })}
          </div>

          <div className="charts-row" style={{ display: "grid", gap: 16, marginBottom: 16 }}>
            <Card padded={false}>
              <div style={{ padding: "20px 20px 0" }}>
                <CardHeader title="Revenue trend" subtitle={`${range === "YTD" ? "Monthly" : range === "90D" ? "Every 9 days" : "Daily"} revenue in ₱, this period vs prior period`} action={<ExportButton what="revenue trend" />} />
              </div>
              <div style={{ padding: "0 20px 20px", height: 280 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 4, right: 12, left: 4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} vertical={false} />
                    <XAxis dataKey="label" tick={chartTheme.axisTick} axisLine={false} tickLine={false} interval={range === "30D" ? 4 : 0} />
                    <YAxis tickFormatter={(v: number) => formatCurrencyCompact(v)} tick={chartTheme.axisTick} axisLine={false} tickLine={false} width={56} />
                    <Tooltip content={<TrendTooltip />} />
                    <Legend wrapperStyle={chartTheme.legendStyle} formatter={(v: string) => (v === "cur" ? "This period" : "Prior period")} />
                    <Line type="monotone" dataKey="cur" name="cur" stroke={color.gfa800} strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
                    <Line type="monotone" dataKey="prev" name="prev" stroke={color.gfa300} strokeWidth={1.8} strokeDasharray="4 3" dot={false} activeDot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padded={false}>
              <div style={{ padding: "20px 20px 0" }}>
                <CardHeader title="Returns & damage by category" subtitle="Cost of pieces returned or damaged, in ₱" action={<InfoTooltip text="Returned or damaged units × cost price. Shows which categories lose the most money to breakage and returns." />} />
              </div>
              <div style={{ padding: "0 20px 20px" }}>
                {returnDonut.length === 0 ? (
                  <EmptyState message="No returns or damage in this period." />
                ) : (
                  <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{ width: 150, height: 150, flexShrink: 0, position: "relative" }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={returnDonut} dataKey="value" innerRadius={44} outerRadius={70} strokeWidth={2} stroke={color.white}>
                            {returnDonut.map((_, i) => (
                              <Cell key={i} fill={RAMP[i % RAMP.length]} />
                            ))}
                          </Pie>
                          <Tooltip contentStyle={chartTheme.tooltipContentStyle} />
                        </PieChart>
                      </ResponsiveContainer>
                      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
                        <span style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800, lineHeight: 1 }}>{formatCurrencyCompact(returnTotal)}</span>
                        <span style={{ fontFamily: font.sans, fontSize: 10, color: color.gfa300 }}>at cost</span>
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 7 }}>
                      {returnDonut.map((d, i) => (
                        <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ width: 10, height: 10, borderRadius: 2, background: RAMP[i % RAMP.length], flexShrink: 0 }} />
                          <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa800, flex: 1 }}>{d.name}</span>
                          <span style={{ fontFamily: font.serif, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{formatCurrencyCompact(d.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          <div className="charts-row" style={{ display: "grid", gap: 16, marginBottom: 16 }}>
            <Card padded={false}>
              <div style={{ padding: "20px 20px 0" }}>
                <CardHeader title="Collection performance" subtitle={`Revenue in ₱, ${RANGE_LABEL[range].toLowerCase()}`} action={<ExportButton what="collection performance" />} />
              </div>
              <div style={{ padding: "0 20px 20px", height: Math.max(180, collRows.length * 40 + 30) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={collRows} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barSize={18}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={130} tick={{ ...chartTheme.axisTick, fill: color.gfa800 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={chartTheme.tooltipContentStyle} />
                    <Bar dataKey="revenue" name="Revenue" radius={[0, 4, 4, 0]}>
                      {collRows.map((_, i) => (
                        <Cell key={i} fill={RAMP[i % RAMP.length]} />
                      ))}
                      <LabelList dataKey="revenue" position="right" formatter={(v: unknown) => formatCurrencyCompact(Number(v))} style={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa800 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card padded={false}>
              <div style={{ padding: "20px 20px 0" }}>
                <CardHeader title="Sales by channel" subtitle="Share of revenue" action={<InfoTooltip text="Showroom = walk-in and appointment sales at the showrooms. Trade = interior designers, retail stores and hospitality accounts at trade prices. Online = web orders." />} />
              </div>
              <div style={{ padding: "0 20px 20px", display: "flex", alignItems: "center", gap: 14 }}>
                <div style={{ width: 150, height: 150, flexShrink: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chanRows} dataKey="revenue" nameKey="name" innerRadius={44} outerRadius={70} strokeWidth={2} stroke={color.white}>
                        {chanRows.map((_, i) => (
                          <Cell key={i} fill={RAMP[i % RAMP.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={chartTheme.tooltipContentStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                  {chanRows.map((d, i) => (
                    <div key={d.name} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: 2, background: RAMP[i % RAMP.length], flexShrink: 0 }} />
                      <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa800, flex: 1 }}>{d.name}</span>
                      <span style={{ fontFamily: font.serif, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{Math.round(pct(d.revenue, curT.revenue))}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>

          <div className="charts-row" style={{ display: "grid", gap: 16 }}>
            <Card padded={false}>
              <div style={{ padding: "20px 20px 0" }}>
                <CardHeader title="Revenue by category" subtitle={`₱, ${RANGE_LABEL[range].toLowerCase()}`} action={<ExportButton what="category breakdown" />} />
              </div>
              <div style={{ padding: "0 20px 20px", height: Math.max(180, catRows.length * 46 + 30) }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={catRows} layout="vertical" margin={{ top: 0, right: 64, left: 0, bottom: 0 }} barSize={20}>
                    <CartesianGrid strokeDasharray="3 3" stroke={chartTheme.gridColor} horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={130} tick={{ ...chartTheme.axisTick, fill: color.gfa800 }} axisLine={false} tickLine={false} />
                    <Tooltip formatter={(v: unknown) => formatCurrency(Number(v))} contentStyle={chartTheme.tooltipContentStyle} />
                    <Bar dataKey="revenue" name="Revenue" radius={[0, 4, 4, 0]}>
                      {catRows.map((_, i) => (
                        <Cell key={i} fill={RAMP[i % RAMP.length]} />
                      ))}
                      <LabelList dataKey="revenue" position="right" formatter={(v: unknown) => formatCurrencyCompact(Number(v))} style={{ fontFamily: font.sans, fontSize: 11, fill: color.gfa800 }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <CardHeader title="What stands out" subtitle="Generated from the filters above" />
              {insights.length === 0 ? (
                <EmptyState message="Not enough data for insights." />
              ) : (
                <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 12 }}>
                  {insights.map((t) => (
                    <li key={t} style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.6 }}>{t}</li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </div>
      ) : (
        <Card>
          <CardHeader
            title="Product performance"
            subtitle={`Units, revenue, margin and returns per product, ${RANGE_LABEL[range].toLowerCase()}. Click a column to sort.`}
            action={<ExportButton what="product performance" />}
          />
          <FilterBar>
            <SearchInput value={productSearch} onChange={setProductSearch} placeholder="Search products or SKUs…" />
            <span style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300, display: "inline-flex", alignItems: "center", gap: 6 }}>
              Margin = (revenue − cost) ÷ revenue <InfoTooltip text="'vs prior' compares each product's revenue with the same-length prior period. Products with a return and damage rate above 3% are flagged." />
            </span>
          </FilterBar>
          <Table columns={productColumns} rows={shownProducts} pageSize={8} emptyMessage="No products match your search." />
        </Card>
      )}
    </div>
  );
}

// ─── Module root ────────────────────────────────────────────────────────

type TopTab = "reports" | "admin";

export default function Reports({ user }: { user?: { name: string; email: string; role: string } }) {
  const role = (user?.role === "Manager" || user?.role === "Staff" ? user.role : "Admin") as AdminRole;
  const isAdmin = role === "Admin";
  const [tab, setTab] = useState<TopTab>("reports");
  const current = { name: user?.name ?? "Anika Kowalski", email: user?.email ?? "a.kowalski@gfa.com.ph", role };
  const hiddenTab = {
    position: "absolute" as const,
    left: 0,
    right: 0,
    visibility: "hidden" as const,
    pointerEvents: "none" as const,
    minWidth: 0,
  };

  return (
    <div style={{ position: "relative" }}>
      <PageHeader
        title="Reports & Administration"
        description={tab === "reports" ? "Sales performance, margins and returns. Change the filters and everything recalculates." : "Users, roles, audit trail and system settings."}
      />
      {isAdmin && (
        <div style={{ marginBottom: 20 }}>
          <Tabs tabs={[{ id: "reports", label: "Reports" }, { id: "admin", label: "Administration" }]} active={tab} onChange={setTab} />
        </div>
      )}
      {/* Both tabs stay mounted so filters, users and audit entries persist for the session. */}
      <div aria-hidden={tab !== "reports" && isAdmin} style={tab === "reports" || !isAdmin ? { minWidth: 0 } : hiddenTab}>
        <ReportsTab />
      </div>
      {isAdmin && (
        <div aria-hidden={tab !== "admin"} style={tab === "admin" ? { minWidth: 0 } : hiddenTab}>
          <AdministrationTab appName="Furniture & Decor" currentUser={current} initialUsers={ADMIN_USERS} initialAudit={AUDIT_SEED} notificationOptions={NOTIFICATION_OPTIONS} />
        </div>
      )}
    </div>
  );
}
