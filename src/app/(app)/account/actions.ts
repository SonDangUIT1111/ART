"use server";

import { AccountError, changePassword } from "@/server/account";
import { brandFormSchema, logoSetSchema, type LogoSet } from "@/lib/brand";
import { updateBrand } from "@/server/brand";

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

export type BrandState = { error?: string; fieldErrors?: { name?: string; tagline?: string }; ok?: boolean } | null;

/**
 * Saves the shop's name and logo. `logo` is "keep" (unchanged), "default"
 * (back to the initials mark) or the JSON of an uploaded LogoSet.
 */
export async function updateBrandAction(_prev: BrandState, formData: FormData): Promise<BrandState> {
  const fields = brandFormSchema.safeParse({
    name: formData.get("name") ?? "",
    tagline: formData.get("tagline") ?? "",
  });
  if (!fields.success) {
    const fieldErrors: NonNullable<BrandState>["fieldErrors"] = {};
    for (const issue of fields.error.issues) {
      const key = issue.path[0] as "name" | "tagline";
      fieldErrors[key] ??= issue.message;
    }
    return { error: "Vui lòng kiểm tra lại các ô được đánh dấu.", fieldErrors };
  }

  const raw = String(formData.get("logo") ?? "keep");
  let logo: LogoSet | null | undefined;
  if (raw === "default") logo = null;
  else if (raw !== "keep") {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    const set = logoSetSchema.safeParse(parsed);
    if (!set.success) return { error: "Logo không hợp lệ, chọn lại ảnh." };
    logo = set.data;
  }

  await updateBrand({ ...fields.data, logo });
  return { ok: true };
}
