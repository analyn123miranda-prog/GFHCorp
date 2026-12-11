// Unified sidebar (§4.5). Identical across all three GFA systems — only the
// `division` subtitle text differs between apps.
import type { ReactNode } from "react"
import { color, font, motion, radius } from "./design-system/tokens"
import {
  IconDashboard,
  IconInventory,
  IconProducts,
  IconSupplier,
  IconSales,
  IconReports,
  IconMenu,
} from "./design-system/icons"
import { Avatar } from "./design-system/account"

export type NavKey = "dashboard" | "pos" | "inventory" | "products" | "procurement" | "sales" | "reports"

export const NAV_ITEMS: {
  key: NavKey
  label: string
  icon: (size?: number) => ReactNode
}[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    icon: (s) => <IconDashboard size={s} />,
  },
  {
    key: "pos",
    label: "Point of Sale",
    icon: (s) => <IconSales size={s} />,
  },
  {
    key: "inventory",
    label: "Inventory",
    icon: (s) => <IconInventory size={s} />,
  },
  {
    key: "products",
    label: "Products",
    icon: (s) => <IconProducts size={s} />,
  },
  {
    key: "procurement",
    label: "Supplier & Procurement",
    icon: (s) => <IconSupplier size={s} />,
  },
  {
    key: "sales",
    label: "Sales & Customers",
    icon: (s) => <IconSales size={s} />,
  },
  {
    key: "reports",
    label: "Reports & Admin",
    icon: (s) => <IconReports size={s} />,
  },
]

export function Sidebar({
  collapsed,
  onToggle,
  activeNav,
  onNavChange,
  division,
  userName,
  userInitials,
  userRole,
}: {
  collapsed: boolean
  onToggle: () => void
  activeNav: NavKey
  onNavChange: (key: NavKey) => void
  division: string
  userName: string
  userInitials: string
  userRole: string
}) {
  const width = collapsed ? 64 : 240
  return (
    <div
      style={{
        width,
        flexShrink: 0,
        background: color.gfa800,
        display: "flex",
        flexDirection: "column",
        transition: `width ${motion.base}`,
        overflow: "hidden",
      }}
    >
      {/* Wordmark */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: collapsed ? "center" : "space-between",
          padding: collapsed ? "20px 0" : "20px 18px 16px",
        }}
      >
        {!collapsed && (
          <div>
            <div
              style={{
                fontFamily: font.serif,
                fontWeight: 700,
                fontSize: 16,
                color: color.white,
                whiteSpace: "nowrap",
              }}
            >
              GFH Corp
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 11,
                color: color.gfa200,
                whiteSpace: "nowrap",
              }}
            >
              {division}
            </div>
          </div>
        )}
        <button
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: color.gfa200,
            display: "flex",
            minWidth: 32,
            minHeight: 32,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: radius.control,
            flexShrink: 0,
          }}
        >
          <IconMenu size={18} />
        </button>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "8px 10px", overflowY: "auto" }}>
        {NAV_ITEMS.map((item) => {
          const isActive = item.key === activeNav
          return (
            <button
              key={item.key}
              onClick={() => onNavChange(item.key)}
              title={collapsed ? item.label : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 11,
                width: "100%",
                padding: collapsed ? "11px 0" : "10px 12px",
                justifyContent: collapsed ? "center" : "flex-start",
                marginBottom: 3,
                background: isActive ? "rgba(255,255,255,0.12)" : "transparent",
                borderStyle: "solid",
                borderWidth: "0 0 0 3px",
                borderColor: isActive
                  ? `transparent transparent transparent ${color.gfa300}`
                  : "transparent",
                borderRadius: radius.control,
                cursor: "pointer",
                color: isActive ? color.white : color.gfa200,
                fontFamily: font.sans,
                fontSize: 13,
                fontWeight: isActive ? 600 : 500,
                transition: `background ${motion.fast}, color ${motion.fast}`,
                whiteSpace: "nowrap",
                textAlign: "left",
              }}
            >
              <span style={{ display: "flex", flexShrink: 0 }}>
                {item.icon(18)}
              </span>
              {!collapsed && item.label}
            </button>
          )
        })}
      </nav>

      {/* User mini-card */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: collapsed ? "14px 0" : "14px 16px",
          borderTop: "1px solid rgba(255,255,255,0.12)",
          justifyContent: collapsed ? "center" : "flex-start",
        }}
      >
        <Avatar initials={userInitials} size={30} />
        {!collapsed && (
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 12.5,
                fontWeight: 600,
                color: color.white,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {userName}
            </div>
            <div
              style={{
                fontFamily: font.sans,
                fontSize: 11,
                color: color.gfa200,
              }}
            >
              {userRole}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
