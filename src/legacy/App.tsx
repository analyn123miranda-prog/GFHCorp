"use client"

// ─── User directory (mock — stands in for a future `users` table, §7) ────
// Built from the same seed as Reports & Administration › Users, so the people
// who can sign in are exactly the people the Administration tab manages.

// Addresses not in the managed staff directory are customer accounts. They
// enter through the same login form but are restricted to the customer portal.

import { useState } from "react"
import { LoginScreen } from "./LoginScreen"
import { AppShell } from "./AppShell"
import { CustomerShell } from "./CustomerShell"
import { ADMIN_USERS } from "./data/admin"
import type { Product } from "./data/catalog"
import { hydrateProducts } from "./data/store"

export interface UserInfo {
  name: string
  email: string
  initials: string
  role: string
}

const initialsOf = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

const STAFF_USERS: Record<string, UserInfo> = Object.fromEntries(
  ADMIN_USERS.filter(
    (u) =>
      u.status ===
      "Active",
  ).map((u) => [
    u.email.toLowerCase(),
    {
      name: u.name,
      email: u.email,
      role: u.role,
      initials: initialsOf(u.name),
    },
  ]),
)
function deriveUser(email: string): UserInfo {
  const key = email.toLowerCase().trim()
  if (STAFF_USERS[key]) return STAFF_USERS[key]
  const prefix = key.split("@")[0] ?? ""
  const parts = prefix.replace(/[._-]/g, " ").split(" ").filter(Boolean)
  const name = parts
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ")
  const initials =
    parts
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 2) || "GF"
  return { name: name || email, initials, role: "Customer", email }
}

export default function App({
  initialProducts,
  portalMode = "staff",
}: {
  initialProducts: Product[]
  portalMode?: "staff" | "customer"
}) {
  hydrateProducts(initialProducts)
  const [user, setUser] = useState<UserInfo | null>(null)

  if (!user) {
    return <LoginScreen portalMode={portalMode} onLogin={(email) => setUser(deriveUser(email))} />
  }

  if (user.role === "Customer") {
    return <CustomerShell user={user} onLogout={() => setUser(null)} />
  }

  return <AppShell user={user} onLogout={() => setUser(null)} />
}
