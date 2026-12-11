// Unified app shell (§4.5). Structurally identical across all three GFA
// systems: only the `division` string, the `notifications` seed data and the
// module components it renders differ.
import { useMemo, useRef, useState, type ReactNode } from "react"
import { color } from "./design-system/tokens"
import { ToastProvider } from "./design-system/toast"
import type { GfaUser, NotificationItem } from "./design-system/account"
import { Sidebar, type NavKey } from "./Sidebar"
import { TopBar } from "./TopBar"
import Dashboard from "./Dashboard"
import Inventory from "./Inventory"
import Products from "./Products"
import Procurement from "./Procurement"
import Sales from "./Sales"
import POS from "./POS"
import Reports from "./Reports"
import { useStore } from "./data/store"
import { buildAlerts } from "./data/selectors"

// Notifications are derived from the live data (stock, production, delivery,
// purchase-order and supplier-document alerts) plus events raised while the app
// is in use (new orders, finished production), so the bell can never disagree
// with the Dashboard or the modules. Read/dismissed state is kept here.
const isoLocal = (ms: number) => {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`
}

export function AppShell({
  user,
  onLogout,
}: {
  user: { name: string; email: string; role: string; initials: string }
  onLogout: () => void
}) {
  const initialNav: NavKey = "dashboard"
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [activeNav, setActiveNav] = useState<NavKey>(initialNav)
  // Modules the user has opened stay mounted (hidden when inactive) so work in
  // progress — created POs, orders, notes, filters — survives navigation.
  const [visited, setVisited] = useState<Set<NavKey>>(new Set([initialNav]))
  const mainRef = useRef<HTMLElement>(null)

  function navigate(key: NavKey) {
    setActiveNav(key)
    setVisited((v) => (v.has(key) ? v : new Set(v).add(key)))
    mainRef.current?.scrollTo({ top: 0 })
  }

  const [profile, setProfile] = useState({ name: user.name, email: user.email })

  // Render functions (not inline component types) so React keeps each module's state.
  const MODULES: Record<NavKey, () => ReactNode> = {
    dashboard: () => <Dashboard />,
    pos: () => <POS userName={profile.name} />,
    inventory: () => <Inventory userName={profile.name} />,
    products: () => (
      <Products userName={profile.name} userEmail={profile.email} />
    ),
    procurement: () => <Procurement userName={profile.name} />,
    sales: () => <Sales userName={profile.name} />,
    reports: () => <Reports user={user} />,
  }
  const store = useStore()
  const firstSeen = useRef(new Map<string, number>())
  const [readIds, setReadIds] = useState<Set<string>>(new Set())
  const [dismissed, setDismissed] = useState<Set<string>>(new Set())
  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = []
    const alerts = buildAlerts(
      store.products,
      store.levels,
      store.orders,
      store.pos,
    )
      .filter(
        (a) => a.severity === "red" || a.kind === "PO" || a.kind === "Delivery",
      )
      .slice(0, 5)
    for (const a of alerts) {
      if (!firstSeen.current.has(a.id))
        firstSeen.current.set(
          a.id,
          Date.now() - (firstSeen.current.size + 1) * 47 * 60_000,
        )
      items.push({
        id: `a-${a.id}`,
        category: a.kind,
        text: `${a.label}: ${a.title}. ${a.note}`,
        time: isoLocal(firstSeen.current.get(a.id)!),
        read: false,
      })
    }
    for (const e of store.events.filter((x) => x.notify))
      items.push({
        id: `e-${e.id}`,
        category: e.category === "Purchase Order" ? "PO" : e.category,
        text: e.text,
        time: `${e.at}:00`,
        read: false,
      })
    return items
      .filter((n) => !dismissed.has(n.id))
      .map((n) => ({ ...n, read: readIds.has(n.id) }))
      .sort((a, b) => (a.time < b.time ? 1 : -1))
  }, [
    store.products,
    store.levels,
    store.orders,
    store.pos,
    store.events,
    dismissed,
    readIds,
  ])

  const gfaUser: GfaUser = {
    name: profile.name,
    email: profile.email,
    role: user.role,
    org: "GFH Corp — Furniture & Decor",
    initials: user.initials,
    lastSignIn: "Today, 8:12 AM",
  }

  return (
    <ToastProvider>
      <div style={{ display: "flex", height: "100%", overflow: "hidden" }}>
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed((c) => !c)}
          activeNav={activeNav}
          onNavChange={navigate}
          division="Furniture & Decor"
          userName={gfaUser.name}
          userInitials={gfaUser.initials}
          userRole={gfaUser.role}
        />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            flex: 1,
            minWidth: 0,
            overflow: "hidden",
          }}
        >
          <TopBar
            activeNav={activeNav}
            user={gfaUser}
            onLogout={onLogout}
            onSaveProfile={(patch) => setProfile(patch)}
            notifications={notifications}
            onMarkAllRead={() =>
              setReadIds(new Set(notifications.map((n) => n.id)))
            }
            onDismissNotification={(id) =>
              setDismissed((d) => new Set(d).add(id))
            }
          />
          <main
            ref={mainRef}
            style={{
              flex: 1,
              overflowY: "auto",
              background: color.gfa50,
              padding: 24,
              position: "relative",
            }}
          >
            {(Object.keys(MODULES) as NavKey[]).map((key) => {
              if (!visited.has(key)) return null
              const active = key === activeNav
              return (
                <div
                  key={key}
                  aria-hidden={!active}
                  style={
                    active
                      ? { minWidth: 0 }
                      : {
                          position: "absolute",
                          top: 24,
                          left: 24,
                          right: 24,
                          visibility: "hidden",
                          pointerEvents: "none",
                          minWidth: 0,
                        }
                  }
                >
                  {MODULES[key]()}
                </div>
              )
            })}
          </main>
        </div>
      </div>
    </ToastProvider>
  )
}
