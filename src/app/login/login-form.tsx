"use client";

import { useActionState } from "react";
import { login } from "./actions";

export function LoginForm() {
  const [error, action, pending] = useActionState(login, null);

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Tên đăng nhập
        <input
          name="username"
          autoComplete="username"
          required
          className="h-11 rounded-lg border border-gray-300 px-3 text-base font-normal outline-accent"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Mật khẩu
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-11 rounded-lg border border-gray-300 px-3 text-base font-normal outline-accent"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-debt">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-xl bg-accent font-bold text-white hover:bg-accent-strong disabled:opacity-60"
      >
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
    </form>
  );
}
