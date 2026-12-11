// GFH Corp unified design system — Administration tab (§5.6)
// Built ONCE and reused verbatim in all three systems: it is about the
// business and its users, not the product line. Only the seed data (users,
// audit entries) and the list of notification options are passed in per app.
import { Fragment, useMemo, useState, type ReactNode } from "react";
import { color, font, radius } from "./tokens";
import { Card, CardHeader, Badge, Button, Tabs, Tag, ExportButton } from "./primitives";
import { Table, type Column, SearchInput, FilterBar } from "./table";
import { Modal } from "./overlay";
import { Select, TextInput, Switch, Label } from "./inputs";
import { Avatar } from "./account";
import { IconPlus, IconCheck, IconClose } from "./icons";
import { useToast } from "./toast";
import { setCompactFigures, getCompactFigures } from "./format";
import type { StatusTone } from "./tokens";

// ─── Types & shared constants ────────────────────────────────────────────

export type AdminRole = "Admin" | "Manager" | "Staff";
export const ADMIN_ROLES: AdminRole[] = ["Admin", "Manager", "Staff"];
export type AdminUserStatus = "Active" | "Inactive" | "Pending";

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  status: AdminUserStatus;
  lastActive: string; // "YYYY-MM-DD HH:mm" or "—"
}

export interface AuditEntry {
  id: number;
  user: string;
  role: AdminRole;
  action: string;
  module: string;
  timestamp: string; // "YYYY-MM-DD HH:mm:ss"
  detail: string;
}

export interface NotificationOption {
  key: string;
  label: string;
  desc: string;
  channel: string;
  defaultOn: boolean;
}

// Module names match the sidebar nav labels 1:1 (also keeps the future Super
// Admin shell able to map to each system's sections, §9).
export const ADMIN_MODULES = ["Dashboard", "Inventory", "Products", "Supplier & Procurement", "Sales & Customers", "Reports & Admin"];

type Perm = { view: boolean; edit: boolean; delete: boolean };
export type PermissionMatrix = Record<AdminRole, Record<string, Perm>>;

const P = (view: boolean, edit: boolean, del: boolean): Perm => ({ view, edit, delete: del });

export const DEFAULT_PERMISSIONS: PermissionMatrix = {
  Admin: Object.fromEntries(ADMIN_MODULES.map((m) => [m, P(true, true, true)])),
  Manager: {
    Dashboard: P(true, false, false),
    Inventory: P(true, true, false),
    Products: P(true, true, false),
    "Supplier & Procurement": P(true, true, false),
    "Sales & Customers": P(true, true, false),
    "Reports & Admin": P(true, false, false),
  },
  Staff: {
    Dashboard: P(true, false, false),
    Inventory: P(true, true, false),
    Products: P(true, false, false),
    "Supplier & Procurement": P(true, false, false),
    "Sales & Customers": P(true, false, false),
    "Reports & Admin": P(false, false, false),
  },
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}
function nowStamp() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
function initialsOf(name: string) {
  return name.split(" ").filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "??";
}
function userTone(s: AdminUserStatus): StatusTone {
  return s === "Active" ? "green" : s === "Pending" ? "amber" : "neutral";
}

function SectionHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
      <div>
        <h2 style={{ fontFamily: font.serif, fontSize: 18, fontWeight: 700, color: color.gfa800, margin: 0 }}>{title}</h2>
        {description && <p style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa300, margin: "3px 0 0" }}>{description}</p>}
      </div>
      {action}
    </div>
  );
}

// ─── Root component ─────────────────────────────────────────────────────

type Section = "users" | "roles" | "audit" | "settings";

