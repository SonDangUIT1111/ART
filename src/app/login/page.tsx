import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-accent text-sm font-extrabold text-white">
            TS
          </div>
          <div>
            <h1 className="text-xl font-bold">ThaiSonArt</h1>
            <p className="text-sm text-muted">Đăng nhập để quản lý đơn hàng</p>
          </div>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
