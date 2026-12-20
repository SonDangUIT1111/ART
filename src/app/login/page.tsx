import type { Metadata } from "next";
import { LoginForm } from "./login-form";
import { BrandMark } from "@/components/brand-mark";
import { getBrand } from "@/server/brand";

export const metadata: Metadata = { title: "Đăng nhập" };

/** Smaller letters for longer names, so the sign fits up to two lines. */
function signSize(name: string) {
  if (name.length <= 10) return "text-[32px] md:text-[58px]";
  if (name.length <= 18) return "text-[22px] md:text-[40px]";
  return "text-[17px] md:text-[30px]";
}

function SignboardArt({ name }: { name: string }) {
  return (
    <div aria-hidden="true" className="relative mx-auto h-44 w-full max-w-[560px] md:h-[380px]">
      <div className="absolute inset-x-[8%] bottom-1.5 h-4 rounded-[50%] bg-emerald-900 opacity-55 md:h-[26px]" />
      <div className="absolute bottom-3 left-[22%] h-16 w-2.5 rounded-t-[3px] bg-zinc-200 shadow-[inset_-4px_0_0_#a1a1aa] md:bottom-[18px] md:h-[150px] md:w-4" />
      <div className="absolute right-[22%] bottom-3 h-16 w-2.5 rounded-t-[3px] bg-zinc-200 shadow-[inset_-4px_0_0_#a1a1aa] md:bottom-[18px] md:h-[150px] md:w-4" />
      <div className="absolute inset-x-[4%] top-4 flex h-28 flex-col items-center justify-center gap-1 rounded-xl bg-emerald-50 shadow-[0_10px_0_#064e3b,inset_0_-8px_0_#a7f3d0,inset_0_3px_0_#fff] md:top-10 md:h-[190px] md:gap-1.5 md:shadow-[0_14px_0_#064e3b,inset_0_-10px_0_#a7f3d0,inset_0_3px_0_#fff]">
        <span className={`max-w-[92%] text-center leading-[1.05] font-bold tracking-tight text-balance text-emerald-800 line-clamp-2 ${signSize(name)}`}>
          {name.toLocaleUpperCase("vi")}
        </span>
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

export default async function LoginPage() {
  const brand = await getBrand();
  return (
    <main className="flex min-h-dvh flex-col bg-surface md:flex-row">
      <section className="relative flex flex-col gap-6 overflow-hidden bg-accent px-5 pt-6 pb-8 text-white md:flex-1 md:justify-between md:gap-10 md:px-14 md:py-12">
        <div className="flex items-center gap-2.5">
          <BrandMark brand={brand} size={36} inverted />
          <b className="text-base font-bold">{brand.name}</b>
        </div>
        <SignboardArt name={brand.name} />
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
