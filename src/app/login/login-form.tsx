"use client";

import { useActionState } from "react";
import { ui } from "@/components/ui";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="flex flex-col gap-5">
      <label className={ui.label}>
        Tên đăng nhập
        <input
          name="username"
          autoComplete="username"
          required
          className={`${ui.input} md:h-11 md:text-base`}
        />
      </label>
      <label className={ui.label}>
        Mật khẩu
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={`${ui.input} md:h-11 md:text-base`}
        />
      </label>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-[10px] bg-debt-soft px-3 py-2.5 text-[13px] text-red-800">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="flex-none">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v6M12 16.5h.01" />
          </svg>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className={`${ui.btnPrimary} h-12 text-base md:h-11 md:text-[15px]`}
      >
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
    </form>
  );
}
