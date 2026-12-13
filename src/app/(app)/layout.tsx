import { signOut } from "@/auth";

// No auth check here on purpose: layouts do not protect pages.
// Every data function in src/server calls verifySession() instead.

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-xs font-extrabold text-white">
            TS
          </div>
          <span className="font-bold">ThaiSonArt</span>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button className="h-10 rounded-lg px-3 text-sm font-semibold text-muted hover:bg-canvas">
            Đăng xuất
          </button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">
        {children}
      </main>
    </div>
  );
}
