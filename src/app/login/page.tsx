import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập" };

function SignboardArt() {
  return (
    <div aria-hidden="true" className="relative mx-auto h-44 w-full max-w-[560px] md:h-[380px]">
      <div className="absolute inset-x-[8%] bottom-1.5 h-4 rounded-[50%] bg-emerald-900 opacity-55 md:h-[26px]" />
      <div className="absolute bottom-3 left-[22%] h-16 w-2.5 rounded-t-[3px] bg-zinc-200 shadow-[inset_-4px_0_0_#a1a1aa] md:bottom-[18px] md:h-[150px] md:w-4" />
      <div className="absolute right-[22%] bottom-3 h-16 w-2.5 rounded-t-[3px] bg-zinc-200 shadow-[inset_-4px_0_0_#a1a1aa] md:bottom-[18px] md:h-[150px] md:w-4" />
      <div className="absolute inset-x-[4%] top-4 flex h-28 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 shadow-[0_10px_0_#064e3b,inset_0_-8px_0_#a7f3d0,inset_0_3px_0_#fff] md:top-10 md:h-[190px] md:gap-1.5 md:shadow-[0_14px_0_#064e3b,inset_0_-10px_0_#a7f3d0,inset_0_3px_0_#fff]">
        <span className="text-[32px] leading-none font-bold tracking-tight text-emerald-800 md:text-[58px]">THÁI SƠN</span>
        <span className="text-xs font-semibold text-emerald-900 md:text-[15px]">Bảng hiệu · Decal · Băng rôn</span>
      </div>
      <div className="absolute top-0 -right-[2%] flex size-[72px] -rotate-12 items-center justify-center rounded-full bg-amber-200 text-center text-[11px] leading-tight font-bold text-emerald-950 shadow-[inset_-6px_-6px_0_#fcd34d] md:size-[118px] md:text-[15px]">
        In nhanh
        <br />
        trong ngày
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh flex-col bg-surface md:flex-row">
      <section className="relative flex flex-col gap-6 overflow-hidden bg-accent px-5 pt-6 pb-8 text-white md:flex-1 md:justify-between md:gap-10 md:px-14 md:py-12">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-[9px] bg-surface text-[13px] font-bold text-accent">TS</div>
          <b className="text-base font-bold">ThaiSonArt</b>
        </div>
        <SignboardArt />
        <div className="flex max-w-[460px] flex-col gap-2.5">
          <h2 className="text-2xl leading-tight font-bold tracking-tight md:text-4xl">
            Quản lý đơn, công nợ và thu chi của tiệm ở một chỗ.
          </h2>
          <p className="text-sm text-emerald-100 md:text-base">Tạo đơn tại quầy, ghi tiền khách trả, xem lãi từng tháng.</p>
        </div>
      </section>

      <section className="flex flex-1 items-start justify-center px-5 py-8 md:items-center md:px-6 md:py-12">
        <div className="flex w-full max-w-[380px] flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[28px] leading-tight font-bold tracking-tight">Đăng nhập</h1>
            <p className="text-sm text-muted">Dùng tài khoản của tiệm để vào app.</p>
          </div>
          <LoginForm />
          <p className="text-[13px] text-muted">Quên mật khẩu? Chủ tiệm đặt lại bằng lệnh seed trên máy.</p>
        </div>
      </section>
    </main>
  );
}
