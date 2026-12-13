"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "Tổng quan", icon: "home" },
  { href: "/orders", label: "Đơn hàng", icon: "orders" },
  { href: "/customers", label: "Khách", icon: "customers" },
  { href: "/stats", label: "Thu chi", icon: "stats", also: ["/expenses"] },
  { href: "/prices", label: "Bảng giá", icon: "prices" },
] as const;

function Icon({ name }: { name: (typeof ITEMS)[number]["icon"] }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (name === "home") {
    return (
      <svg {...common}>
        <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />
      </svg>
    );
  }
  if (name === "orders") {
    return (
      <svg {...common}>
        <rect x="5" y="3" width="14" height="18" rx="2" />
        <path d="M9 8h6M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (name === "stats") {
    return (
      <svg {...common}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    );
  }
  if (name === "customers") {
    return (
      <svg {...common}>
        <circle cx="9" cy="8" r="4" />
        <path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5-5-5.5" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
      <circle cx="7.5" cy="7.5" r="1.5" />
    </svg>
  );
}

function isActive(pathname: string | null, item: (typeof ITEMS)[number]) {
  if (pathname == null) return false;
  if (item.href === "/") return pathname === "/";
  const prefixes: readonly string[] = ["also" in item ? item.also : [], item.href].flat();
  return prefixes.some((p) => pathname.startsWith(p));
}

function SideNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav className="flex flex-col gap-1" aria-label="Điều hướng chính">
      {ITEMS.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] ${
              active ? "bg-gray-800 font-semibold text-white" : "text-gray-300 hover:bg-gray-800"
            }`}
          >
            <Icon name={item.icon} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function BottomNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Điều hướng chính"
      className="fixed inset-x-0 bottom-0 z-20 grid h-16 grid-cols-5 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {ITEMS.map((item) => {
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
            <Icon name={item.icon} />
            {item.label}
          </Link>
        );
      })}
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