export function AdministrationTab({
  appName,
  currentUser,
  initialUsers,
  initialAudit,
  notificationOptions,
}: {
  appName: string; // e.g. "Home Appliances"
  currentUser: { name: string; email: string; role: AdminRole };
  initialUsers: AdminUser[];
  initialAudit: AuditEntry[];
  notificationOptions: NotificationOption[];
}) {
  const [section, setSection] = useState<Section>("users");
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [audit, setAudit] = useState<AuditEntry[]>(initialAudit);
  const [perms, setPerms] = useState<PermissionMatrix>(DEFAULT_PERMISSIONS);

  function log(action: string, module: string, detail: string) {
    setAudit((prev) => [{ id: Date.now() + Math.random(), user: currentUser.name, role: currentUser.role, action, module, timestamp: nowStamp(), detail }, ...prev]);
  }

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Tabs
          tabs={[
            { id: "users", label: "User Management", count: users.length },
            { id: "roles", label: "Roles & Permissions" },
            { id: "audit", label: "Audit Log", count: audit.length },
            { id: "settings", label: "System Settings" },
          ]}
          active={section}
          onChange={setSection}
        />
      </div>
      {/* Sections stay mounted (hidden) so drafts, filters and pagination survive tab switches. */}
      <div style={{ display: section === "users" ? "block" : "none" }}>
        <UserManagement users={users} setUsers={setUsers} log={log} currentUser={currentUser} />
      </div>
      <div style={{ display: section === "roles" ? "block" : "none" }}>
        <RolesMatrix perms={perms} setPerms={setPerms} log={log} />
      </div>
      <div style={{ display: section === "audit" ? "block" : "none" }}>
        <AuditLog audit={audit} />
      </div>
      <div style={{ display: section === "settings" ? "block" : "none" }}>
        <SystemSettings appName={appName} notificationOptions={notificationOptions} log={log} />
      </div>
    </div>
  );
}

// ─── User management ────────────────────────────────────────────────────

function UserManagement({ users, setUsers, log, currentUser }: { users: AdminUser[]; setUsers: (fn: (u: AdminUser[]) => AdminUser[]) => void; log: (a: string, m: string, d: string) => void; currentUser: { name: string; email: string; role: AdminRole } }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminRole | "">("");
  const [statusFilter, setStatusFilter] = useState<AdminUserStatus | "">("");
  const [inviting, setInviting] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const toast = useToast();

  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) => (!q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) && (!roleFilter || u.role === roleFilter) && (!statusFilter || u.status === statusFilter));
  }, [users, search, roleFilter, statusFilter]);

  const activeAdmins = users.filter((u) => u.role === "Admin" && u.status === "Active").length;
  const editing = editingId !== null ? users.find((u) => u.id === editingId) ?? null : null;

  const columns: Column<AdminUser>[] = [
    {
      key: "name",
      label: "User",
      sortable: true,
      sortValue: (u) => u.name.toLowerCase(),
      render: (u) => (
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar initials={initialsOf(u.name)} size={32} />
          <div>
            <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800 }}>{u.name}</div>
            <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.gfa300 }}>{u.email}</div>
          </div>
        </div>
      ),
    },
    { key: "role", label: "Role", sortable: true, sortValue: (u) => u.role, render: (u) => <Tag label={u.role} /> },
    { key: "status", label: "Status", sortable: true, sortValue: (u) => u.status, render: (u) => <Badge label={u.status} tone={userTone(u.status)} /> },
    { key: "last", label: "Last active", sortable: true, sortValue: (u) => u.lastActive, render: (u) => <span style={{ color: color.gfa300 }}>{u.lastActive === "—" ? "—" : u.lastActive}</span> },
    {
      key: "actions",
      label: "",
      align: "right",
      render: (u) => (
        <Button variant="secondary" size="small" onClick={() => setEditingId(u.id)}>
          Manage
        </Button>
      ),
    },
  ];

  return (
    <div>
      <SectionHeader
        title="User Management"
        description={`${users.filter((u) => u.status === "Active").length} active · ${users.filter((u) => u.status === "Pending").length} pending invitation · ${users.filter((u) => u.status === "Inactive").length} inactive`}
        action={<Button icon={<IconPlus size={13} />} onClick={() => setInviting(true)}>Invite User</Button>}
      />
      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search by name or email…" />
          <Select value={roleFilter} onChange={(v) => setRoleFilter(v as AdminRole | "")} options={[{ value: "", label: "All Roles" }, ...ADMIN_ROLES.map((r) => ({ value: r, label: r }))]} />
          <Select value={statusFilter} onChange={(v) => setStatusFilter(v as AdminUserStatus | "")} options={[{ value: "", label: "All Statuses" }, ...(["Active", "Pending", "Inactive"] as const).map((s) => ({ value: s, label: s }))]} />
        </FilterBar>
        <Table columns={columns} rows={rows} pageSize={8} emptyMessage="No users match your filters." />
      </Card>

      {inviting && (
        <InviteModal
          existingEmails={users.map((u) => u.email.toLowerCase())}
          onClose={() => setInviting(false)}
          onInvite={(name, email, role) => {
            setUsers((prev) => [...prev, { id: Date.now(), name, email, role, status: "Pending", lastActive: "—" }]);
            log("User invited", "Administration", `Invited ${email} as ${role}`);
            toast(`✓ Invitation sent to ${email}`);
            setInviting(false);
          }}
        />
      )}

      {editing && (
        <ManageUserModal
          user={editing}
          isSelf={editing.email.toLowerCase() === currentUser.email.toLowerCase()}
          isLastAdmin={editing.role === "Admin" && editing.status === "Active" && activeAdmins <= 1}
          onClose={() => setEditingId(null)}
          onSave={(role, status) => {
            const changes: string[] = [];
            if (role !== editing.role) changes.push(`role ${editing.role} → ${role}`);
            if (status !== editing.status) changes.push(status === "Inactive" ? "deactivated" : "reactivated");
            setUsers((prev) => prev.map((u) => (u.id === editing.id ? { ...u, role, status } : u)));
            if (changes.length) {
              log(status !== editing.status ? (status === "Inactive" ? "User deactivated" : "User reactivated") : "User role changed", "Administration", `${editing.name}: ${changes.join(", ")}`);
              toast("✓ User updated");
            }
            setEditingId(null);
          }}
          onResend={() => {
            log("Invitation resent", "Administration", `Resent invitation to ${editing.email}`);
            toast(`✓ Invitation resent to ${editing.email}`);
            setEditingId(null);
          }}
          onRevoke={() => {
            setUsers((prev) => prev.filter((u) => u.id !== editing.id));
            log("Invitation revoked", "Administration", `Revoked invitation for ${editing.email}`);
            toast("Invitation revoked", "amber");
            setEditingId(null);
          }}
        />
      )}
    </div>
  );
}

