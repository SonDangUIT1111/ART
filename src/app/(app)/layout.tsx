import { Suspense } from "react";
import Link from "next/link";
import { signOut } from "@/auth";
import { BottomNav, SideNav } from "@/components/nav";
import { Avatar } from "@/components/ui";
import { verifySession } from "@/server/session";
import { BrandMark } from "@/components/brand-mark";
import { getBrand } from "@/server/brand";

// No auth gate here on purpose: layouts do not protect pages.
// Every data function in src/server calls verifySession() instead.

function SignOutButton({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button aria-label="Đăng xuất" title="Đăng xuất" className={className}>
        {children}
      </button>
    </form>
  );
}

function SignOutIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3" />
    </svg>
  );
}

async function Logo() {
  const brand = await getBrand();
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandMark brand={brand} />
      <div className="flex min-w-0 flex-col leading-tight">
        <b className="truncate text-[15px] font-bold tracking-tight">{brand.name}</b>
        {brand.tagline && <span className="truncate text-xs text-muted">{brand.tagline}</span>}
      </div>
    </div>
  );
}

async function UserBox() {
  const user = await verifySession();
  const name = user.name ?? "Tài khoản";
  return (
    <>
      <Avatar name={name} />
      <span className="flex min-w-0 flex-col leading-tight">
        <b className="truncate text-[13px] font-semibold">{name}</b>
        <span className="text-xs text-muted">Tài khoản</span>
      </span>
    </>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 flex-none flex-col gap-[22px] px-3 py-[18px] md:flex">
        <div className="px-1.5">
          <Logo />
        </div>
        <SideNav />
        <div className="mt-auto flex items-center gap-2.5 border-t border-line px-1 pt-3">
          <Link
            href="/account"
            className="-ml-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1 hover:bg-zinc-200/60"
          >
            <Suspense fallback={<span className="h-9" />}>
              <UserBox />
            </Suspense>
          </Link>
          <SignOutButton className="flex size-10 items-center justify-center rounded-lg text-muted hover:bg-zinc-200/60 hover:text-ink">
            <SignOutIcon />
          </SignOutButton>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
        <header className="flex h-14 items-center justify-between px-4 md:hidden">
          <Logo />
          <Link
            href="/account"
            aria-label="Tài khoản"
            className="flex size-10 items-center justify-center rounded-xl border border-line bg-surface text-muted"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c.9-4 4-6 8-6s7.1 2 8 6" />
            </svg>
          </Link>
        </header>
        <main className="flex-1 px-4 pt-1 pb-32 md:rounded-[14px] md:border md:border-line md:bg-surface md:px-8 md:pt-6 md:pb-10">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
