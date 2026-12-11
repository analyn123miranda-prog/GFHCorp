import type { UserInfo } from "./App"
import CustomerPortal from "./CustomerPortal"
import { IconLogout, IconUser } from "./design-system/icons"
import { ToastProvider } from "./design-system/toast"

export function CustomerShell({
  user,
  onLogout,
}: {
  user: UserInfo
  onLogout: () => void
}) {
  return (
    <ToastProvider>
      <div className="flex h-full flex-col overflow-hidden bg-[#f4f0e7] text-[#302b25]">
        <header className="shrink-0 border-b border-[#d8d0c0] bg-[#fffdf8]">
          <div className="mx-auto flex max-w-[1480px] items-center justify-between gap-5 px-5 py-4 sm:px-8">
            <div className="flex items-center gap-4">
              <div className="grid h-10 w-10 place-items-center rounded-full bg-[#26352d] font-serif text-sm font-bold text-[#fffdf7]">
                GFH
              </div>
              <div>
                <p className="font-serif text-lg leading-none font-semibold text-[#26352d]">
                  GFH Living
                </p>
                <p className="mt-1 text-[10px] font-semibold tracking-[0.14em] text-[#817663] uppercase">
                  Furniture &amp; Decor
                </p>
              </div>
            </div>

            <nav
              className="hidden items-center gap-7 text-xs font-semibold text-[#817663] md:flex"
              aria-label="Customer navigation"
            >
              <a
                className="border-b-2 border-[#9b7048] py-2 text-[#26352d]"
                href="#catalogue"
              >
                Shop collection
              </a>
              <span>Thoughtful pieces for your home</span>
            </nav>

            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2.5 border-r border-[#d8d0c0] pr-4 sm:flex">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e5ddce] text-[#4d5d52]">
                  <IconUser size={15} />
                </span>
                <div className="max-w-36">
                  <p className="truncate text-xs font-semibold text-[#302b25]">
                    {user.name}
                  </p>
                  <p className="truncate text-[10px] text-[#817663]">
                    {user.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#c8bda9] bg-transparent px-3.5 text-xs font-semibold text-[#4d5d52] transition-colors hover:bg-[#eee8dd]"
              >
                <IconLogout size={13} />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1480px] px-5 py-6 sm:px-8 sm:py-8">
            <CustomerPortal userName={user.name} />
          </div>
          <footer className="mt-4 border-t border-[#d8d0c0] bg-[#26352d] px-5 py-7 text-center text-xs text-[#d9d2c5]">
            GFH Living · Furniture and decor for considered spaces
          </footer>
        </main>
      </div>
    </ToastProvider>
  )
}
