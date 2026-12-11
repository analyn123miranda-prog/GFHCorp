// Furniture & Decor Inventory — units by location (warehouse bay or showroom
// floor), reserved stock for open orders, made-to-order pieces that hold no
// stock, and moving pieces between locations. These are the module's named
// vertical-specific functions (§5.2); everything else is the shared table /
// drawer / modal pattern used by all three systems.
import { useMemo, useState } from "react";
import { color, font, type StatusTone } from "./design-system/tokens";
import { formatCurrencyCompact, formatDate, formatDateTime, formatNumber } from "./design-system/format";
import { Card, PageHeader, Badge, Button, Tabs, Tag, KPICard, ExportButton, SegmentedControl } from "./design-system/primitives";
import { Table, type Column, SearchInput, FilterBar, FilterChip } from "./design-system/table";
import { Modal, Drawer } from "./design-system/overlay";
import { Select, TextInput, NumberInput, Textarea, Label } from "./design-system/inputs";
import { IconPlus, IconInventory, IconAssembly, IconWarning } from "./design-system/icons";
import { useToast } from "./design-system/toast";
import { CATEGORIES, leadTimeText, type Category, type Product } from "./data/catalog";
import { LOCATIONS, STATUSES, ADJUST_REASONS, getLocation, type MoveType, type StockStatus } from "./data/inventory";
import { useStore, actions } from "./data/store";
import { availableQty, onHand, onHandAt, onOrderQty, reservedQty, inProductionQty, stockStatus, stockValue } from "./data/selectors";
import { StatBox, DetailRows, EmptyNote, Hint, FieldError, signed, ClearAll } from "./ui";

// ─── Tones ──────────────────────────────────────────────────────────────

function statusTone(s: StockStatus): StatusTone {
  if (s === "In Stock") return "green";
  if (s === "Low Stock") return "amber";
  if (s === "Made-to-Order") return "neutral";
  return "red";
}

function moveTone(t: MoveType): StatusTone {
  if (t === "Received") return "green";
  if (t === "Damaged" || t === "Returned to Supplier") return "red";
  if (t === "Adjusted") return "amber";
  return "neutral";
}

// ─── Product stock drawer (Details / Locations / Stock History / Adjust) ───

type DrawerTab = "details" | "locations" | "history" | "adjust";

