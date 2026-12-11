import { useState } from "react"
import Image from "next/image"
import { color, font, radius, shadow } from "./design-system/tokens"
import {
  formatCurrency,
  formatDate,
  formatNumber,
} from "./design-system/format"
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Tag,
} from "./design-system/primitives"
import { SearchInput } from "./design-system/table"
import {
  Checkbox,
  DateInput,
  Label,
  NumberInput,
  Select,
  Textarea,
} from "./design-system/inputs"
import {
  IconCheck,
  IconProducts,
  IconSales,
  IconTrash,
} from "./design-system/icons"
import { useToast } from "./design-system/toast"
import { useStore, actions } from "./data/store"
import { availableQty } from "./data/selectors"
import { daysFromToday } from "./data/dates"
import {
  leadTimeDays,
  leadTimeText,
  type Category,
  type Product,
} from "./data/catalog"
import {
  ZONES,
  computeFees,
  earliestDelivery,
  feesTotal,
  itemsTotal,
  orderTotal,
  priceFor,
  type DeliveryMethod,
  type SalesOrder,
  type Zone,
} from "./data/sales"

type Cart = Record<number, number>
type CategoryFilter = "All" | Category
type PortalScreen = "catalogue" | "checkout"
const DELIVERY_OPTIONS: { value: DeliveryMethod; label: string }[] = [
  { value: "Customer Pickup", label: "Pick up from our store" },
  { value: "Standard Delivery", label: "Deliver to my address" },
  { value: "White-Glove Delivery", label: "Deliver, place, and unpack" },
]

function ProductPhoto({ product }: { product: Product }) {
  const [failed, setFailed] = useState(false)
  if (product.image && !failed) {
    return (
      <div style={{ width: "100%", height: 148, position: "relative" }}>
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 700px) 100vw, 260px"
          onError={() => setFailed(true)}
          style={{ objectFit: "cover" }}
        />
      </div>
    )
  }
  return (
    <div
      style={{
        height: 148,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: product.hue,
        color: color.gfa300,
      }}
    >
      <IconProducts size={36} />
    </div>
  )
}

