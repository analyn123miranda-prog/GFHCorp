// GFH Corp unified design system — account menu + notifications (§4.5, §4.6)
// Account menu is a MODAL pattern everywhere (not Furniture & Decor's old
// drawer variant) so the flow is pixel-identical across all three apps.
import { useState, type ReactNode } from "react";
import { color, radius, shadow, font, motion } from "./tokens";
import { formatRelativeTime } from "./format";
import { IconBell, IconUser, IconSettings, IconLogout, IconChevron, IconCheck } from "./icons";
import { Modal } from "./overlay";
import { Button } from "./primitives";
import { TextInput, Label } from "./inputs";

export type GfaUser = {
  name: string;
  email: string;
  role: string;
  org: string;
  initials: string;
  lastSignIn: string; // already formatted, e.g. "27 Sep 2026, 8:12 AM"
};

export type NotificationItem = {
  id: string;
  category: string; // vertical-specific label, e.g. "Stock", "Order", "Service", "PO"
  text: string;
  time: string; // ISO-ish timestamp
  read: boolean;
};

// ─── Notification bell ──────────────────────────────────────────────────

export function NotificationBell({
  notifications,
  onMarkAllRead,
  onDismiss,
}: {
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onDismiss: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Notifications"
        style={{
          position: "relative",
          background: "none",
          border: "none",
          cursor: "pointer",
          color: color.gfa800,
          display: "flex",
          minWidth: 40,
          minHeight: 40,
          alignItems: "center",
          justifyContent: "center",
          borderRadius: radius.control,
        }}
      >
        <IconBell size={19} />
        {unread > 0 && (
          <span
            style={{
              position: "absolute",
              top: 6,
              right: 8,
              background: "#e53e3e",
              color: color.white,
              fontFamily: font.sans,
              fontSize: 10,
              fontWeight: 700,
              borderRadius: 999,
              minWidth: 15,
              height: 15,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 3px",
            }}
          >
            {unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 50 }} />
          <div
            style={{
              position: "absolute",
              top: "120%",
              right: 0,
              width: 340,
              maxHeight: 420,
              overflowY: "auto",
              background: color.white,
              border: `1px solid ${color.gfa100}`,
              borderRadius: radius.card,
              boxShadow: shadow.overlay,
              zIndex: 60,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: `1px solid ${color.gfa100}` }}>
              <span style={{ fontFamily: font.serif, fontSize: 15, fontWeight: 700, color: color.gfa800 }}>
                Notifications {unread > 0 && <span style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, background: "#e53e3e", color: color.white, borderRadius: 10, padding: "1px 7px", marginLeft: 4 }}>{unread}</span>}
              </span>
              <button onClick={onMarkAllRead} style={{ background: "none", border: "none", cursor: "pointer", fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa500 }}>
                Mark all read
              </button>
            </div>
            {notifications.length === 0 ? (
              <div style={{ padding: 24, textAlign: "center", fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>You're all caught up.</div>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    display: "flex",
                    gap: 10,
                    padding: "12px 16px",
                    borderBottom: `1px solid ${color.gfa50}`,
                    background: n.read ? color.white : color.gfa50,
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <span
                      style={{
                        display: "inline-block",
                        fontFamily: font.sans,
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: 0.3,
                        textTransform: "uppercase",
                        color: color.gfa500,
                        marginBottom: 3,
                      }}
                    >
                      {n.category}
                    </span>
                    <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.ink, lineHeight: 1.4 }}>{n.text}</div>
                    <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginTop: 3 }}>{formatRelativeTime(n.time)}</div>
                  </div>
                  <button onClick={() => onDismiss(n.id)} aria-label="Dismiss" style={{ background: "none", border: "none", cursor: "pointer", color: color.gfa200, alignSelf: "flex-start" }}>
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Account menu (avatar → dropdown → modals) ──────────────────────────

export function AccountMenu({
  user,
  onLogout,
  onSaveProfile,
}: {
  user: GfaUser;
  onLogout: () => void;
  onSaveProfile: (patch: { name: string; email: string }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [modal, setModal] = useState<"profile" | "settings" | null>(null);

  return (
    <div style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          background: "none",
          border: "none",
          cursor: "pointer",
          padding: "4px 6px 4px 4px",
          borderRadius: radius.pill,
        }}
      >
        <Avatar initials={user.initials} />
        <IconChevron dir={open ? "up" : "down"} size={12} />
      </button>
      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 50 }} />
          <div
            style={{
              position: "absolute",
              top: "120%",
              right: 0,
              width: 200,
              background: color.white,
              border: `1px solid ${color.gfa100}`,
              borderRadius: radius.card,
              boxShadow: shadow.overlay,
              zIndex: 60,
              overflow: "hidden",
            }}
          >
            <MenuItem icon={<IconUser size={14} />} label="My Profile" onClick={() => { setOpen(false); setModal("profile"); }} />
            <MenuItem icon={<IconSettings size={14} />} label="Account Settings" onClick={() => { setOpen(false); setModal("settings"); }} />
            <MenuItem icon={<IconLogout size={14} />} label="Sign Out" danger onClick={() => { setOpen(false); onLogout(); }} />
          </div>
        </>
      )}

      {modal === "profile" && (
        <Modal title="My Profile" onClose={() => setModal(null)} footer={<Button variant="secondary" onClick={() => setModal(null)}>Close</Button>}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
            <Avatar initials={user.initials} size={52} />
            <div>
              <div style={{ fontFamily: font.serif, fontSize: 17, fontWeight: 700, color: color.gfa800 }}>{user.name}</div>
              <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>{user.email}</div>
            </div>
          </div>
          <ProfileRow label="Role" value={user.role} />
          <ProfileRow label="Organization" value={user.org} />
          <ProfileRow label="Last sign-in" value={user.lastSignIn} />
          <div style={{ marginTop: 16 }}>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                setModal("settings");
              }}
            >
              Edit in Account Settings
            </Button>
          </div>
        </Modal>
      )}

      {modal === "settings" && (
        <AccountSettingsModal
          user={user}
          onClose={() => setModal(null)}
          onSave={(patch) => {
            onSaveProfile(patch);
            setModal(null);
          }}
        />
      )}
    </div>
  );
}