function InviteModal({ existingEmails, onClose, onInvite }: { existingEmails: string[]; onClose: () => void; onInvite: (name: string, email: string, role: AdminRole) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("Staff");
  const [showErrors, setShowErrors] = useState(false);

  const errors = {
    name: name.trim() ? "" : "Enter the person's full name",
    email: !/^\S+@\S+\.\S+$/.test(email.trim()) ? "Enter a valid email address" : existingEmails.includes(email.trim().toLowerCase()) ? "This email already has an account" : "",
  };

  function submit() {
    setShowErrors(true);
    if (errors.name || errors.email) return;
    onInvite(name.trim(), email.trim(), role);
  }

  return (
    <Modal title="Invite Team Member" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={<IconCheck size={13} />} onClick={submit}>Send Invitation</Button></>}>
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="inv-name">Full name</Label>
        <TextInput id="inv-name" value={name} onChange={setName} placeholder="e.g. Juan dela Cruz" />
        {showErrors && errors.name && <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.statusRed, marginTop: 4 }}>{errors.name}</div>}
      </div>
      <div style={{ marginBottom: 14 }}>
        <Label htmlFor="inv-email">Email address</Label>
        <TextInput id="inv-email" type="email" value={email} onChange={setEmail} placeholder="name@gfa.com.ph" />
        {showErrors && errors.email && <div style={{ fontFamily: font.sans, fontSize: 11.5, color: color.statusRed, marginTop: 4 }}>{errors.email}</div>}
      </div>
      <div>
        <Label htmlFor="inv-role">Role</Label>
        <Select id="inv-role" value={role} onChange={(v) => setRole(v as AdminRole)} options={ADMIN_ROLES.map((r) => ({ value: r, label: r }))} />
      </div>
    </Modal>
  );
}