function StockDrawer({ product, userName, onClose }: { product: Product; userName: string; onClose: () => void }) {
  const { levels, movements, orders, pos } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<DrawerTab>("details");
  const isMto = product.fulfilment === "Made-to-Order";

  const mine = levels.filter((l) => l.productId === product.id && l.qty > 0);
  const history = movements.filter((m) => m.productId === product.id).sort((a, c) => (a.date < c.date ? 1 : -1));
  const total = onHand(levels, product.id);
  const reserved = reservedQty(orders, product.id);
  const available = availableQty(levels, orders, product.id);
  const inbound = onOrderQty(pos, product.id);
  const status = stockStatus(product, levels, orders);

  // Adjust / transfer form
  const [mode, setMode] = useState<"adjust" | "transfer">("adjust");
  const [levelId, setLevelId] = useState<number>(mine[0]?.id ?? 0);
  const [direction, setDirection] = useState<"add" | "remove">("remove");
  const [qty, setQty] = useState(NaN);
  const [reason, setReason] = useState<MoveType>("Damaged");
  const [note, setNote] = useState("");
  const [toId, setToId] = useState("");
  const target = mine.find((l) => l.id === levelId) ?? mine[0];
  const destinations = LOCATIONS.filter((l) => l.id !== target?.locationId);
  const dest = toId || destinations[0]?.id || "";
  const over = target && Number.isFinite(qty) && qty > target.qty && (mode === "transfer" || direction === "remove");
  const canSubmit = !!target && Number.isFinite(qty) && qty > 0 && !over;

  function submit() {
    if (!canSubmit || !target) return;
    if (mode === "transfer") {
      const r = actions.transfer({ productId: product.id, fromId: target.locationId, toId: dest, qty, user: userName });
      toast(`✓ ${r.message}`, r.tone ?? "green");
    } else {
      actions.adjustLevel({ levelId: target.id, qty, direction, type: reason, note: note.trim() || (direction === "add" ? "Recount / correction" : reason), user: userName });
      toast(direction === "add" ? `✓ ${formatNumber(qty)} added at ${getLocation(target.locationId).name}` : `✓ ${formatNumber(Math.min(qty, target.qty))} removed from ${getLocation(target.locationId).name}`);
    }
    setQty(NaN);
    setNote("");
    setTab("history");
  }

  const live = orders.filter((o) => ["Pending", "Confirmed", "In Production"].includes(o.status) && o.items.some((l) => l.productId === product.id));

  return (
    <Drawer title={product.name} subtitle={`${product.sku} · ${product.dimensions}`} onClose={onClose} width={520}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        <Badge label={status} tone={statusTone(status)} />
        <Tag label={isMto ? `Made-to-order · ${leadTimeText(product)}` : product.category} />
        {product.assemblyRequired && <Tag label="Assembly required" />}
      </div>

      <Tabs
        tabs={[
          { id: "details", label: "Details" },
          { id: "locations", label: "Locations", count: mine.length },
          { id: "history", label: "Stock History" },
          { id: "adjust", label: "Adjust" },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div style={{ marginTop: 18 }}>
        {tab === "details" && (
          <div>
            {isMto ? (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
                <StatBox label="Lead time" value={leadTimeText(product)} />
                <StatBox label="In production (units)" value={formatNumber(inProductionQty(orders, product.id))} />
                <StatBox label="Open orders" value={formatNumber(live.length)} />
              </div>
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginBottom: 20 }}>
                <StatBox label="Available to sell" value={formatNumber(available)} tone={status === "In Stock" ? undefined : status === "Low Stock" ? color.statusAmber : color.statusRed} />
                <StatBox label="Reserved for orders" value={formatNumber(reserved)} />
                <StatBox label="Stock value (cost)" value={formatCurrencyCompact(stockValue(product, levels))} />
              </div>
            )}
            <DetailRows
              rows={[
                ["Category", `${product.category} · ${product.collection}`],
                ["Material", product.material],
                ["Finishes", product.finishes.map((f) => f.name).join(", ")],
                ["Dimensions (W × D × H)", product.dimensions],
                ["Weight", `${product.weightKg} kg`],
                ["Assembly", product.assemblyRequired ? "Required — flat-packed or knock-down" : "Ships assembled"],
                ...(isMto ? ([["Fulfilment", `Made to order · ${leadTimeText(product)} from confirmation`]] as [string, string][]) : ([
                  ["On hand", `${formatNumber(total)} units across ${mine.length} location${mine.length !== 1 ? "s" : ""}`],
                  ["Reorder level", `${formatNumber(product.reorderLevel)} units`],
                  ["On order from supplier", inbound > 0 ? `${formatNumber(inbound)} units` : "None"],
                ] as [string, string][])),
              ]}
            />
            {isMto && live.length > 0 && (
              <div style={{ marginTop: 18 }}>
                <div style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 8 }}>Open made-to-order jobs</div>
                {live.map((o) => (
                  <div key={o.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderBottom: `1px solid ${color.gfa50}`, fontFamily: font.sans, fontSize: 12.5 }}>
                    <span style={{ color: color.gfa800 }}>{o.orderNumber} · {o.customerName}</span>
                    <span style={{ color: color.gfa300 }}>{o.items.filter((l) => l.productId === product.id).reduce((s, l) => s + l.qty, 0)} unit(s) · promised {formatDate(o.items.find((l) => l.productId === product.id)?.promisedDate ?? o.deliveryDate)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "locations" && (
          <div>
            {isMto ? (
              <EmptyNote>Made-to-order pieces are built for each customer order, so no stock is held in any location.</EmptyNote>
            ) : (
              <>
                <Hint>Units held at each warehouse bay and showroom floor. Orders are picked from warehouses first; showroom display pieces are used only as a last resort.</Hint>
                {mine.length === 0 ? (
                  <EmptyNote>No units in any location.</EmptyNote>
                ) : (
                  mine.map((l) => {
                    const loc = getLocation(l.locationId);
                    return (
                      <div key={l.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, padding: "11px 12px", border: `1px solid ${color.gfa100}`, borderRadius: 8, marginBottom: 8 }}>
                        <div>
                          <div style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 600, color: color.gfa800 }}>{loc.name}</div>
                          <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>{loc.kind} · {loc.city} · {l.bin}</div>
                        </div>
                        <div style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800 }}>{formatNumber(l.qty)}</div>
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>
        )}

        {tab === "history" && (
          <div>
            {history.length === 0 ? (
              <EmptyNote>No stock movements recorded yet.</EmptyNote>
            ) : (
              history.map((m) => (
                <div key={m.id} style={{ padding: "10px 0", borderBottom: `1px solid ${color.gfa50}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4, flexWrap: "wrap" }}>
                    <Badge label={m.type} tone={moveTone(m.type)} />
                    <span style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800 }}>{signed(m.qty)} units</span>
                    <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{getLocation(m.locationId).code} · {getLocation(m.locationId).name}</span>
                  </div>
                  <p style={{ fontFamily: font.sans, fontSize: 12, color: color.ink, margin: 0, lineHeight: 1.5 }}>{m.note}</p>
                  <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginTop: 6 }}>{m.user} · {formatDateTime(m.date.replace(" ", "T"))}</div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "adjust" && (
          <div>
            {mine.length === 0 ? (
              <EmptyNote>{isMto ? "Made-to-order pieces hold no stock to adjust." : "There are no units in any location to adjust. Use Receive Stock to book units in."}</EmptyNote>
            ) : (
              <>
                <div style={{ marginBottom: 16 }}>
                  <SegmentedControl value={mode} onChange={setMode} options={[{ value: "adjust", label: "Adjust stock" }, { value: "transfer", label: "Move to another location" }]} />
                </div>
                <div style={{ marginBottom: 14 }}>
                  <Label htmlFor="adj-loc">{mode === "transfer" ? "From" : "Location"}</Label>
                  <Select id="adj-loc" value={String(target?.id ?? "")} onChange={(v) => setLevelId(Number(v))} options={mine.map((l) => ({ value: String(l.id), label: `${getLocation(l.locationId).name} · ${formatNumber(l.qty)} units · ${l.bin}` }))} />
                </div>
                {mode === "transfer" ? (
                  <div style={{ marginBottom: 14 }}>
                    <Label htmlFor="adj-to">To</Label>
                    <Select id="adj-to" value={dest} onChange={setToId} options={destinations.map((l) => ({ value: l.id, label: `${l.name} (${l.kind})` }))} />
                  </div>
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
                    <div>
                      <Label htmlFor="adj-dir">Adjustment</Label>
                      <Select id="adj-dir" value={direction} onChange={(v) => setDirection(v as "add" | "remove")} options={[{ value: "remove", label: "Remove units" }, { value: "add", label: "Add units (recount)" }]} />
                    </div>
                    {direction === "remove" && (
                      <div>
                        <Label htmlFor="adj-reason">Reason</Label>
                        <Select id="adj-reason" value={reason} onChange={(v) => setReason(v as MoveType)} options={ADJUST_REASONS.map((r) => ({ value: r.value, label: r.label }))} />
                      </div>
                    )}
                  </div>
                )}
                <div style={{ marginBottom: 14 }}>
                  <Label htmlFor="adj-qty">Quantity (units)</Label>
                  <NumberInput id="adj-qty" value={qty} onChange={setQty} min={1} />
                  {over && <FieldError>Only {target ? formatNumber(target.qty) : 0} units at this location</FieldError>}
                </div>
                {mode === "adjust" && (
                  <div style={{ marginBottom: 14 }}>
                    <Label htmlFor="adj-note">Notes (optional)</Label>
                    <Textarea id="adj-note" value={note} onChange={setNote} rows={3} placeholder="Order number, damage report or context…" />
                  </div>
                )}
                <Button onClick={submit} disabled={!canSubmit}>{mode === "transfer" ? "Confirm Transfer" : "Confirm Adjustment"}</Button>
              </>
            )}
          </div>
        )}
      </div>
    </Drawer>
  );
}

// ─── Receive stock modal (books units into a location) ────────────────────

function ReceiveModal({ userName, onClose, onDone }: { userName: string; onClose: () => void; onDone: (productId: number) => void }) {
  const { products } = useStore();
  const receivable = products.filter((p) => p.status === "Active" && p.fulfilment === "In Stock");
  const [productId, setProductId] = useState(receivable[0]?.id ?? 0);
  const product = receivable.find((p) => p.id === productId) ?? receivable[0];
  const [locationId, setLocationId] = useState(LOCATIONS[0].id);
  const [qty, setQty] = useState(NaN);
  const [bin, setBin] = useState("");
  const [ref, setRef] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const toast = useToast();

  const qtyError = Number.isFinite(qty) && qty > 0 ? "" : "Enter a quantity above 0";

  function submit() {
    setShowErrors(true);
    if (qtyError || !product) return;
    actions.receiveStock({ productId: product.id, locationId, qty, bin: bin.trim(), ref: ref.trim(), user: userName });
    toast(`✓ ${formatNumber(qty)} × ${product.name} received into ${getLocation(locationId).name}`);
    onDone(product.id);
  }

  return (
    <Modal title="Receive Stock" onClose={onClose} width={520} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Receive into stock</Button></>}>
      <Hint>Book pieces into a warehouse bay or showroom floor. For deliveries against a purchase order, use Receive on the PO in Supplier &amp; Procurement so the damaged units and supplier record stay in step.</Hint>
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="rcv-product">Product</Label>
        <Select id="rcv-product" value={String(productId)} onChange={(v) => setProductId(Number(v))} options={receivable.map((p) => ({ value: String(p.id), label: `${p.name} (${p.sku})` }))} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
        <div>
          <Label htmlFor="rcv-loc">Location</Label>
          <Select id="rcv-loc" value={locationId} onChange={setLocationId} options={LOCATIONS.map((l) => ({ value: l.id, label: `${l.name} (${l.kind})` }))} />
        </div>
        <div>
          <Label htmlFor="rcv-qty">Quantity (units)</Label>
          <NumberInput id="rcv-qty" value={qty} onChange={setQty} min={1} />
          {showErrors && qtyError && <FieldError>{qtyError}</FieldError>}
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div>
          <Label htmlFor="rcv-bin">Bin / floor position (optional)</Label>
          <TextInput id="rcv-bin" value={bin} onChange={setBin} placeholder="e.g. CAL-LR-03" />
        </div>
        <div>
          <Label htmlFor="rcv-ref">Reference (optional)</Label>
          <TextInput id="rcv-ref" value={ref} onChange={setRef} placeholder="Delivery note or return slip" />
        </div>
      </div>
    </Modal>
  );
}

// ─── Main view ───────────────────────────────────────────────────────────

export default function Inventory({ userName }: { userName: string }) {
  const { products, levels, orders, pos } = useStore();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState<Category | "">("");
  const [filterLoc, setFilterLoc] = useState("");
  const [filterStatus, setFilterStatus] = useState<StockStatus | "">("");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [flagged, setFlagged] = useState<Set<number>>(new Set());
  const [activeId, setActiveId] = useState<number | null>(null);
  const [showReceive, setShowReceive] = useState(false);

  // Drafts are not in the stockroom yet; discontinued pieces stay visible until sold through.
  const rows = useMemo(
    () => products.filter((p) => p.status !== "Draft").map((p) => ({ id: p.id, product: p, status: stockStatus(p, levels, orders) })),
    [products, levels, orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (q && !(r.product.name.toLowerCase().includes(q) || r.product.sku.toLowerCase().includes(q) || r.product.material.toLowerCase().includes(q))) return false;
      if (filterCat && r.product.category !== filterCat) return false;
      if (filterLoc && onHandAt(levels, r.id, filterLoc) <= 0) return false;
      if (filterStatus && r.status !== filterStatus) return false;
      return true;
    });
  }, [rows, levels, search, filterCat, filterLoc, filterStatus]);

  const stocked = rows.filter((r) => r.product.fulfilment === "In Stock");
  const totalUnits = stocked.reduce((s, r) => s + onHand(levels, r.id), 0);
  const totalValue = stocked.reduce((s, r) => s + stockValue(r.product, levels), 0);
  const belowReorder = stocked.filter((r) => r.product.status === "Active" && (r.status === "Low Stock" || r.status === "Out of Stock")).length;
  const reservedUnits = stocked.reduce((s, r) => s + reservedQty(orders, r.id), 0);
  const reservedOrders = orders.filter((o) => ["Pending", "Confirmed", "In Production"].includes(o.status) && o.items.some((l) => !l.madeToOrder)).length;
  const inProdOrders = orders.filter((o) => o.status === "In Production");
  const inProdUnits = inProdOrders.reduce((s, o) => s + o.items.filter((l) => l.madeToOrder).reduce((a, l) => a + l.qty, 0), 0);
  const needAttention = rows.filter((r) => r.product.status === "Active" && (r.status === "Low Stock" || r.status === "Out of Stock")).length;

  const columns: Column<(typeof rows)[number]>[] = [
    {
      key: "name", label: "Product", sortable: true, sortValue: (r) => r.product.name.toLowerCase(),
      render: (r) => (
        <div>
          <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{r.product.name}</div>
          <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{r.product.sku} · {r.product.dimensions}</div>
          {flagged.has(r.id) && <div style={{ fontFamily: font.sans, fontSize: 11, fontWeight: 600, color: color.statusAmber, marginTop: 2 }}>Flagged for reorder</div>}
        </div>
      ),
    },
    { key: "category", label: "Category", sortable: true, sortValue: (r) => r.product.category, render: (r) => r.product.category },
    {
      key: "locations", label: "Stock by location",
      render: (r) => {
        if (r.product.fulfilment === "Made-to-Order") return <span style={{ color: color.gfa300, fontSize: 12 }}>Built to order · {leadTimeText(r.product)}</span>;
        const parts = LOCATIONS.map((l) => ({ l, q: onHandAt(levels, r.id, l.id) })).filter((x) => x.q > 0);
        if (parts.length === 0) return <span style={{ color: color.gfa200 }}>—</span>;
        return (
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {parts.map(({ l, q }) => (
              <span key={l.id} title={l.name} style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa800, background: color.gfa50, border: `1px solid ${color.gfa100}`, borderRadius: 6, padding: "1px 6px" }}>
                {l.code} <strong>{formatNumber(q)}</strong>
              </span>
            ))}
          </div>
        );
      },
    },
    {
      key: "qty", label: "Available", sortable: true, sortValue: (r) => (r.product.fulfilment === "Made-to-Order" ? -1 : availableQty(levels, orders, r.id)),
      render: (r) => {
        if (r.product.fulfilment === "Made-to-Order") {
          const n = inProductionQty(orders, r.id);
          return <span style={{ fontSize: 12, color: color.gfa300 }}>{n > 0 ? `${formatNumber(n)} in production` : "No open jobs"}</span>;
        }
        const a = availableQty(levels, orders, r.id);
        const res = reservedQty(orders, r.id);
        return (
          <div>
            <span style={{ fontFamily: font.serif, fontSize: 16, fontWeight: 700, color: r.status === "Low Stock" ? color.statusAmber : r.status === "In Stock" ? color.gfa800 : color.statusRed }}>{formatNumber(a)}</span>
            <span style={{ fontSize: 11, color: color.gfa300 }}> units</span>
            {res > 0 && <div style={{ fontSize: 11, color: color.gfa300 }}>{formatNumber(res)} reserved</div>}
          </div>
        );
      },
    },
    { key: "reorder", label: "Reorder level", render: (r) => (r.product.fulfilment === "Made-to-Order" ? <span style={{ color: color.gfa200 }}>—</span> : <span style={{ color: color.gfa300 }}>{formatNumber(r.product.reorderLevel)}</span>) },
    {
      key: "onorder", label: "On order", sortable: true, sortValue: (r) => onOrderQty(pos, r.id),
      render: (r) => { const n = onOrderQty(pos, r.id); return n > 0 ? <span style={{ color: color.gfa800 }}>{formatNumber(n)}</span> : <span style={{ color: color.gfa200 }}>—</span>; },
    },
    { key: "status", label: "Status", sortable: true, sortValue: (r) => STATUSES.indexOf(r.status), render: (r) => <Badge label={r.status} tone={statusTone(r.status)} /> },
  ];

  const anyFilter = filterCat || filterLoc || filterStatus;
  const activeProduct = activeId !== null ? products.find((p) => p.id === activeId) ?? null : null;

  return (
    <div>
      <PageHeader
        title="Inventory"
        description={`${filtered.length} product${filtered.length !== 1 ? "s" : ""} across ${CATEGORIES.length} categories · ${formatNumber(totalUnits)} units on hand worth ${formatCurrencyCompact(totalValue)} at cost · ${needAttention} require attention`}
        action={
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ExportButton what="inventory" />
            <Button icon={<IconPlus size={13} />} onClick={() => setShowReceive(true)}>Receive Stock</Button>
          </div>
        }
      />

      <div className="grid-kpi" style={{ display: "grid", gap: 16, marginBottom: 20 }}>
        <KPICard label="Below reorder level" value={String(belowReorder)} caption="active pieces to replenish" icon={<IconInventory size={18} />} alertLabel={belowReorder > 0 ? "See Supplier & Procurement" : undefined} info="Stocked pieces whose available units (on hand minus reserved for open orders) are under their reorder level." />
        <KPICard label="Reserved for open orders" value={formatNumber(reservedUnits)} caption={`units held for ${reservedOrders} order${reservedOrders !== 1 ? "s" : ""} not yet picked`} icon={<IconWarning size={18} />} info="Stock promised to Pending, Confirmed and In Production orders. It leaves the building when the order is marked Ready." />
        <KPICard label="Made-to-order in production" value={formatNumber(inProdUnits)} caption={`units across ${inProdOrders.length} custom order${inProdOrders.length !== 1 ? "s" : ""}`} icon={<IconAssembly size={18} />} info="Pieces being built by a workshop for a customer order. They hold no stock until handed over." />
      </div>

      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name, SKU or material…" />
          <Select value={filterCat} onChange={(v) => setFilterCat(v as Category | "")} options={[{ value: "", label: "All Categories" }, ...CATEGORIES.map((c) => ({ value: c, label: c }))]} />
          <Select value={filterLoc} onChange={setFilterLoc} options={[{ value: "", label: "All Locations" }, ...LOCATIONS.map((l) => ({ value: l.id, label: l.name }))]} />
          <Select value={filterStatus} onChange={(v) => setFilterStatus(v as StockStatus | "")} options={[{ value: "", label: "All Statuses" }, ...STATUSES.map((s) => ({ value: s, label: s }))]} />
          {anyFilter && <ClearAll onClick={() => { setFilterCat(""); setFilterLoc(""); setFilterStatus(""); }} />}
        </FilterBar>
        {anyFilter && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: -6, marginBottom: 16 }}>
            {filterCat && <FilterChip label={filterCat} onRemove={() => setFilterCat("")} />}
            {filterLoc && <FilterChip label={LOCATIONS.find((l) => l.id === filterLoc)?.name ?? filterLoc} onRemove={() => setFilterLoc("")} />}
            {filterStatus && <FilterChip label={filterStatus} onRemove={() => setFilterStatus("")} />}
          </div>
        )}

        <Table
          columns={columns}
          rows={filtered}
          selectable
          selectedIds={selected}
          onSelectionChange={setSelected}
          onRowClick={(r) => setActiveId(r.id)}
          pageSize={8}
          emptyMessage="No products match your filters."
          bulkActions={
            <>
              <Button variant="secondary" size="small" onClick={() => toast(`✓ Exported ${selected.size} item${selected.size > 1 ? "s" : ""}`)}>Export selected</Button>
              <Button
                variant="secondary"
                size="small"
                onClick={() => {
                  setFlagged((prev) => new Set([...prev, ...selected]));
                  toast(`✓ ${selected.size} item${selected.size > 1 ? "s" : ""} flagged for reorder`);
                  setSelected(new Set());
                }}
              >
                Flag for reorder
              </Button>
              <Button variant="destructive" size="small" onClick={() => setSelected(new Set())}>Clear selection</Button>
            </>
          }
        />
      </Card>

      {activeProduct && <StockDrawer product={activeProduct} userName={userName} onClose={() => setActiveId(null)} />}
      {showReceive && (
        <ReceiveModal
          userName={userName}
          onClose={() => setShowReceive(false)}
          onDone={(id) => {
            setShowReceive(false);
            setActiveId(id);
          }}
        />
      )}
    </div>
  );
}
