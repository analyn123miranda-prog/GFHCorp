"use client";

import { useMemo, useState } from "react";
import { color, font, radius } from "./design-system/tokens";
import { Button, Card, PageHeader, Badge } from "./design-system/primitives";
import { Modal } from "./design-system/overlay";
import { useToast } from "./design-system/toast";
import { CATEGORIES, type Product } from "./data/catalog";
import { CUSTOMERS, computeFees, priceFor, type DeliveryMethod, type OrderLine } from "./data/sales";
import { availableQty } from "./data/selectors";
import { actions, useStore } from "./data/store";

type CartItem = {
  product: Product;
  qty: number;
};

type PaymentMethod = "Cash" | "Card / Terminal" | "GCash / Maya" | "Bank Transfer";

const formatPeso = (n: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);

export default function POS({ userName }: { userName: string }) {
  const { products, levels, orders } = useStore();
  const toast = useToast();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [customerId, setCustomerId] = useState<number>(CUSTOMERS[0]?.id ?? 1);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Cash");
  const [cashTendered, setCashTendered] = useState<string>("");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("Customer Pickup");
  const [receipt, setReceipt] = useState<{
    orderNumber: string;
    customerName: string;
    total: number;
    paymentMethod: PaymentMethod;
    change: number;
    items: OrderLine[];
  } | null>(null);

  const selectedCustomer = useMemo(
    () => CUSTOMERS.find((c) => c.id === customerId) ?? CUSTOMERS[0] ?? { id: 0, name: "Walk-in Customer", type: "Homeowner" as const, tier: null },
    [customerId],
  );

  const activeProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => p.status === "Active")
      .filter((p) => category === "All" || p.category === category)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q),
      );
  }, [products, search, category]);

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { product, qty: 1 }];
    });
  }

  function updateQty(productId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.product.id === productId ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0),
    );
  }

  const lines: OrderLine[] = useMemo(
    () =>
      cart.map(({ product, qty }) => ({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        qty,
        unitPrice: priceFor(selectedCustomer, product),
        madeToOrder: product.fulfilment === "Made-to-Order",
        promisedDate: null,
        assemblyRequired: product.assemblyRequired,
      })),
    [cart, selectedCustomer],
  );

  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0),
    [lines],
  );

  const fees = useMemo(
    () => computeFees(lines, deliveryMethod, "Metro Manila", false, false),
    [lines, deliveryMethod],
  );

  const grandTotal = subtotal + fees.delivery + fees.assembly + fees.installation;
  const tenderedNum = Number(cashTendered || 0);
  const change = paymentMethod === "Cash" && tenderedNum > grandTotal ? tenderedNum - grandTotal : 0;

  function handleCheckout() {
    if (cart.length === 0) return;
    if (paymentMethod === "Cash" && cashTendered !== "" && tenderedNum < grandTotal) {
      toast("Cash tendered is less than the total amount.", "red");
      return;
    }

    const today = new Date().toISOString().slice(0, 10);
    const created = actions.createOrder({
      customerId: selectedCustomer.id,
      lines: lines.map((l) => ({ productId: l.productId, qty: l.qty, unitPrice: l.unitPrice })),
      method: deliveryMethod,
      zone: "Metro Manila",
      deliveryDate: today,
      assembly: false,
      installation: false,
      notes: `POS Sale (${paymentMethod})`,
      rep: userName,
    });

    setReceipt({
      orderNumber: created.orderNumber,
      customerName: selectedCustomer.name,
      total: grandTotal,
      paymentMethod,
      change,
      items: lines,
    });
    setCart([]);
    setCashTendered("");
    toast(`POS sale ${created.orderNumber} completed`, "green");
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <PageHeader
        title="Point of Sale (POS)"
        description="Fast showroom checkout with automatic customer tier pricing and live stock lookup."
      />

      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.5fr) minmax(320px, 1fr)", gap: 18, alignItems: "start" }}>
        {/* Left: Product Picker */}
        <Card style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 10, marginBottom: 12, flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 240px" }}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search product name, SKU, or material..."
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: radius.control,
                  border: `1px solid ${color.gfa100}`,
                  fontFamily: font.sans,
                  fontSize: 13,
                }}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
            {["All", ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                style={{
                  padding: "6px 12px",
                  borderRadius: radius.pill,
                  border: `1px solid ${category === cat ? color.gfa500 : color.gfa100}`,
                  background: category === cat ? color.gfa500 : color.white,
                  color: category === cat ? color.white : color.gfa500,
                  fontFamily: font.sans,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 10, maxHeight: 560, overflowY: "auto" }}>
            {activeProducts.map((p) => {
              const avail = availableQty(levels, orders, p.id);
              const unitPrice = priceFor(selectedCustomer, p);
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  style={{
                    textAlign: "left",
                    padding: 12,
                    borderRadius: radius.card,
                    border: `1px solid ${color.gfa100}`,
                    background: color.white,
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300 }}>{p.sku}</span>
                    <Badge
                      tone={p.fulfilment === "Made-to-Order" ? "amber" : avail > 0 ? "green" : "red"}
                      label={p.fulfilment === "Made-to-Order" ? "MTO" : `${avail} left`}
                    />
                  </div>
                  <div style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 600, color: color.gfa800, lineHeight: 1.3 }}>
                    {p.name}
                  </div>
                  <div style={{ fontFamily: font.sans, fontSize: 14, fontWeight: 700, color: color.gfa500, marginTop: "auto" }}>
                    {formatPeso(unitPrice)}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right: Cart & Checkout */}
        <Card style={{ padding: 16, display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa500, marginBottom: 6 }}>
              Customer
            </div>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(Number(e.target.value))}
              style={{
                width: "100%",
                padding: "9px 10px",
                borderRadius: radius.control,
                border: `1px solid ${color.gfa100}`,
                fontFamily: font.sans,
                fontSize: 13,
                color: color.gfa800,
              }}
            >
              {CUSTOMERS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.tier ?? "Retail"})
                </option>
              ))}
            </select>
          </div>

          <div style={{ borderTop: `1px solid ${color.gfa100}`, paddingTop: 12 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontFamily: font.sans, fontSize: 13, fontWeight: 700, color: color.gfa800 }}>
                Cart ({cart.reduce((s, i) => s + i.qty, 0)} items)
              </span>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  style={{ background: "none", border: "none", color: color.statusRed, fontSize: 12, cursor: "pointer", fontWeight: 600 }}
                >
                  Clear
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div style={{ padding: "24px 0", textAlign: "center", color: color.gfa300, fontSize: 13, fontFamily: font.sans }}>
                Click any product on the left to add it to the sale.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 240, overflowY: "auto" }}>
                {cart.map(({ product, qty }) => {
                  const unitPrice = priceFor(selectedCustomer, product);
                  return (
                    <div
                      key={product.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: radius.control,
                        background: color.gfa50,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, color: color.gfa800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {product.name}
                        </div>
                        <div style={{ fontSize: 11, color: color.gfa300 }}>
                          {formatPeso(unitPrice)} × {qty} = {formatPeso(unitPrice * qty)}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <button onClick={() => updateQty(product.id, -1)} style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${color.gfa100}`, background: color.white, cursor: "pointer" }}>-</button>
                        <span style={{ fontSize: 12, fontWeight: 600, minWidth: 16, textAlign: "center" }}>{qty}</span>
                        <button onClick={() => updateQty(product.id, 1)} style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${color.gfa100}`, background: color.white, cursor: "pointer" }}>+</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: color.gfa500, marginBottom: 4 }}>Payment</div>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                style={{ width: "100%", padding: "8px 10px", borderRadius: radius.control, border: `1px solid ${color.gfa100}`, fontSize: 13 }}
              >
                <option value="Cash">Cash</option>
                <option value="Card / Terminal">Card / Terminal</option>
                <option value="GCash / Maya">GCash / Maya</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: color.gfa500, marginBottom: 4 }}>Pickup / Delivery</div>
              <select
                value={deliveryMethod}
                onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                style={{ width: "100%", padding: "8px 10px", borderRadius: radius.control, border: `1px solid ${color.gfa100}`, fontSize: 13 }}
              >
                <option value="Customer Pickup">Pickup</option>
                <option value="Standard Delivery">Delivery</option>
                <option value="White-Glove Delivery">Setup &amp; Delivery</option>
              </select>
            </div>
          </div>

          {paymentMethod === "Cash" && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: color.gfa500, marginBottom: 4 }}>Cash Tendered (₱)</div>
              <input
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                placeholder="Optional — enter amount received"
                style={{
                  width: "100%",
                  padding: "9px 12px",
                  borderRadius: radius.control,
                  border: `1px solid ${color.gfa100}`,
                  fontFamily: font.sans,
                  fontSize: 13,
                }}
              />
              {change > 0 && (
                <div style={{ fontSize: 12, fontWeight: 600, color: color.statusGreen, marginTop: 4 }}>
                  Change: {formatPeso(change)}
                </div>
              )}
            </div>
          )}

          <div style={{ borderTop: `1px solid ${color.gfa100}`, paddingTop: 12, display: "flex", flexDirection: "column", gap: 4 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: color.gfa300 }}>
              <span>Subtotal</span>
              <span>{formatPeso(subtotal)}</span>
            </div>
            {fees.delivery > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: color.gfa300 }}>
                <span>Delivery Fee</span>
                <span>{formatPeso(fees.delivery)}</span>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 16, fontWeight: 700, color: color.gfa800, marginTop: 4 }}>
              <span>Total</span>
              <span>{formatPeso(grandTotal)}</span>
            </div>
          </div>

          <Button disabled={cart.length === 0} onClick={handleCheckout}>
            Complete Sale · {formatPeso(grandTotal)}
          </Button>
        </Card>
      </div>

      {receipt && (
        <Modal
          title={`Receipt · ${receipt.orderNumber}`}
          onClose={() => setReceipt(null)}
          footer={<Button onClick={() => setReceipt(null)}>Done</Button>}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontFamily: font.sans, fontSize: 13 }}>
            <div><strong>Customer:</strong> {receipt.customerName}</div>
            <div><strong>Payment:</strong> {receipt.paymentMethod}</div>
            <div style={{ borderTop: `1px solid ${color.gfa100}`, paddingTop: 8 }}>
              {receipt.items.map((l) => (
                <div key={l.sku} style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span>{l.qty}× {l.productName}</span>
                  <span>{formatPeso(l.qty * l.unitPrice)}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: `1px solid ${color.gfa100}`, paddingTop: 8, display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 15 }}>
              <span>Total Paid</span>
              <span>{formatPeso(receipt.total)}</span>
            </div>
            {receipt.change > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", color: color.statusGreen, fontWeight: 600 }}>
                <span>Change</span>
                <span>{formatPeso(receipt.change)}</span>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
