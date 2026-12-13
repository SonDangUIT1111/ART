import { signOut } from "@/auth";
import { BottomNav, SideNav } from "@/components/nav";

// No auth check here on purpose: layouts do not protect pages.
// Every data function in src/server calls verifySession() instead.

function SignOutButton({ className }: { className: string }) {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/login" });
      }}
    >
      <button className={className}>Đăng xuất</button>
    </form>
  );
}

function Logo() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-xs font-extrabold text-white">
        TS
      </div>
      <span className="font-bold">ThaiSonArt</span>
    </div>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 flex-none flex-col justify-between bg-ink p-4 text-white md:flex">
        <div className="flex flex-col gap-6">
          <div className="px-2 pt-2">
            <Logo />
          </div>
          <SideNav />
        </div>
        <SignOutButton className="h-11 w-full rounded-lg px-3 text-left text-sm text-gray-300 hover:bg-gray-800" />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:hidden">
          <Logo />
          <SignOutButton className="h-10 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-canvas" />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-12">
          {children}
        </main>
      </div>

      <BottomNav />
    </div>
  );
}