function ManageUserModal({ user, isSelf, isLastAdmin, onClose, onSave, onResend, onRevoke }: { user: AdminUser; isSelf: boolean; isLastAdmin: boolean; onClose: () => void; onSave: (role: AdminRole, status: AdminUserStatus) => void; onResend: () => void; onRevoke: () => void }) {
  const [role, setRole] = useState<AdminRole>(user.role);
  const [status, setStatus] = useState<AdminUserStatus>(user.status);
  const pending = user.status === "Pending";
  const locked = isSelf || isLastAdmin;

  return (
    <Modal
      title="Manage User"
      onClose={onClose}
      footer={
        pending ? (
          <>
            <Button variant="destructive" onClick={onRevoke}>Revoke invitation</Button>
            <Button onClick={onResend}>Resend invitation</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button icon={<IconCheck size={13} />} onClick={() => onSave(role, status)} disabled={role === user.role && status === user.status}>Save Changes</Button>
          </>
        )
      }
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
        <Avatar initials={initialsOf(user.name)} size={44} />
        <div>
          <div style={{ fontFamily: font.serif, fontSize: 16, fontWeight: 700, color: color.gfa800 }}>{user.name}</div>
          <div style={{ fontFamily: font.sans, fontSize: 12.5, color: color.gfa300 }}>{user.email}</div>
        </div>
      </div>
      {pending ? (
        <div style={{ fontFamily: font.sans, fontSize: 13, color: color.ink, lineHeight: 1.6 }}>
          This person has been invited as <strong>{user.role}</strong> but hasn't accepted yet. You can resend the invitation or revoke it.
        </div>
      ) : (
        <>
          <div style={{ marginBottom: 16 }}>
            <Label htmlFor="mu-role">Role</Label>
            <Select id="mu-role" value={role} disabled={locked} onChange={(v) => setRole(v as AdminRole)} options={ADMIN_ROLES.map((r) => ({ value: r, label: r }))} />
          </div>
          <div style={{ padding: "12px 14px", background: color.gfa50, borderRadius: radius.control, border: `1px solid ${color.gfa100}` }}>
            <Switch checked={status === "Active"} onChange={(on) => setStatus(on ? "Active" : "Inactive")} label={status === "Active" ? "Account active" : "Account inactive (cannot sign in)"} />
          </div>
          {locked && (
            <div style={{ fontFamily: font.sans, fontSize: 12, color: color.statusAmber, fontWeight: 600, marginTop: 10 }}>
              {isSelf ? "You can't change your own role or deactivate your own account." : "This is the only active Admin — assign another Admin first."}
            </div>
          )}
        </>
      )}
    </Modal>
  );
}

// ─── Roles & permissions ────────────────────────────────────────────────

