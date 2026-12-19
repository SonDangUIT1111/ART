"use client";

import { useActionState } from "react";
import { ui } from "@/components/ui";
import { changePasswordAction, type PasswordState } from "./actions";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(changePasswordAction, null);

  return (
    // React resets the form after the action, so the fields clear after a save.
    <form action={action} className="flex flex-col gap-4">
      <label className={ui.label}>
        Mật khẩu hiện tại
        <input name="current" type="password" autoComplete="current-password" required className={ui.input} />
      </label>
      <label className={ui.label}>
        Mật khẩu mới
        <input name="next" type="password" autoComplete="new-password" required minLength={8} className={ui.input} />
        <span className="text-[13px] font-normal text-muted">Ít nhất 8 ký tự.</span>
      </label>
      <label className={ui.label}>
        Nhập lại mật khẩu mới
        <input name="confirm" type="password" autoComplete="new-password" required minLength={8} className={ui.input} />
      </label>

      {state?.error && (
        <p role="alert" className="rounded-[10px] bg-debt-soft px-3 py-2.5 text-[13px] text-red-800">
          {state.error}
        </p>
      )}
      {state?.ok && !pending && (
        <p role="status" className="rounded-[10px] bg-paid-soft px-3 py-2.5 text-[13px] font-medium text-green-800">
          Đã đổi mật khẩu. Lần đăng nhập sau dùng mật khẩu mới.
        </p>
      )}

      <button type="submit" disabled={pending} className={`${ui.btnPrimary} md:self-start`}>
        {pending ? "Đang lưu…" : "Đổi mật khẩu"}
      </button>
    </form>
  );
}
