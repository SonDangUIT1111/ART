import { Suspense } from "react";
import type { Metadata } from "next";
import { signOut } from "@/auth";
import { Avatar, PageHeader, ui } from "@/components/ui";
import { getAccount } from "@/server/account";
import { PasswordForm } from "./password-form";
import { InstallApp } from "@/components/install-prompt";
import { PageSkeleton } from "@/components/states";
import { getBrand } from "@/server/brand";
import { BrandForm } from "./brand-form";

export const metadata: Metadata = { title: "Tài khoản" };

export default function AccountPage() {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader title="Tài khoản" />
      <div className="flex max-w-xl flex-col gap-4">
        <Suspense fallback={<PageSkeleton variant="card" />}>
          <AccountCard />
        </Suspense>

        <section className={`${ui.card} flex flex-col gap-4 p-4 md:p-5`}>
          <div className="flex flex-col gap-1">
            <h2 className={ui.cardTitle}>Thông tin tiệm</h2>
            <p className="text-sm text-muted">Tên và logo hiện trong app, trang đăng nhập và icon ngoài màn hình chính.</p>
          </div>
          <Suspense fallback={<PageSkeleton variant="card" />}>
            <BrandSettings />
          </Suspense>
        </section>

        <InstallApp />

        <section className={`${ui.card} flex flex-col gap-4 p-4 md:p-5`}>
          <h2 className={ui.cardTitle}>Đổi mật khẩu</h2>
          <PasswordForm />
        </section>

        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button className={`${ui.btnDanger} w-full md:w-auto`}>Đăng xuất</button>
        </form>
      </div>
    </div>
  );
}

async function AccountCard() {
  const account = await getAccount();
  return (
    <section className={`${ui.card} flex items-center gap-3.5 p-4 md:p-5`}>
      <Avatar name={account.name} size="lg" />
      <div className="flex min-w-0 flex-col">
        <b className="truncate text-lg font-semibold">{account.name}</b>
        <span className="text-sm text-muted">Tên đăng nhập: {account.username}</span>
      </div>
    </section>
  );
}

async function BrandSettings() {
  const brand = await getBrand();
  return <BrandForm brand={brand} />;
}