function RolesMatrix({ perms, setPerms, log }: { perms: PermissionMatrix; setPerms: (fn: (p: PermissionMatrix) => PermissionMatrix) => void; log: (a: string, m: string, d: string) => void }) {
  const toast = useToast();
  const PERMS = ["view", "edit", "delete"] as const;

  function toggle(role: AdminRole, mod: string, perm: (typeof PERMS)[number]) {
    const cur = perms[role][mod];
    const next: Perm = { ...cur, [perm]: !cur[perm] };
    if (perm === "view" && !next.view) {
      next.edit = false;
      next.delete = false;
    }
    if ((perm === "edit" || perm === "delete") && next[perm]) next.view = true;
    setPerms((p) => ({ ...p, [role]: { ...p[role], [mod]: next } }));
    log("Role permission changed", "Administration", `${role}: ${mod} ${perm} ${next[perm] ? "enabled" : "disabled"}`);
  }

  function reset() {
    setPerms(() => DEFAULT_PERMISSIONS);
    log("Role permissions reset", "Administration", "All roles restored to default permissions");
    toast("✓ Permissions reset to defaults");
  }

  return (
    <div>
      <SectionHeader
        title="Roles & Permissions"
        description="Module-level access for each role. Turning off View also removes Edit and Delete."
        action={<Button variant="secondary" size="small" onClick={reset}>Reset to defaults</Button>}
      />
      <Card padded={false}>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 720, fontFamily: font.sans }}>
            <thead>
              <tr style={{ background: color.gfa50 }}>
                <th style={{ textAlign: "left", padding: "12px 18px", fontSize: 11, fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase", color: color.gfa300, borderBottom: `1px solid ${color.gfa100}` }}>Module</th>
                {ADMIN_ROLES.map((r) => (
                  <th key={r} colSpan={3} style={{ textAlign: "center", padding: "12px 0", borderBottom: `1px solid ${color.gfa100}`, borderLeft: `1px solid ${color.gfa100}` }}>
                    <Tag label={r} />
                  </th>
                ))}
              </tr>
              <tr>
                <th style={{ borderBottom: `1px solid ${color.gfa100}` }} />
                {ADMIN_ROLES.flatMap((r) =>
                  PERMS.map((p, i) => (
                    <th key={r + p} style={{ padding: "6px 0", fontSize: 10.5, fontWeight: 600, letterSpacing: 0.4, textTransform: "uppercase", color: color.gfa300, textAlign: "center", borderBottom: `1px solid ${color.gfa100}`, borderLeft: i === 0 ? `1px solid ${color.gfa100}` : "none", width: 72 }}>
                      {p}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {ADMIN_MODULES.map((mod) => (
                <tr key={mod}>
                  <td style={{ padding: "10px 18px", fontSize: 13, fontWeight: 500, color: color.gfa800, borderBottom: `1px solid ${color.gfa50}` }}>{mod}</td>
                  {ADMIN_ROLES.flatMap((r) =>
                    PERMS.map((p, i) => {
                      const on = perms[r][mod][p];
                      const locked = r === "Admin" && mod === "Reports & Admin"; // Admin can never lose access to Administration
                      return (
                        <td key={r + p} style={{ textAlign: "center", padding: "8px 0", borderBottom: `1px solid ${color.gfa50}`, borderLeft: i === 0 ? `1px solid ${color.gfa100}` : "none" }}>
                          <button
                            onClick={() => toggle(r, mod, p)}
                            disabled={locked}
                            aria-pressed={on}
                            aria-label={`${r} ${p} access to ${mod}: ${on ? "allowed" : "not allowed"}`}
                            title={locked ? "Admins always keep access to Administration" : undefined}
                            style={{
                              width: 30,
                              height: 30,
                              borderRadius: "50%",
                              border: `1.5px solid ${on ? color.gfa500 : color.gfa100}`,
                              background: on ? color.gfa500 : color.white,
                              color: on ? color.white : color.gfa200,
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              cursor: locked ? "not-allowed" : "pointer",
                              opacity: locked ? 0.6 : 1,
                              padding: 0,
                            }}
                          >
                            {on ? <IconCheck size={13} /> : <IconClose size={11} />}
                          </button>
                        </td>
                      );
                    })
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ─── Audit log ──────────────────────────────────────────────────────────

function AuditLog({ audit }: { audit: AuditEntry[] }) {
  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState<AdminRole | "">("");

  const modules = useMemo(() => Array.from(new Set(audit.map((a) => a.module))).sort(), [audit]);
  const rows = useMemo(() => {
    const q = search.toLowerCase();
    return audit.filter((a) => (!q || a.action.toLowerCase().includes(q) || a.user.toLowerCase().includes(q) || a.detail.toLowerCase().includes(q)) && (!moduleFilter || a.module === moduleFilter) && (!roleFilter || a.role === roleFilter));
  }, [audit, search, moduleFilter, roleFilter]);

  const columns: Column<AuditEntry>[] = [
    { key: "ts", label: "Time", sortable: true, sortValue: (a) => a.timestamp, render: (a) => <span style={{ color: color.gfa300, whiteSpace: "nowrap", fontSize: 12 }}>{a.timestamp}</span> },
    {
      key: "user",
      label: "User",
      sortable: true,
      sortValue: (a) => a.user.toLowerCase(),
      render: (a) => (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontWeight: 500, color: color.gfa800 }}>{a.user}</span>
          <Tag label={a.role} />
        </div>
      ),
    },
    { key: "action", label: "Action", sortable: true, sortValue: (a) => a.action, render: (a) => <span style={{ fontWeight: 500 }}>{a.action}</span> },
    { key: "module", label: "Module", sortable: true, sortValue: (a) => a.module, render: (a) => <Tag label={a.module} /> },
    { key: "detail", label: "Detail", render: (a) => <span style={{ color: color.ink, lineHeight: 1.4 }}>{a.detail}</span> },
  ];

  return (
    <div>
      <SectionHeader title="Audit Log" description={`${audit.length} recorded actions — newest first. Changes you make in this tab appear here immediately.`} action={<ExportButton label="Export log" what="audit log" />} />
      <Card>
        <FilterBar>
          <SearchInput value={search} onChange={setSearch} placeholder="Search actions, users, details…" />
          <Select value={moduleFilter} onChange={setModuleFilter} options={[{ value: "", label: "All Modules" }, ...modules.map((m) => ({ value: m, label: m }))]} />
          <Select value={roleFilter} onChange={(v) => setRoleFilter(v as AdminRole | "")} options={[{ value: "", label: "All Roles" }, ...ADMIN_ROLES.map((r) => ({ value: r, label: r }))]} />
        </FilterBar>
        <Table columns={columns} rows={rows} pageSize={10} emptyMessage="No log entries match your filters." />
      </Card>
    </div>
  );
}

// ─── System settings ────────────────────────────────────────────────────

function SystemSettings({ appName, notificationOptions, log }: { appName: string; notificationOptions: NotificationOption[]; log: (a: string, m: string, d: string) => void }) {
  const toast = useToast();
  const initial = useMemo(
    () => ({
      notifs: Object.fromEntries(notificationOptions.map((n) => [n.key, n.defaultOn])) as Record<string, boolean>,
      twoFactor: false,
      loginAlert: false,
      timeout: "30",
      compactNumbers: getCompactFigures(),
    }),
    [notificationOptions]
  );
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);

  function save() {
    const changes: string[] = [];
    for (const n of notificationOptions) if (saved.notifs[n.key] !== draft.notifs[n.key]) changes.push(`${n.label} ${draft.notifs[n.key] ? "enabled" : "disabled"}`);
    if (saved.twoFactor !== draft.twoFactor) changes.push(`Two-factor sign-in ${draft.twoFactor ? "required" : "optional"}`);
    if (saved.loginAlert !== draft.loginAlert) changes.push(`New-login alerts ${draft.loginAlert ? "enabled" : "disabled"}`);
    if (saved.timeout !== draft.timeout) changes.push(`Session timeout ${draft.timeout} min`);
    if (saved.compactNumbers !== draft.compactNumbers) changes.push(`Compact figures ${draft.compactNumbers ? "on" : "off"}`);
    log("System setting changed", "Administration", changes.join("; "));
    setCompactFigures(draft.compactNumbers);
    setSaved(draft);
    toast("✓ Settings saved");
  }

  const swatches = [
    { name: "50", c: color.gfa50 },
    { name: "100", c: color.gfa100 },
    { name: "200", c: color.gfa200 },
    { name: "300", c: color.gfa300 },
    { name: "500", c: color.gfa500 },
    { name: "800", c: color.gfa800 },
  ];

  const row = (label: string, desc: string, control: ReactNode, last = false) => (
    <div style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 22px", borderBottom: last ? "none" : `1px solid ${color.gfa50}` }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontFamily: font.sans, fontSize: 13.5, fontWeight: 500, color: color.gfa800, marginBottom: 2 }}>{label}</div>
        <div style={{ fontFamily: font.sans, fontSize: 12, color: color.gfa300 }}>{desc}</div>
      </div>
      {control}
    </div>
  );

  return (
    <div>
      <SectionHeader
        title="System Settings"
        description="Branding, notifications, security and display preferences."
        action={<Button icon={<IconCheck size={13} />} disabled={!dirty} onClick={save}>Save Changes</Button>}
      />

      <Card style={{ marginBottom: 16 }}>
        <CardHeader title="Branding" subtitle="Applied across the app shell, login screen and exports." />
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap" }}>
          <div style={{ background: color.gfa800, borderRadius: radius.card, padding: "20px 28px", minWidth: 180, display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, width: 34, height: 34 }}>
              {[color.gfa300, color.gfa200, color.gfa200, color.gfa500].map((c, i) => (
                <div key={i} style={{ background: c, borderRadius: 3 }} />
              ))}
            </div>
            <div>
              <div style={{ fontFamily: font.serif, fontSize: 21, fontWeight: 700, color: color.white, letterSpacing: 0.5, lineHeight: 1 }}>GFH Corp</div>
              <div style={{ fontFamily: font.sans, fontSize: 9.5, color: color.gfa200, letterSpacing: 1.4, textTransform: "uppercase", marginTop: 4 }}>{appName}</div>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 260 }}>
            <div style={{ fontFamily: font.sans, fontSize: 12, fontWeight: 600, color: color.gfa800, marginBottom: 8 }}>Brand colour scale</div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
              {swatches.map((s) => (
                <div key={s.name} style={{ textAlign: "center" }}>
                  <div style={{ width: 38, height: 38, borderRadius: 8, background: s.c, border: `1px solid ${color.gfa100}` }} />
                  <div style={{ fontFamily: font.sans, fontSize: 10, color: color.gfa300, marginTop: 3 }}>{s.name}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                ["Application name", `GFA ${appName} Management System`],
                ["Support email", "support@gfa.com.ph"],
                ["Company", "GFH Corp"],
                ["Fiscal year start", "1 January"],
              ].map(([k, v]) => (
                <div key={k}>
                  <div style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, marginBottom: 3 }}>{k}</div>
                  <div style={{ fontFamily: font.sans, fontSize: 13, color: color.gfa800, background: color.gfa50, borderRadius: 7, padding: "7px 11px", border: `1px solid ${color.gfa100}` }}>{v}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card padded={false} style={{ marginBottom: 16 }}>
        <div style={{ padding: "20px 22px 4px" }}>
          <CardHeader title="Notifications" subtitle="Which events raise an alert, and where." />
        </div>
        {notificationOptions.map((n, i) => (
          <Fragment key={n.key}>
            {row(
              n.label,
              n.desc,
              <>
                <span style={{ fontFamily: font.sans, fontSize: 11, color: color.gfa300, minWidth: 96, textAlign: "right" }}>{n.channel}</span>
                <Switch checked={draft.notifs[n.key]} onChange={(on) => setDraft((d) => ({ ...d, notifs: { ...d.notifs, [n.key]: on } }))} />
              </>,
              i === notificationOptions.length - 1
            )}
          </Fragment>
        ))}
      </Card>

      <Card padded={false} style={{ marginBottom: 16 }}>
        <div style={{ padding: "20px 22px 4px" }}>
          <CardHeader title="Security" />
        </div>
        {row("Require two-factor sign-in", "Every user must confirm a one-time code when signing in.", <Switch checked={draft.twoFactor} onChange={(on) => setDraft((d) => ({ ...d, twoFactor: on }))} />)}
        {row("New-login alerts", "Email the user when their account signs in from an unrecognised device.", <Switch checked={draft.loginAlert} onChange={(on) => setDraft((d) => ({ ...d, loginAlert: on }))} />)}
        {row(
          "Session timeout",
          "Sign users out after this long without activity.",
          <div style={{ width: 130 }}>
            <Select value={draft.timeout} onChange={(v) => setDraft((d) => ({ ...d, timeout: v }))} options={[{ value: "15", label: "15 minutes" }, { value: "30", label: "30 minutes" }, { value: "60", label: "60 minutes" }, { value: "120", label: "2 hours" }]} />
          </div>,
          true
        )}
      </Card>

      <Card padded={false}>
        <div style={{ padding: "20px 22px 4px" }}>
          <CardHeader title="Display" />
        </div>
        {row("Compact figures", "Show large amounts as ₱1.2M instead of ₱1,200,000 on KPI cards and tables. Applies as you open each page.", <Switch checked={draft.compactNumbers} onChange={(on) => setDraft((d) => ({ ...d, compactNumbers: on }))} />, true)}
      </Card>
    </div>
  );
}