function Receipt({
  order,
  customerEmail,
  onContinue,
}: {
  order: SalesOrder
  customerEmail: string
  onContinue: () => void
}) {
  return (
    <Card style={{ maxWidth: 760, margin: "0 auto" }}>
      <div className="receipt-print">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 24,
            paddingBottom: 20,
            borderBottom: `2px solid ${color.gfa800}`,
          }}
        >
          <div>
            <div
              style={{
                fontFamily: font.serif,
                fontSize: 24,
                fontWeight: 700,
                color: color.gfa800,
              }}
            >
              GFH Corp
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 11,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: color.gfa300,
              }}
            >
              Goods, Furniture &amp; Home Aesthetic
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontFamily: font.serif,
                fontSize: 22,
                fontWeight: 700,
                color: color.gfa800,
              }}
            >
              Order receipt
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 12,
                color: color.gfa300,
                marginTop: 4,
              }}
            >
              {order.orderNumber} · {formatDate(order.date)}
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 24,
            padding: "20px 0",
          }}
        >
          <div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 10.5,
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: 0.6,
                color: color.gfa300,
              }}
            >
              Billed to
            </div>
            <div
              style={{
                fontFamily: font.serif,
                fontSize: 16,
                fontWeight: 600,
                color: color.gfa800,
                marginTop: 5,
              }}
            >
              {order.customerName}
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 12,
                color: color.ink,
                marginTop: 3,
              }}
            >
              {customerEmail}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <Badge label={order.status} tone="amber" />
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 12,
                color: color.ink,
                marginTop: 8,
              }}
            >
              {order.deliveryMethod}
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 12,
                color: color.gfa300,
                marginTop: 3,
              }}
            >
              Requested {formatDate(order.deliveryDate)}
            </div>
          </div>
        </div>

        <div
          style={{
            border: `1px solid ${color.gfa100}`,
            borderRadius: radius.card,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0,1fr) 60px 110px 120px",
              gap: 12,
              padding: "9px 14px",
              background: color.gfa50,
              fontFamily: font.sans,
              fontSize: 10.5,
              fontWeight: 700,
              textTransform: "uppercase",
              color: color.gfa300,
            }}
          >
            <span>Item</span>
            <span>Qty</span>
            <span style={{ textAlign: "right" }}>Unit price</span>
            <span style={{ textAlign: "right" }}>Amount</span>
          </div>
          {order.items.map((line) => (
            <div
              key={line.productId}
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0,1fr) 60px 110px 120px",
                gap: 12,
                padding: "12px 14px",
                borderTop: `1px solid ${color.gfa100}`,
                alignItems: "center",
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: font.sans,
                    fontSize: 12.5,
                    fontWeight: 600,
                    color: color.ink,
                  }}
                >
                  {line.productName}
                </div>
                <div
                  style={{
                    fontFamily: font.sans,
                    fontSize: 10.5,
                    color: color.gfa300,
                    marginTop: 2,
                  }}
                >
                  {line.sku}
                  {line.madeToOrder ? " · Made to order" : ""}
                </div>
              </div>
              <span style={{ fontFamily: font.sans, fontSize: 12.5 }}>
                {line.qty}
              </span>
              <span
                style={{
                  fontFamily: font.sans,
                  fontSize: 12.5,
                  textAlign: "right",
                }}
              >
                {formatCurrency(line.unitPrice)}
              </span>
              <span
                style={{
                  fontFamily: font.serif,
                  fontSize: 13,
                  fontWeight: 700,
                  color: color.gfa800,
                  textAlign: "right",
                }}
              >
                {formatCurrency(line.qty * line.unitPrice)}
              </span>
            </div>
          ))}
        </div>

        <div
          style={{
            width: 300,
            marginLeft: "auto",
            paddingTop: 18,
            display: "grid",
            gap: 7,
            fontFamily: font.sans,
            fontSize: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: color.gfa300,
            }}
          >
            <span>Items</span>
            <span>{formatCurrency(itemsTotal(order))}</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              color: color.gfa300,
            }}
          >
            <span>Services &amp; delivery</span>
            <span>{formatCurrency(feesTotal(order))}</span>
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: `1px solid ${color.gfa100}`,
              paddingTop: 9,
              fontFamily: font.serif,
              fontSize: 19,
              fontWeight: 700,
              color: color.gfa800,
            }}
          >
            <span>Total</span>
            <span>{formatCurrency(orderTotal(order))}</span>
          </div>
        </div>

        <div
          style={{
            marginTop: 24,
            padding: 14,
            borderRadius: radius.control,
            background: color.gfa50,
            fontFamily: font.sans,
            fontSize: 11.5,
            color: color.gfa300,
          }}
        >
          This receipt confirms that your order was received. Payment status is
          pending; a sales representative will confirm availability, delivery
          details, and payment instructions.
        </div>

        <div
          className="receipt-print-actions"
          style={{
            display: "flex",
            justifyContent: "flex-end",
            gap: 10,
            marginTop: 20,
          }}
        >
          <Button variant="secondary" onClick={onContinue}>
            Continue shopping
          </Button>
          <Button onClick={() => window.print()}>Print receipt</Button>
        </div>
      </div>
    </Card>
  )
}

