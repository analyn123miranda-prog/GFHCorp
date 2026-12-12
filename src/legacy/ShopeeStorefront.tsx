"use client";

import { useEffect, useMemo, useState } from "react";
import { color, font, radius } from "./design-system/tokens";
import { Button, Badge } from "./design-system/primitives";
import { Modal } from "./design-system/overlay";
import { CATEGORIES, type Product } from "./data/catalog";
import { computeFees, type DeliveryMethod } from "./data/sales";
import { availableQty } from "./data/selectors";
import { actions, hydrateProducts, useStore } from "./data/store";
import { LoginScreen } from "./LoginScreen";
import { CustomerShell } from "./CustomerShell";
import type { UserInfo } from "./App";

const formatPeso = (n: number) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(n);

type SortKey = "featured" | "price-asc" | "price-desc";

export default function ShopeeStorefront({ initialProducts }: { initialProducts: Product[] }) {
  hydrateProducts(initialProducts);
  const { products, levels, orders } = useStore();

  const [user, setUser] = useState<UserInfo | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [showPortal, setShowPortal] = useState(false);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("All");
  const [sortBy, setSortBy] = useState<SortKey>("featured");
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [cart, setCart] = useState<{ product: Product; qty: number }[]>([]);
  const [showCart, setShowCart] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>("Standard Delivery");
  const [orderPlaced, setOrderPlaced] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("gfh_customer_user");
      if (saved) setUser(JSON.parse(saved) as UserInfo);
    } catch {}
  }, []);

  const activeProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products
      .filter((p) => p.status === "Active" || p.status === "Draft")
      .filter((p) => category === "All" || p.category === category)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.material.toLowerCase().includes(q),
      );
    if (sortBy === "price-asc") return [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    if (sortBy === "price-desc") return [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    return list;
  }, [products, search, category, sortBy]);

  const featuredProducts = useMemo(
    () => products.filter((p) => p.image).slice(0, 4),
    [products],
  );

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

  function toggleWishlist(id: number) {
    setWishlist((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.qty * i.product.retailPrice, 0);
  const fees = computeFees(
    cart.map((i) => ({ qty: i.qty, assemblyRequired: i.product.assemblyRequired })),
    deliveryMethod,
    "Metro Manila",
    false,
    false,
  );
  const total = subtotal + fees.delivery;

  function handleCheckout() {
    if (cart.length === 0) return;
    const today = new Date().toISOString().slice(0, 10);
    const created = actions.createOrder({
      customerId: 1,
      lines: cart.map((i) => ({
        productId: i.product.id,
        qty: i.qty,
        unitPrice: i.product.retailPrice,
      })),
      method: deliveryMethod,
      zone: "Metro Manila",
      deliveryDate: today,
      assembly: false,
      installation: false,
      notes: user ? `Customer Storefront (${user.email})` : "Guest Storefront Order",
      rep: "Online Storefront",
    });
    setCart([]);
    setShowCart(false);
    setOrderPlaced(created.orderNumber);
  }

  if (showPortal && user) {
    return (
      <CustomerShell
        user={user}
        onLogout={() => {
          localStorage.removeItem("gfh_customer_user");
          setUser(null);
          setShowPortal(false);
        }}
      />
    );
  }

  if (showAuth) {
    return (
      <div style={{ position: "relative" }}>
        <button
          onClick={() => setShowAuth(false)}
          style={{
            position: "fixed",
            top: 16,
            left: 16,
            zIndex: 50,
            padding: "8px 14px",
            borderRadius: radius.control,
            border: `1px solid ${color.gfa100}`,
            background: color.white,
            color: color.gfa800,
            fontFamily: font.sans,
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          ← Back to Shop
        </button>
        <LoginScreen
          portalMode="customer"
          onLogin={(email) => {
            const name = email.split("@")[0] || "Customer";
            const nextUser: UserInfo = { name, email, initials: name.slice(0, 2).toUpperCase(), role: "Customer" };
            localStorage.setItem("gfh_customer_user", JSON.stringify(nextUser));
            setUser(nextUser);
            setShowAuth(false);
          }}
        />
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "#f5f7fb", fontFamily: font.sans }}>
      {/* Shopee-style Orange Header */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          background: "linear-gradient(-180deg, #f53d2d, #f63)",
          color: color.white,
          boxShadow: "0 2px 8px rgba(0,0,0,0.12)",
        }}
      >
        {/* Top utility bar */}
        <div
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "6px 24px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 12,
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, opacity: 0.95 }}>
            <a href="/" style={{ color: color.white, textDecoration: "none" }}>Seller Centre</a>
            <span style={{ opacity: 0.5 }}>|</span>
            <span>GFH Furniture &amp; Decor</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ opacity: 0.95 }}>Notifications</span>
            <span style={{ opacity: 0.95 }}>Help</span>
            {user ? (
              <button
                onClick={() => setShowPortal(true)}
                style={{
                  background: "none",
                  border: "none",
                  color: color.white,
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                {user.name} (My Account)
              </button>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  onClick={() => setShowAuth(true)}
                  style={{ background: "none", border: "none", color: color.white, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
                >
                  Sign Up
                </button>
                <span style={{ opacity: 0.5 }}>|</span>
                <button
                  onClick={() => setShowAuth(true)}
                  style={{ background: "none", border: "none", color: color.white, fontSize: 12, fontWeight: 700, cursor: "pointer", padding: 0 }}
                >
                  Login
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Main search & cart row */}
        <div
          style={{
            maxWidth: 1240,
            margin: "0 auto",
            padding: "10px 24px 16px",
            display: "flex",
            alignItems: "center",
            gap: 24,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontFamily: font.serif, fontSize: 24, fontWeight: 700, color: color.white }}>
            <span>🛍️</span>
            <span>GFH Shop</span>
          </div>

          <div
            style={{
              flex: "1 1 320px",
              display: "flex",
              alignItems: "center",
              background: color.white,
              borderRadius: 4,
              padding: 3,
              boxShadow: "0 1px 4px rgba(0,0,0,0.08)",
            }}
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search furniture, decor, materials, or SKU..."
              style={{
                flex: 1,
                padding: "8px 12px",
                border: "none",
                background: "transparent",
                fontSize: 13.5,
                outline: "none",
                color: "#222",
              }}
            />
            <button
              type="button"
              style={{
                background: "#fb5533",
                color: color.white,
                border: "none",
                borderRadius: 3,
                padding: "8px 20px",
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              🔍
            </button>
          </div>

          <button
            onClick={() => setShowCart(true)}
            style={{
              position: "relative",
              background: "none",
              border: "none",
              color: color.white,
              fontSize: 22,
              cursor: "pointer",
              padding: "4px 8px",
            }}
            aria-label="Open cart"
          >
            🛒
            {cartCount > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: -2,
                  right: -2,
                  background: color.white,
                  color: "#ee4d2d",
                  fontSize: 11,
                  fontWeight: 700,
                  borderRadius: 999,
                  padding: "1px 6px",
                }}
              >
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <main style={{ maxWidth: 1240, margin: "0 auto", padding: "20px 24px 56px" }}>
        {/* Split Hero Banner */}
        <div
          style={{
            background: `linear-gradient(135deg, ${color.gfa800}, ${color.gfa500})`,
            color: color.white,
            borderRadius: 14,
            padding: "28px 32px",
            marginBottom: 20,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 20,
          }}
        >
          <div style={{ maxWidth: 560 }}>
            <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: "0.08em", opacity: 0.85, marginBottom: 8 }}>
              GFH Flagship Store
            </div>
            <h1 style={{ fontFamily: font.serif, fontSize: 30, fontWeight: 700, margin: "0 0 8px" }}>
              Curated Filipino Furniture &amp; Decor
            </h1>
            <p style={{ margin: 0, fontSize: 14, opacity: 0.9, lineHeight: 1.5 }}>
              Shop ready-to-ship showroom pieces and made-to-order Narra, Mahogany, Rattan, and Capiz creations.
            </p>
          </div>

          {featuredProducts.length > 0 && (
            <div style={{ display: "flex", gap: 10 }}>
              {featuredProducts.slice(0, 3).map((fp) => (
                <button
                  key={fp.id}
                  onClick={() => setQuickView(fp)}
                  style={{
                    width: 96,
                    padding: 6,
                    borderRadius: 10,
                    border: "1px solid rgba(255,255,255,0.25)",
                    background: "rgba(255,255,255,0.12)",
                    color: color.white,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <img
                    src={fp.image}
                    alt={fp.name}
                    style={{ width: "100%", height: 64, objectFit: "cover", borderRadius: 6, marginBottom: 4 }}
                  />
                  <div style={{ fontSize: 11, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {fp.name}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Pills + Sort Bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 20 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["All", ...CATEGORIES].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                style={{
                  padding: "8px 16px",
                  borderRadius: radius.pill,
                  border: `1px solid ${category === cat ? color.gfa500 : color.gfa100}`,
                  background: category === cat ? color.gfa500 : color.white,
                  color: category === cat ? color.white : color.gfa800,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            style={{
              padding: "8px 12px",
              borderRadius: radius.control,
              border: `1px solid ${color.gfa100}`,
              background: color.white,
              fontSize: 13,
              color: color.gfa800,
            }}
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>

        {/* Modern Product Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(225px, 1fr))", gap: 16 }}>
          {activeProducts.map((p) => {
            const avail = availableQty(levels, orders, p.id);
            const liked = wishlist.includes(p.id);
            const soldCount = ((p.id * 7) % 45) + 12;
            return (
              <div
                key={p.id}
                style={{
                  background: color.white,
                  borderRadius: 12,
                  border: `1px solid ${color.gfa100}`,
                  overflow: "hidden",
                  display: "flex",
                  flexDirection: "column",
                  boxShadow: "0 1px 4px rgba(8,81,156,0.04)",
                }}
              >
                <div
                  onClick={() => setQuickView(p)}
                  style={{
                    position: "relative",
                    aspectRatio: "4 / 3",
                    background: color.gfa50,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    cursor: "pointer",
                  }}
                >
                  {p.image ? (
                    <img src={p.image} alt={p.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <span style={{ fontSize: 12, color: color.gfa300 }}>{p.category}</span>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(p.id);
                    }}
                    aria-label="Toggle wishlist"
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      width: 30,
                      height: 30,
                      borderRadius: "50%",
                      border: "none",
                      background: "rgba(255,255,255,0.92)",
                      color: liked ? "#dc2626" : color.gfa300,
                      fontSize: 15,
                      cursor: "pointer",
                    }}
                  >
                    ♥
                  </button>
                </div>

                <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 11, color: color.gfa300, fontWeight: 600 }}>{p.category}</span>
                    <Badge
                      tone={p.fulfilment === "Made-to-Order" ? "amber" : avail > 0 ? "green" : "red"}
                      label={p.fulfilment === "Made-to-Order" ? "Made to Order" : `${avail} left`}
                    />
                  </div>

                  <div
                    onClick={() => setQuickView(p)}
                    style={{ fontSize: 14, fontWeight: 600, color: color.gfa800, lineHeight: 1.3, cursor: "pointer" }}
                  >
                    {p.name}
                  </div>

                  <div style={{ fontSize: 11.5, color: color.gfa300 }}>
                    ★ 4.9 · {soldCount} sold
                  </div>

                  <div style={{ fontSize: 17, fontWeight: 700, color: color.gfa500, marginTop: "auto", paddingTop: 4 }}>
                    {formatPeso(p.retailPrice)}
                  </div>

                  <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                    <Button size="small" onClick={() => addToCart(p)}>
                      Add to Cart
                    </Button>
                    <Button size="small" variant="secondary" onClick={() => setQuickView(p)}>
                      Details
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* Quick View Modal */}
      {quickView && (
        <Modal
          title={quickView.name}
          onClose={() => setQuickView(null)}
          footer={
            <>
              <Button variant="secondary" onClick={() => setQuickView(null)}>Close</Button>
              <Button onClick={() => { addToCart(quickView); setQuickView(null); setShowCart(true); }}>
                Add to Cart · {formatPeso(quickView.retailPrice)}
              </Button>
            </>
          }
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 13.5, color: color.gfa800 }}>
            {quickView.image && (
              <img
                src={quickView.image}
                alt={quickView.name}
                style={{ width: "100%", height: 220, objectFit: "cover", borderRadius: 10 }}
              />
            )}
            <div style={{ fontSize: 18, fontWeight: 700, color: color.gfa500 }}>
              {formatPeso(quickView.retailPrice)}
            </div>
            <div><strong>SKU:</strong> {quickView.sku}</div>
            <div><strong>Category:</strong> {quickView.category} · {quickView.collection}</div>
            {quickView.material && <div><strong>Material:</strong> {quickView.material}</div>}
            {quickView.dimensions && <div><strong>Dimensions:</strong> {quickView.dimensions}</div>}
            {quickView.description && <p style={{ margin: 0, color: color.gfa300 }}>{quickView.description}</p>}
          </div>
        </Modal>
      )}

      {/* Slide-Over Cart Drawer */}
      {showCart && (
        <div
          onClick={() => setShowCart(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 50,
            background: "rgba(8,81,156,0.25)",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 400,
              height: "100%",
              background: color.white,
              padding: 20,
              display: "flex",
              flexDirection: "column",
              gap: 14,
              boxShadow: "-4px 0 24px rgba(0,0,0,0.12)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${color.gfa100}`, paddingBottom: 12 }}>
              <h2 style={{ fontFamily: font.serif, fontSize: 20, margin: 0, color: color.gfa800 }}>
                Your Cart ({cartCount})
              </h2>
              <button onClick={() => setShowCart(false)} style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: color.gfa300 }}>✕</button>
            </div>

            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
              {cart.length === 0 ? (
                <div style={{ padding: "40px 0", textAlign: "center", color: color.gfa300, fontSize: 13 }}>
                  Your cart is empty.
                </div>
              ) : (
                cart.map(({ product, qty }) => (
                  <div key={product.id} style={{ display: "flex", gap: 10, alignItems: "center", paddingBottom: 10, borderBottom: `1px solid ${color.gfa100}` }}>
                    <div style={{ width: 52, height: 52, borderRadius: 8, background: color.gfa50, overflow: "hidden", flexShrink: 0 }}>
                      {product.image && <img src={product.image} alt={product.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: color.gfa800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {product.name}
                      </div>
                      <div style={{ fontSize: 12, color: color.gfa500, fontWeight: 600 }}>
                        {formatPeso(product.retailPrice)}
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <button onClick={() => updateQty(product.id, -1)} style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${color.gfa100}`, background: color.white, cursor: "pointer" }}>-</button>
                      <span style={{ fontSize: 13, fontWeight: 600 }}>{qty}</span>
                      <button onClick={() => updateQty(product.id, 1)} style={{ width: 24, height: 24, borderRadius: 6, border: `1px solid ${color.gfa100}`, background: color.white, cursor: "pointer" }}>+</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div style={{ borderTop: `1px solid ${color.gfa100}`, paddingTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 4 }}>Delivery Option</div>
                <select
                  value={deliveryMethod}
                  onChange={(e) => setDeliveryMethod(e.target.value as DeliveryMethod)}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: radius.control, border: `1px solid ${color.gfa100}`, fontSize: 13 }}
                >
                  <option value="Standard Delivery">Delivery</option>
                  <option value="Customer Pickup">Pickup</option>
                  <option value="White-Glove Delivery">Setup &amp; Delivery</option>
                </select>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: 16, color: color.gfa800 }}>
                <span>Total</span>
                <span>{formatPeso(total)}</span>
              </div>
              <Button disabled={cart.length === 0} onClick={handleCheckout}>
                Place Order · {formatPeso(total)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {orderPlaced && (
        <Modal
          title="Order Placed!"
          onClose={() => setOrderPlaced(null)}
          footer={<Button onClick={() => setOrderPlaced(null)}>Done</Button>}
        >
          <p style={{ fontSize: 13.5, color: color.gfa800, margin: 0 }}>
            Thank you! Your order <strong>{orderPlaced}</strong> has been received.
          </p>
        </Modal>
      )}
    </div>
  );
}
