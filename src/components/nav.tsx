"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = {
  href: string;
  label: string;
  short: string;
  icon: IconName;
  also?: readonly string[];
};

type IconName = "home" | "orders" | "customers" | "stats" | "expenses" | "prices";

const GROUPS: { label: string; items: Item[] }[] = [
  {
    label: "Bán hàng",
    items: [
      { href: "/", label: "Tổng quan", short: "Tổng quan", icon: "home" },
      { href: "/orders", label: "Đơn hàng", short: "Đơn hàng", icon: "orders" },
      { href: "/customers", label: "Khách hàng", short: "Khách", icon: "customers" },
    ],
  },
  {
    label: "Tài chính",
    items: [
      { href: "/stats", label: "Thu chi", short: "Thu chi", icon: "stats" },
      { href: "/expenses", label: "Chi phí", short: "Chi phí", icon: "expenses" },
    ],
  },
  {
    label: "Thiết lập",
    items: [{ href: "/prices", label: "Bảng giá", short: "Bảng giá", icon: "prices" }],
  },
];

// The phone tab bar has room for five: Chi phí is reached from Thu chi.
const TABS: Item[] = [
  GROUPS[0].items[0],
  GROUPS[0].items[1],
  GROUPS[0].items[2],
  { ...GROUPS[1].items[0], also: ["/expenses"] },
  GROUPS[2].items[0],
];

function Icon({ name, size }: { name: IconName; size: number }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
        </svg>
      );
    case "orders":
      return (
        <svg {...common}>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 3h6v3H9zM9 11h6M9 15h4" />
        </svg>
      );
    case "customers":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.4 3.5 5.2" />
        </svg>
      );
    case "stats":
      return (
        <svg {...common}>
          <path d="M5 20V11M12 20V4M19 20v-6M3 20h18" />
        </svg>
      );
    case "expenses":
      return (
        <svg {...common}>
          <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
      );
    case "prices":
      return (
        <svg {...common}>
          <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
          <circle cx="7.5" cy="7.5" r="1.5" />
        </svg>
      );
  }
}

function isActive(pathname: string | null, item: Item) {
  if (pathname == null) return false;
  if (item.href === "/") return pathname === "/";
  const prefixes = [...(item.also ?? []), item.href];
  return prefixes.some((p) => pathname.startsWith(p));
}

function SideNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex flex-col gap-[18px]" aria-label="Menu chính">
      {GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <span className="px-2.5 pb-1.5 text-xs font-medium text-muted">{group.label}</span>
          {group.items.map((item) => {
            const active = isActive(pathname, item);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm ${
                  active
                    ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(0,0,0,.06)] ring-1 ring-line [&>svg]:text-accent"
                    : "font-medium text-zinc-600 hover:bg-zinc-200/60 hover:text-ink"
                }`}
              >
                <Icon name={item.icon} size={18} />
                {item.label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function BottomNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Menu chính"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <div className="grid h-[68px] grid-cols-5">
        {TABS.map((item) => {
          const active = isActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] ${
                active ? "font-bold text-accent" : "font-medium text-muted"
              }`}
            >
              <Icon name={item.icon} size={22} />
              {item.short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

// usePathname() is runtime data on dynamic routes, so it must render inside
// <Suspense>. The fallback is the same nav without the active highlight.
function WithPathname({ render }: { render: (pathname: string | null) => React.ReactNode }) {
  return render(usePathname());
}

export function SideNav() {
  return (
    <Suspense fallback={<SideNavLinks pathname={null} />}>
      <WithPathname render={(p) => <SideNavLinks pathname={p} />} />
    </Suspense>
  );
}

export function BottomNav() {
  return (
    <Suspense fallback={<BottomNavLinks pathname={null} />}>
      <WithPathname render={(p) => <BottomNavLinks pathname={p} />} />
    </Suspense>
  );
}
