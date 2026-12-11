// Unified top bar (§4.5): 60px height, breadcrumb on the left, global search
// with ⌘K/Ctrl+K in the center-right, notification bell, account menu.
import { useEffect, useRef, useState } from "react";
import { color, font } from "./design-system/tokens";
import { IconSearch } from "./design-system/icons";
import { NotificationBell, AccountMenu, type GfaUser, type NotificationItem } from "./design-system/account";
import { NAV_ITEMS, type NavKey } from "./Sidebar";

export function TopBar({
  activeNav,
  user,
  onLogout,
  onSaveProfile,
  notifications,
  onMarkAllRead,
  onDismissNotification,
}: {
  activeNav: NavKey;
  user: GfaUser;
  onLogout: () => void;
  onSaveProfile: (patch: { name: string; email: string }) => void;
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onDismissNotification: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const activeLabel = NAV_ITEMS.find((n) => n.key === activeNav)?.label ?? "";

  useEffect(() => {
    function handler(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  return (
    <div
      style={{
        height: 60,
        flexShrink: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 20px",
        background: color.white,
        borderBottom: `1px solid ${color.gfa100}`,
      }}
    >
      <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        GFH Corp / <span style={{ color: color.gfa800, fontWeight: 600 }}>{activeLabel}</span>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 16, flexShrink: 0 }}>
        <div style={{ position: "relative", width: 260 }}>
          <span style={{ position: "absolute", left: 11, top: "50%", transform: "translateY(-50%)", color: color.gfa300 }}>
            <IconSearch size={15} />
          </span>
          <input
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKUs, orders, suppliers…"
            style={{
              width: "100%",
              padding: "8px 40px 8px 32px",
              fontFamily: font.sans,
              fontSize: 12.5,
              border: `1.5px solid ${color.gfa100}`,
              borderRadius: 8,
              outline: "none",
              color: color.ink,
              background: color.gfa50,
            }}
          />
          <span
            style={{
              position: "absolute",
              right: 8,
              top: "50%",
              transform: "translateY(-50%)",
              fontFamily: font.sans,
              fontSize: 10,
              color: color.gfa200,
              border: `1px solid ${color.gfa100}`,
              borderRadius: 4,
              padding: "1px 5px",
            }}
          >
            ⌘K
          </span>
        </div>

        <NotificationBell notifications={notifications} onMarkAllRead={onMarkAllRead} onDismiss={onDismissNotification} />
        <AccountMenu user={user} onLogout={onLogout} onSaveProfile={onSaveProfile} />
      </div>
    </div>
  );
}