function AccountSettingsModal({ user, onClose, onSave }: { user: GfaUser; onClose: () => void; onSave: (patch: { name: string; email: string }) => void }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  return (
    <Modal
      title="Account Settings"
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => onSave({ name, email })} icon={<IconCheck size={13} />}>Save Changes</Button>
        </>
      }
    >
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="acct-name">Display Name</Label>
        <TextInput id="acct-name" value={name} onChange={setName} />
      </div>
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="acct-email">Email</Label>
        <TextInput id="acct-email" type="email" value={email} onChange={setEmail} />
      </div>
      <div>
        <Label>Role</Label>
        <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, padding: "9px 12px", background: color.gfa50, borderRadius: radius.control }}>
          {user.role} — contact your admin to change
        </div>
      </div>
    </Modal>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", padding: "9px 0", borderBottom: `1px solid ${color.gfa50}`, fontFamily: font.sans, fontSize: 13 }}>
      <span style={{ color: color.gfa300 }}>{label}</span>
      <span style={{ color: color.ink, fontWeight: 500 }}>{value}</span>
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }: { icon: ReactNode; label: string; onClick: () => void; danger?: boolean }) {
  const [hover, setHover] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        width: "100%",
        padding: "11px 14px",
        background: hover ? color.gfa50 : "transparent",
        border: "none",
        borderTop: `1px solid ${color.gfa50}`,
        cursor: "pointer",
        fontFamily: font.sans,
        fontSize: 13,
        fontWeight: 500,
        color: danger ? color.statusRed : color.ink,
        textAlign: "left",
        transition: `background ${motion.fast}`,
      }}
    >
      {icon}
      {label}
    </button>
  );
}

export function Avatar({ initials, size = 32 }: { initials: string; size?: number }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: color.gfa500,
        color: color.white,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: font.sans,
        fontWeight: 600,
        fontSize: size * 0.36,
        flexShrink: 0,
      }}
    >
      {initials}
    </span>
  );
}