export default function CustomerPortal({ userName }: { userName: string }) {
  const { products, levels, orders, customers } = useStore()
  const toast = useToast()
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState<CategoryFilter>("All")
  const [cart, setCart] = useState<Cart>({})
  const [customerId, setCustomerId] = useState(customers[0]?.id ?? 0)
  const [method, setMethod] = useState<DeliveryMethod>("Standard Delivery")
  const [zone, setZone] = useState<Zone>("Metro Manila")
  const [deliveryDate, setDeliveryDate] = useState("")
  const [assembly, setAssembly] = useState(false)
  const [installation, setInstallation] = useState(false)
  const [notes, setNotes] = useState("")
  const [receipt, setReceipt] = useState<SalesOrder | null>(null)
  const [screen, setScreen] = useState<PortalScreen>("catalogue")

  const customer =
    customers.find((item) => item.id === customerId) ?? customers[0]
  const catalogue = products.filter((product) => product.status === "Active")
  const categories = Array.from(
    new Set(catalogue.map((product) => product.category)),
  )
  const shown = catalogue.filter((product) => {
    const query = search.toLowerCase().trim()
    return (
      (category === "All" || product.category === category) &&
      (!query ||
        product.name.toLowerCase().includes(query) ||
        product.sku.toLowerCase().includes(query))
    )
  })
  const cartLines = Object.entries(cart)
    .map(([id, qty]) => ({
      product: catalogue.find((product) => product.id === Number(id)),
      qty,
    }))
    .filter(
      (line): line is { product: Product; qty: number } =>
        Boolean(line.product) && line.qty > 0,
    )
  const units = cartLines.reduce((sum, line) => sum + line.qty, 0)
  const feeLines = cartLines.map(({ product, qty }) => ({
    qty,
    assemblyRequired: product.assemblyRequired,
    promisedDate:
      product.fulfilment === "Made-to-Order"
        ? daysFromToday(leadTimeDays(product))
        : null,
  }))
  const anyAssembly = feeLines.some((line) => line.assemblyRequired)
  const fees = computeFees(
    feeLines,
    method,
    zone,
    assembly && anyAssembly,
    installation,
  )
  const itemSubtotal = cartLines.reduce(
    (sum, line) => sum + priceFor(customer, line.product) * line.qty,
    0,
  )
  const total = itemSubtotal + fees.delivery + fees.assembly + fees.installation
  const earliest = earliestDelivery(feeLines, method, zone)
  const requestedDate = deliveryDate || earliest
  const hasStockIssue = cartLines.some(
    ({ product, qty }) =>
      product.fulfilment === "In Stock" &&
      qty > availableQty(levels, orders, product.id),
  )

  const setQuantity = (productId: number, quantity: number) => {
    setCart((current) => {
      const next = { ...current }
      if (!Number.isFinite(quantity) || quantity <= 0) delete next[productId]
      else next[productId] = Math.floor(quantity)
      return next
    })
  }

  const showScreen = (nextScreen: PortalScreen) => {
    document.getElementById("customer-portal-top")?.scrollIntoView()
    setScreen(nextScreen)
  }

  const placeOrder = () => {
    if (!customer || cartLines.length === 0 || hasStockIssue) return
    const order = actions.createOrder({
      customerId: customer.id,
      lines: cartLines.map(({ product, qty }) => ({
        productId: product.id,
        qty,
        unitPrice: priceFor(customer, product),
      })),
      method,
      zone,
      deliveryDate: requestedDate,
      assembly: assembly && anyAssembly,
      installation,
      notes: notes.trim(),
      rep: `${customer.contactPerson} via Customer Portal (${userName})`,
    })
    setReceipt(order)
    setCart({})
    toast(`Order ${order.orderNumber} placed`)
  }

  if (receipt) {
    return (
      <>
        <PageHeader
          title="Thank you for your order"
          description="Your order is now visible to the sales team. Save or print the receipt for your records."
        />
        <Receipt
          order={receipt}
          customerEmail={customer?.email ?? ""}
          onContinue={() => {
            setReceipt(null)
            setScreen("catalogue")
          }}
        />
      </>
    )
  }

  return (
    <>
      <section
        id="customer-portal-top"
        className="mb-5 overflow-hidden rounded-[28px] bg-[#26352d] px-6 py-7 text-[#fffdf7] shadow-[0_18px_50px_rgba(48,39,29,0.14)] sm:px-8 sm:py-9"
      >
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="mb-3 text-[11px] font-semibold tracking-[0.18em] text-[#c9b995] uppercase">
              {screen === "catalogue" ? "The home collection" : "Checkout"}
            </p>
            <h1 className="font-serif text-3xl leading-tight font-semibold sm:text-4xl">
              {screen === "catalogue"
                ? "Pieces made for living well."
                : "Review your order."}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#e2ddd1]">
              {screen === "catalogue"
                ? "Browse furniture and decor, add your favorites, then choose pickup or delivery at checkout."
                : "Check your items, choose pickup or delivery, and place your order when everything looks right."}
            </p>
          </div>
          <span className="rounded-full border border-[#c9b995]/45 bg-white/10 px-4 py-2 text-xs font-semibold text-[#fffdf7]">
            {units} item{units === 1 ? "" : "s"} in your cart
          </span>
        </div>
      </section>

      <div
        id="catalogue"
        className="customer-portal-layout"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: 20,
          alignItems: "start",
        }}
      >
        <div style={{ display: screen === "catalogue" ? "block" : "none" }}>
          <Card style={{ marginBottom: 16 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search furniture, decor, or SKU…"
              />
              <div style={{ flex: "0 1 210px" }}>
                <Select
                  value={category}
                  onChange={(value) => setCategory(value as CategoryFilter)}
                  options={[
                    { value: "All", label: "All categories" },
                    ...categories.map((item) => ({ value: item, label: item })),
                  ]}
                />
              </div>
            </div>
          </Card>

          {shown.length === 0 ? (
            <Card>
              <EmptyState
                icon={<IconProducts size={28} />}
                message="No products match your search."
              />
            </Card>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                gap: 16,
              }}
            >
              {shown.map((product) => {
                const available = availableQty(levels, orders, product.id)
                const canOrder =
                  product.fulfilment === "Made-to-Order" || available > 0
                return (
                  <div
                    key={product.id}
                    style={{
                      background: color.white,
                      border: `1px solid ${color.gfa100}`,
                      borderRadius: radius.card,
                      boxShadow: shadow.rest,
                      overflow: "hidden",
                    }}
                  >
                    <ProductPhoto product={product} />
                    <div style={{ padding: 16 }}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <Tag label={product.category} />
                        <span
                          style={{
                            fontFamily: font.sans,
                            fontSize: 10.5,
                            color: color.gfa300,
                          }}
                        >
                          {product.sku}
                        </span>
                      </div>
                      <div
                        style={{
                          fontFamily: font.serif,
                          fontSize: 16,
                          fontWeight: 600,
                          color: color.gfa800,
                          lineHeight: 1.3,
                          marginTop: 10,
                          minHeight: 42,
                        }}
                      >
                        {product.name}
                      </div>
                      <div
                        style={{
                          fontFamily: font.sans,
                          fontSize: 11.5,
                          color: color.gfa300,
                          marginTop: 5,
                          minHeight: 32,
                        }}
                      >
                        {product.material}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-end",
                          gap: 8,
                          marginTop: 14,
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontFamily: font.serif,
                              fontSize: 19,
                              fontWeight: 700,
                              color: color.gfa800,
                            }}
                          >
                            {formatCurrency(priceFor(customer, product))}
                          </div>
                          <div
                            style={{
                              fontFamily: font.sans,
                              fontSize: 10.5,
                              color: color.gfa300,
                              marginTop: 2,
                            }}
                          >
                            {product.fulfilment === "Made-to-Order"
                              ? `Ready in ${leadTimeText(product)}`
                              : `${formatNumber(available)} available`}
                          </div>
                        </div>
                        <Button
                          size="small"
                          disabled={!canOrder}
                          onClick={() =>
                            setQuantity(product.id, (cart[product.id] ?? 0) + 1)
                          }
                        >
                          {canOrder ? "Add to cart" : "Unavailable"}
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {screen === "catalogue" && units > 0 && (
          <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#d8d0c0] bg-[#fffdf8]/95 px-5 py-4 shadow-[0_18px_45px_rgba(48,39,29,0.18)] backdrop-blur sm:px-6">
            <div>
              <p className="font-serif text-lg font-semibold text-[#26352d]">
                Your order is ready to review
              </p>
              <p className="mt-1 text-xs text-[#817663]">
                {formatNumber(units)} item{units === 1 ? "" : "s"} ·{" "}
                {formatCurrency(itemSubtotal)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => showScreen("checkout")}
              className="min-h-11 rounded-full bg-[#26352d] px-6 text-sm font-semibold text-[#fffdf7] transition-colors hover:bg-[#35483c]"
            >
              View order / Checkout
            </button>
          </div>
        )}

        <Card
          style={
            screen === "checkout"
              ? { width: "100%", maxWidth: 860, margin: "0 auto" }
              : { display: "none" }
          }
        >
          <button
            type="button"
            onClick={() => showScreen("catalogue")}
            className="mb-6 inline-flex min-h-9 items-center rounded-full border border-[#c8bda9] px-4 text-xs font-semibold text-[#4d5d52] transition-colors hover:bg-[#eee8dd]"
          >
            ← Back to shopping
          </button>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: font.serif,
                  fontSize: 18,
                  fontWeight: 700,
                  color: color.gfa800,
                }}
              >
                Your order
              </div>
              <div
                style={{
                  fontFamily: font.sans,
                  fontSize: 11.5,
                  color: color.gfa300,
                  marginTop: 3,
                }}
              >
                {formatNumber(units)} units
              </div>
            </div>
            <IconSales size={22} />
          </div>

          {cartLines.length === 0 ? (
            <EmptyState
              icon={<IconSales size={26} />}
              message="Your cart is empty. Add a product to begin."
            />
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {cartLines.map(({ product, qty }) => {
                const available = availableQty(levels, orders, product.id)
                const tooMany =
                  product.fulfilment === "In Stock" && qty > available
                return (
                  <div
                    key={product.id}
                    style={{
                      paddingBottom: 12,
                      borderBottom: `1px solid ${color.gfa100}`,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div>
                        <div
                          style={{
                            fontFamily: font.sans,
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: color.ink,
                          }}
                        >
                          {product.name}
                        </div>
                        <div
                          style={{
                            fontFamily: font.serif,
                            fontSize: 13,
                            fontWeight: 700,
                            color: color.gfa800,
                            marginTop: 3,
                          }}
                        >
                          {formatCurrency(priceFor(customer, product) * qty)}
                        </div>
                      </div>
                      <Button
                        variant="secondary"
                        size="small"
                        icon={<IconTrash size={12} />}
                        onClick={() => setQuantity(product.id, 0)}
                      >
                        Remove
                      </Button>
                    </div>
                    <div style={{ width: 90, marginTop: 8 }}>
                      <NumberInput
                        value={qty}
                        onChange={(value) => setQuantity(product.id, value)}
                        min={1}
                        max={
                          product.fulfilment === "In Stock"
                            ? available
                            : undefined
                        }
                      />
                    </div>
                    {tooMany && (
                      <div
                        style={{
                          fontFamily: font.sans,
                          fontSize: 11,
                          fontWeight: 600,
                          color: color.statusRed,
                          marginTop: 5,
                        }}
                      >
                        Only {available} available
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div style={{ marginTop: 18 }}>
            <Label htmlFor="portal-customer">Customer account</Label>
            <Select
              id="portal-customer"
              value={String(customerId)}
              onChange={(value) => setCustomerId(Number(value))}
              options={customers.map((item) => ({
                value: String(item.id),
                label: item.name,
              }))}
            />
            {customer && (
              <div
                style={{
                  fontFamily: font.sans,
                  fontSize: 11,
                  color: color.gfa300,
                  marginTop: 5,
                }}
              >
                {customer.email} ·{" "}
                {customer.tier
                  ? `${customer.tier} trade pricing`
                  : "Retail pricing"}
              </div>
            )}
          </div>

          <div style={{ marginTop: 14 }}>
            <Label htmlFor="portal-method">Pickup or delivery?</Label>
            <Select
              id="portal-method"
              value={method}
              onChange={(value) => setMethod(value as DeliveryMethod)}
              options={DELIVERY_OPTIONS}
            />
          </div>
          <div style={{ marginTop: 14 }}>
            <Label htmlFor="portal-zone">Where should we deliver?</Label>
            <Select
              id="portal-zone"
              value={zone}
              onChange={(value) => setZone(value as Zone)}
              disabled={method === "Customer Pickup"}
              options={ZONES.map((item) => ({ value: item, label: item }))}
            />
          </div>
          <div style={{ marginTop: 14 }}>
            <Label htmlFor="portal-date">Preferred date</Label>
            <DateInput
              id="portal-date"
              value={requestedDate}
              onChange={setDeliveryDate}
            />
            {cartLines.length > 0 && (
              <div
                style={{
                  fontFamily: font.sans,
                  fontSize: 10.5,
                  color: color.gfa300,
                  marginTop: 5,
                }}
              >
                First available: {formatDate(earliest)}
              </div>
            )}
          </div>

          <div
            style={{
              display: "grid",
              gap: 9,
              marginTop: 14,
              padding: 12,
              borderRadius: radius.control,
              background: color.gfa50,
            }}
          >
            <Checkbox
              checked={assembly && anyAssembly}
              onChange={setAssembly}
              label={
                anyAssembly ? "Assemble my furniture" : "No assembly needed"
              }
            />
            <Checkbox
              checked={installation}
              onChange={setInstallation}
              label="Install wall-mounted items"
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <Label htmlFor="portal-notes">Notes for our team</Label>
            <Textarea
              id="portal-notes"
              value={notes}
              onChange={setNotes}
              rows={2}
              placeholder="Tell us about access, placement, or who to contact…"
            />
          </div>

          <div
            style={{
              display: "grid",
              gap: 7,
              marginTop: 16,
              paddingTop: 16,
              borderTop: `1px solid ${color.gfa100}`,
              fontFamily: font.sans,
              fontSize: 12,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: color.gfa300,
              }}
            >
              <span>Items</span>
              <span>{formatCurrency(itemSubtotal)}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                color: color.gfa300,
              }}
            >
              <span>Services &amp; delivery</span>
              <span>
                {formatCurrency(
                  fees.delivery + fees.assembly + fees.installation,
                )}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontFamily: font.serif,
                fontSize: 21,
                fontWeight: 700,
                color: color.gfa800,
                paddingTop: 5,
              }}
            >
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>

          <div style={{ marginTop: 16 }}>
            <Button
              disabled={cartLines.length === 0 || hasStockIssue || !customer}
              icon={<IconCheck size={13} />}
              onClick={placeOrder}
            >
              Place order &amp; get receipt
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
