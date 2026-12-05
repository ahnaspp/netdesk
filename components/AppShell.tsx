"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookUser, ClipboardList, PackageCheck, Settings2, SquarePen, UserRound, Users, type LucideIcon } from "lucide-react";
import { APP_NAME } from "@/lib/config";
import { getItemsPendingTickets } from "@/lib/data/field";
import { listTickets } from "@/lib/data/office";

export type Section = "field" | "office" | "admin";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Extra paths that should highlight this tab. */
  match?: RegExp;
  badgeKey?: "pendingItems" | "unassigned";
}

// Office and admin sections get their own lists here as they are built.
const NAV: Record<Section, NavItem[]> = {
  field: [
    { href: "/field", label: "My tickets", icon: ClipboardList, match: /^\/field(\/tickets\/[^/]+)?$/ },
    { href: "/field/pending", label: "Items pending", icon: PackageCheck, match: /\/items$/, badgeKey: "pendingItems" },
    { href: "/field/profile", label: "Profile", icon: UserRound },
  ],
  office: [
    { href: "/office", label: "Tickets", icon: ClipboardList, match: /^\/office(\/tickets\/(?!new$)[^/]+)?$/, badgeKey: "unassigned" },
    { href: "/office/tickets/new", label: "New ticket", icon: SquarePen },
    { href: "/office/customers", label: "Customers", icon: BookUser, match: /^\/office\/customers(\/.*)?$/ },
    { href: "/office/profile", label: "Profile", icon: UserRound },
  ],
  admin: [
    { href: "/admin", label: "Tickets", icon: ClipboardList, match: /^\/admin(\/tickets\/.*)?$/, badgeKey: "unassigned" },
    { href: "/admin/staff", label: "Staff", icon: Users, match: /^\/admin\/staff(\/.*)?$/ },
    { href: "/admin/customers", label: "Customers", icon: BookUser, match: /^\/admin\/customers(\/.*)?$/ },
    { href: "/admin/settings", label: "Settings", icon: Settings2 },
    { href: "/admin/profile", label: "Profile", icon: UserRound },
  ],
};

// Written out in full so Tailwind includes these classes.
const COLS: Record<number, string> = { 3: "grid-cols-3", 4: "grid-cols-4", 5: "grid-cols-5" };

/** Counts shown as badges on the tabs, refreshed on every navigation. */
async function loadBadges(section: Section): Promise<Record<string, number>> {
  if (section === "field") return { pendingItems: (await getItemsPendingTickets()).length };
  return { unassigned: (await listTickets()).filter((t) => t.status === "open").length };
}

/** Detail screens hide the bottom tabs on phones so their action bar has room. */
const isDetailRoute = (path: string) => /^\/field\/tickets\/[^/]+/.test(path);

export function AppShell({ section, children }: { section: Section; children: React.ReactNode }) {
  const pathname = usePathname();
  const items = NAV[section];
  const [badges, setBadges] = useState<Record<string, number>>({});

  useEffect(() => {
    let alive = true;
    loadBadges(section).then((b) => alive && setBadges(b));
    return () => {
      alive = false;
    };
  }, [pathname, section]);

  const isActive = (item: NavItem) =>
    item.match ? item.match.test(pathname) : pathname === item.href;
  const hideNavOnPhone = isDetailRoute(pathname);

  return (
    <div className="min-h-dvh">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center gap-2.5 px-5">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-ink">
            {APP_NAME.slice(0, 1)}
          </span>
          <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
        </div>
        <nav className="flex flex-col gap-1 px-3 py-2" aria-label="Main">
          {items.map((item) => {
            const active = isActive(item);
            const badge = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors ${
                  active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <item.icon className="size-5" strokeWidth={active ? 2.4 : 2} />
                <span className="flex-1">{item.label}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-amber px-2 py-0.5 text-xs font-bold text-white dark:text-[#2a1d00]">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>

      <main className={`lg:pl-64 ${hideNavOnPhone ? "" : "pb-nav lg:pb-8"}`}>{children}</main>

      {/* Phone bottom tabs */}
      {!hideNavOnPhone && (
        <nav
          aria-label="Main"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-safe backdrop-blur lg:hidden"
        >
          <div className={`mx-auto grid h-16 max-w-lg ${COLS[items.length] ?? "grid-cols-3"}`}>
            {items.map((item) => {
              const active = isActive(item);
              const badge = item.badgeKey ? (badges[item.badgeKey] ?? 0) : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center justify-center gap-1 text-xs font-medium ${
                    active ? "text-primary" : "text-muted"
                  }`}
                >
                  <span className="relative">
                    <item.icon className="size-6" strokeWidth={active ? 2.4 : 1.9} />
                    {badge > 0 && (
                      <span className="absolute -right-2.5 -top-1.5 min-w-5 rounded-full border-2 border-surface bg-amber px-1 text-center text-[11px] font-bold leading-4 text-white dark:text-[#2a1d00]">
                        {badge}
                      </span>
                    )}
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
