"use server";

import { AccountError, changePassword } from "@/server/account";

export type PasswordState = { error?: string; ok?: boolean } | null;

export async function changePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");

  if (!current) return { error: "Nhập mật khẩu hiện tại." };
  if (next !== confirm) return { error: "Hai lần nhập mật khẩu mới không khớp." };

  try {
    await changePassword(current, next);
  } catch (e) {
    if (e instanceof AccountError) return { error: e.message };
    throw e;
  }
  return { ok: true };
}
