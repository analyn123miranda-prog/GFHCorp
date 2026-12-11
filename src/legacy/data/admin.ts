// Furniture & Decor administration — mock seed data (stands in for future
// Supabase `users`, `audit_log` and `settings` tables, §7). The User and
// AuditLogEntry shapes come from the shared design system so all three apps
// (and a future Super Admin layer) use one model.
import type { AdminUser, AuditEntry, NotificationOption } from "../design-system/admin";
import { stampDaysAgo } from "./dates";

export const DIVISION = "furniture-and-decor" as const;

const ts = (ago: number, time: string) => stampDaysAgo(ago, time);

export const ADMIN_USERS: AdminUser[] = [
  { id: 1, name: "Anika Kowalski", role: "Admin", email: "a.kowalski@gfa.com.ph", status: "Active", lastActive: ts(0, "09:12") },
  { id: 10, name: "Analyn Miranda", role: "Admin", email: "mirandaanalyn@gfh.com", status: "Active", lastActive: ts(0, "09:30") },
  { id: 2, name: "Maria Santos", role: "Manager", email: "m.santos@gfa.com.ph", status: "Active", lastActive: ts(0, "08:55") },
  { id: 3, name: "Dennis Uy", role: "Manager", email: "d.uy@gfa.com.ph", status: "Active", lastActive: ts(1, "17:30") },
  { id: 4, name: "Carmela Villanueva", role: "Manager", email: "c.villanueva@gfa.com.ph", status: "Active", lastActive: ts(0, "08:10") },
  { id: 5, name: "Joel Padilla", role: "Staff", email: "j.padilla@gfa.com.ph", status: "Active", lastActive: ts(0, "07:42") },
  { id: 6, name: "Miguel Aquino", role: "Staff", email: "m.aquino@gfa.com.ph", status: "Active", lastActive: ts(0, "07:05") },
  { id: 7, name: "Trina Salcedo", role: "Staff", email: "t.salcedo@gfa.com.ph", status: "Active", lastActive: ts(0, "08:20") },
  { id: 8, name: "Rodel Bartolome", role: "Staff", email: "r.bartolome@gfa.com.ph", status: "Inactive", lastActive: ts(41, "14:00") },
  { id: 9, name: "Kim Dalisay", role: "Staff", email: "k.dalisay@gfa.com.ph", status: "Pending", lastActive: "—" },
];

export const AUDIT_SEED: AuditEntry[] = [
  { id: 1, user: "Anika Kowalski", role: "Admin", action: "User invited", module: "Administration", timestamp: `${ts(0, "09:12")}:44`, detail: "Invited k.dalisay@gfa.com.ph as Staff" },
  { id: 2, user: "Carmela Villanueva", role: "Manager", action: "Order confirmed", module: "Sales", timestamp: `${ts(1, "09:24")}:11`, detail: "SO-9211 confirmed: Casa Verano Interiors" },
  { id: 3, user: "Dennis Uy", role: "Manager", action: "PO sent to supplier", module: "Procurement", timestamp: `${ts(2, "08:44")}:02`, detail: "PO-7827 sent to Mandaue Upholstery Co." },
  { id: 4, user: "Miguel Aquino", role: "Staff", action: "Goods received", module: "Inventory", timestamp: `${ts(2, "09:30")}:33`, detail: "PO-7823 received into Calamba Warehouse: 20 large and 20 small Burnay vases" },
  { id: 5, user: "Trina Salcedo", role: "Staff", action: "Production order raised", module: "Procurement", timestamp: `${ts(20, "10:14")}:20`, detail: "PO-7826 sent to Paete Woodcarvers Guild Inc. for SO-9208" },
  { id: 6, user: "Carmela Villanueva", role: "Manager", action: "Product updated", module: "Products", timestamp: `${ts(3, "14:08")}:20`, detail: "Boucle Accent Chair trade price ₱23,900 confirmed for Q4" },
  { id: 7, user: "Miguel Aquino", role: "Staff", action: "Stock written off", module: "Inventory", timestamp: `${ts(10, "09:45")}:10`, detail: "1 × Vigan Extendable Dining Table: tabletop chipped in transit, held for supplier claim" },
  { id: 8, user: "Anika Kowalski", role: "Admin", action: "Role permission changed", module: "Administration", timestamp: `${ts(4, "16:30")}:00`, detail: "Staff: Supplier & Procurement view enabled" },
  { id: 9, user: "Maria Santos", role: "Manager", action: "Supplier status changed", module: "Procurement", timestamp: `${ts(9, "14:20")}:48`, detail: "Capiz Lumina Crafts set to Under Review: shell breakage above 2%" },
  { id: 10, user: "Dennis Uy", role: "Manager", action: "Reorder actioned", module: "Procurement", timestamp: `${ts(2, "08:40")}:37`, detail: "3-seater sofa reorder suggestion converted to PO-7827" },
  { id: 11, user: "Carmela Villanueva", role: "Manager", action: "Bulk CSV exported", module: "Products", timestamp: `${ts(7, "17:00")}:00`, detail: "23 products exported to products-export.csv" },
  { id: 12, user: "Anika Kowalski", role: "Admin", action: "System setting changed", module: "Administration", timestamp: `${ts(8, "10:14")}:22`, detail: "Production delay alerts enabled" },
  { id: 13, user: "Dennis Uy", role: "Manager", action: "Product discontinued", module: "Products", timestamp: `${ts(92, "15:48")}:30`, detail: "Slim Wardrobe (Gmelina White) superseded by the modular wardrobe range" },
  { id: 14, user: "Carmela Villanueva", role: "Manager", action: "Order status advanced", module: "Sales", timestamp: `${ts(4, "14:10")}:00`, detail: "SO-9186 Delivered → Paid" },
  { id: 15, user: "Anika Kowalski", role: "Admin", action: "User deactivated", module: "Administration", timestamp: `${ts(41, "09:00")}:00`, detail: "Rodel Bartolome set to Inactive" },
];

// Notification options are the one part of Administration that is
// vertical-specific: production delays, delivery scheduling and design
// consultations belong to Furniture & Decor.
export const NOTIFICATION_OPTIONS: NotificationOption[] = [
  { key: "lowStock", label: "Low stock alerts", desc: "When available stock of any piece falls below its reorder level.", channel: "Email + In-app", defaultOn: true },
  { key: "productionDelay", label: "Made-to-order production delays", desc: "When a custom order passes its promised finish date without the workshop handing it over.", channel: "Email + In-app", defaultOn: true },
  { key: "deliveryDue", label: "Delivery scheduled within 24 hours", desc: "Remind the dispatch team of deliveries, assembly and installation due tomorrow.", channel: "Email + In-app", defaultOn: true },
  { key: "consultReminder", label: "Design consultation reminders", desc: "Notify the designer and sales rep the morning of a booked consultation.", channel: "Email", defaultOn: true },
  { key: "poApproval", label: "PO approval required", desc: "Notify managers when a purchase order is waiting for approval.", channel: "Email", defaultOn: true },
  { key: "newOrder", label: "New sales order", desc: "When an order is created or confirmed by a customer.", channel: "In-app", defaultOn: true },
  { key: "certExpiry", label: "Supplier documents expiring (60 days)", desc: "Remind procurement before a supplier's DENR permit, FSC certificate or PNS licence lapses.", channel: "Email", defaultOn: false },
  { key: "weeklyDigest", label: "Weekly summary digest", desc: "A KPI snapshot emailed every Monday morning.", channel: "Email", defaultOn: true },
];
